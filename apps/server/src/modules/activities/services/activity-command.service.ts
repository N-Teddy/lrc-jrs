import {
  ACTIVITY_RULES,
  ActivityStatus,
  DateUtil,
  ErrorCode,
  type IActivity,
  type IAuthUser,
  type OperationResult,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { assertTownAccess } from '../../../core/access/town-access.policy';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  Activity,
  type ActivityDocument,
  Town,
  type TownDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import type {
  ActivityCreatedEvent,
  ActivityDeletedEvent,
  ActivityUpdatedEvent,
} from '../../notifications/events/activity.events';
import { AppEvent } from '../../notifications/events/app.events';
import type { CreateActivityDto, UpdateActivityDto } from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
import {
  ActivityChangeTracker,
  classifyActivityChangeType,
  resolveUpdateOutcome,
} from '../helpers/activity-change.util';
import { activityStatus } from '../helpers/activity-status.util';
import { ActivityQueryService } from './activity-query.service';

/** Day/month/year in Cameroon time, whatever timezone the server runs in. */
const formatEventDate = (date: Date): string =>
  date.toLocaleDateString('fr-FR', { timeZone: 'Africa/Douala' });

@Injectable()
export class ActivityCommandService {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Town.name)
    private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly activityHelper: ActivityHelper,
    private readonly activityQuery: ActivityQueryService,
  ) {}

  /**
   * Create a new community activity
   */
  async create(
    dto: CreateActivityDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IActivity>> {
    const startDate = new Date(dto.startDate);
    this.activityHelper.validateActivityDate(startDate);

    const endDate = dto.endDate
      ? new Date(dto.endDate)
      : DateUtil.addHours(startDate, ACTIVITY_RULES.DEFAULT_DURATION_HOURS);

    if (endDate < startDate) {
      throw new BadRequestAppException(
        ErrorCode.ACTIVITY_END_DATE_BEFORE_START,
      );
    }

    const town = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(dto.townId),
      {
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
      },
    );
    const townId = town._id as Types.ObjectId;

    const hostTown = await this.verify.require(
      this.townModel,
      QueryFilterUtil.townIdentifier(dto.hostTownId),
      {
        errorFactory: () =>
          new BadRequestAppException(ErrorCode.ACTIVITY_HOST_TOWN_REQUIRED),
      },
    );
    const hostTownId = hostTown._id as Types.ObjectId;
    assertTownAccess(currentUser, hostTownId.toString(), 'write');

    const includedTownIds = await this.resolveIncludedTownIds(
      dto.includedTownIds,
      hostTownId,
    );
    for (const includedTownId of includedTownIds) {
      assertTownAccess(currentUser, includedTownId.toString(), 'write');
    }
    await this.assertNoOverlappingActivity(startDate, endDate, [
      townId,
      hostTownId,
      ...includedTownIds,
    ]);

    const newActivity = new this.activityModel({
      title: dto.title.trim(),
      activityType: dto.activityType,
      startDate,
      endDate,
      townId,
      notes: dto.notes?.trim(),
      hostTownId,
      includedTownIds,
      changeHistory: [],
      createdBy: new Types.ObjectId(currentUser.id),
      isDeleted: false,
    });

    const saved = await newActivity.save();
    const result = await this.activityQuery.findById(saved._id.toString());

    this.eventEmitter.emit(AppEvent.ACTIVITY_CREATED, {
      activityId: saved._id.toString(),
      activityTitle: saved.title,
      ...this.activityHelper.eventTowns(saved),
      scheduledDate: formatEventDate(saved.startDate),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ActivityCreatedEvent);

    return operationResult(result, SuccessCode.ACTIVITY_CREATED);
  }

  /**
   * Update an activity with audit trail for reschedules, relocations, or status changes
   */
  async update(
    id: string,
    dto: UpdateActivityDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.verify.requireById(this.activityModel, id, {
      notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
      invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
      filter: { isDeleted: false },
    });
    assertTownAccess(currentUser, activity.hostTownId.toString(), 'write');

    const previousStatus = activityStatus(activity);
    if (previousStatus === ActivityStatus.COMPLETED) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }

    const diff = new ActivityChangeTracker();

    diff.date(
      'startDate',
      'date',
      activity.startDate,
      dto.startDate,
      (value) => {
        activity.startDate = value;
      },
      (value) => this.activityHelper.validateActivityDate(value),
    );

    diff.date('endDate', 'date', activity.endDate, dto.endDate, (value) => {
      activity.endDate = value;
    });

    if (activity.endDate < activity.startDate) {
      throw new BadRequestAppException(
        ErrorCode.ACTIVITY_END_DATE_BEFORE_START,
      );
    }

    let newVenueName: string | undefined;
    if (dto.townId) {
      const newTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(dto.townId),
        {
          errorFactory: () =>
            new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
        },
      );
      newVenueName = newTown.name;
      diff.ref(
        'townId',
        'location',
        activity.townId,
        newTown._id as Types.ObjectId,
        (value) => {
          activity.townId = value;
        },
      );
    }

    // Sending CANCELLED cancels; sending any other status reopens a cancelled
    // activity. Nothing else is stored, the rest follows from the dates.
    const wasCancelled = activity.isCancelled;
    if (dto.status !== undefined) {
      activity.isCancelled = dto.status === ActivityStatus.CANCELLED;
    }
    const nextStatus = activityStatus(activity);
    if (activity.isCancelled !== wasCancelled) {
      diff.mark('status', 'status', previousStatus, nextStatus);
    }

    diff.text(
      'title',
      'details',
      activity.title,
      dto.title?.trim(),
      (value) => {
        activity.title = value;
      },
    );

    diff.literal(
      'activityType',
      'type',
      activity.activityType,
      dto.activityType,
      (value) => {
        activity.activityType = value;
      },
    );

    diff.text(
      'notes',
      'details',
      activity.notes,
      dto.notes === undefined ? undefined : dto.notes.trim() || '',
      (value) => {
        activity.notes = value;
      },
      (value) => value?.trim() || '',
    );

    if (dto.includedTownIds !== undefined) {
      const updatedIncludedTownIds = await this.resolveIncludedTownIds(
        dto.includedTownIds,
        activity.hostTownId,
      );
      for (const includedTownId of updatedIncludedTownIds) {
        assertTownAccess(currentUser, includedTownId.toString(), 'write');
      }
      diff.idSet(
        'includedTownIds',
        'participants',
        activity.includedTownIds,
        updatedIncludedTownIds,
        (value) => {
          activity.includedTownIds = value;
        },
      );
    }

    if (
      diff.hasChanges &&
      (diff.categories.has('date') ||
        diff.categories.has('location') ||
        diff.categories.has('participants'))
    ) {
      await this.assertNoOverlappingActivity(
        activity.startDate,
        activity.endDate,
        [
          activity.townId,
          activity.hostTownId,
          ...(activity.includedTownIds ?? []),
        ],
        activity._id,
      );
    }

    if (!diff.hasChanges) {
      const outcome = resolveUpdateOutcome(nextStatus, previousStatus);
      return operationResult(
        await this.activityQuery.findById(id),
        outcome.successCode,
      );
    }

    // Push to change history if any audited field changed
    if (diff.hasChanges) {
      const changeType = classifyActivityChangeType(
        diff.categories,
        previousStatus,
        nextStatus,
      );

      activity.changeHistory.push({
        changeType,
        changedBy: new Types.ObjectId(currentUser.id),
        changedByName: currentUser.fullName,
        changedAt: new Date(),
        previousValues: diff.previousValues,
        newValues: diff.newValues,
        reason:
          dto.changeReason ||
          `Updated ${changeType.toLowerCase().replace(/_/g, ' ')}`,
      });
    }

    await activity.save();

    const outcome = resolveUpdateOutcome(nextStatus, previousStatus);
    const basePayload = {
      activityId: id,
      activityTitle: activity.title,
      ...this.activityHelper.eventTowns(activity),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    };

    if (outcome.event === AppEvent.ACTIVITY_UPDATED) {
      const changedFields = (['date', 'location'] as const).filter((category) =>
        diff.categories.has(category),
      );
      this.eventEmitter.emit(AppEvent.ACTIVITY_UPDATED, {
        ...basePayload,
        changedFields,
        newDate: diff.categories.has('date')
          ? formatEventDate(activity.startDate)
          : undefined,
        newLocation: diff.categories.has('location') ? newVenueName : undefined,
      } satisfies ActivityUpdatedEvent);
    } else {
      this.eventEmitter.emit(outcome.event, basePayload);
    }

    const result = await this.activityQuery.findById(id);

    return operationResult(result, outcome.successCode);
  }

  /**
   * Soft delete an activity
   */
  async delete(
    id: string,
    currentUser: IAuthUser,
  ): Promise<OperationResult<{ success: boolean }>> {
    const activity = await this.verify.requireById(this.activityModel, id, {
      notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
      invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
      filter: { isDeleted: false },
    });

    if (activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_ALREADY_LOCKED);
    }

    activity.isDeleted = true;
    activity.deletedAt = new Date();
    await activity.save();

    this.eventEmitter.emit(AppEvent.ACTIVITY_DELETED, {
      activityId: id,
      activityTitle: activity.title,
      ...this.activityHelper.eventTowns(activity),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ActivityDeletedEvent);

    return operationResult({ success: true }, SuccessCode.ACTIVITY_DELETED);
  }

  private async resolveIncludedTownIds(
    rawIds: string[] | undefined,
    excludeTownId: Types.ObjectId | null | undefined,
  ): Promise<Types.ObjectId[]> {
    if (!Array.isArray(rawIds)) return [];
    const identifiers = [...new Set(rawIds.map((id) => id.trim()))];
    if (identifiers.some((id) => !id)) {
      throw new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND);
    }
    const resolvedIds: Types.ObjectId[] = [];
    for (const rawId of identifiers) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(rawId),
        {
          errorFactory: () =>
            new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND),
        },
      );
      const resolved = town._id as Types.ObjectId;
      if (
        !(excludeTownId && resolved.equals(excludeTownId)) &&
        !resolvedIds.some((id) => id.equals(resolved))
      ) {
        resolvedIds.push(resolved);
      }
    }
    return resolvedIds;
  }

  private async assertNoOverlappingActivity(
    startDate: Date,
    endDate: Date,
    townIds: Types.ObjectId[],
    excludeId?: Types.ObjectId,
  ): Promise<void> {
    const uniqueTownIds = [
      ...new Map(
        townIds.filter(Boolean).map((id) => [id.toString(), id]),
      ).values(),
    ];
    const overlap = await this.activityModel
      .exists({
        isDeleted: false,
        isCancelled: false,
        startDate: { $lt: endDate },
        endDate: { $gt: startDate },
        ...(excludeId ? { _id: { $ne: excludeId } } : {}),
        $or: [
          { townId: { $in: uniqueTownIds } },
          { hostTownId: { $in: uniqueTownIds } },
          { includedTownIds: { $in: uniqueTownIds } },
        ],
      })
      .exec();
    if (overlap)
      throw new BadRequestAppException(ErrorCode.ACTIVITY_OVERLAPPING);
  }
}
