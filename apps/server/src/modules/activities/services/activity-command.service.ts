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
  resolveStatusAfterUpdate,
  resolveUpdateOutcome,
} from '../helpers/activity-change.util';
import { ActivityQueryService } from './activity-query.service';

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

    const status = this.activityHelper.determineStatus(startDate, endDate);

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
      status,
      changeHistory: [],
      createdBy: new Types.ObjectId(currentUser.id),
      isDeleted: false,
    });

    const saved = await newActivity.save();
    const result = await this.activityQuery.findById(saved._id.toString());

    this.eventEmitter.emit(AppEvent.ACTIVITY_CREATED, {
      activityId: saved._id.toString(),
      activityTitle: saved.title,
      hostTownId: hostTownId.toString(),
      includedTownIds: includedTownIds.map((id) => id.toString()),
      scheduledDate: new Date(saved.startDate).toLocaleDateString(),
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

    if (
      this.activityHelper.effectiveStatus(activity) === ActivityStatus.COMPLETED
    ) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }

    const diff = new ActivityChangeTracker();
    const previousStatus = activity.status;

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

    if (dto.townId) {
      const newTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(dto.townId),
        {
          errorFactory: () =>
            new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
        },
      );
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

    // Status: CANCELLED is manual, everything else derives from dates.
    // A cancelled activity only reopens when a status is explicitly sent.
    const nextStatus = resolveStatusAfterUpdate(activity, dto.status);
    diff.literal('status', 'status', activity.status, nextStatus, (value) => {
      activity.status = value;
    });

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
      const outcome = resolveUpdateOutcome(activity.status, previousStatus);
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
        activity.status,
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

    const { townIdStr, allTownIds } = this.activityEventTownIds(activity);
    const outcome = resolveUpdateOutcome(activity.status, previousStatus);
    const basePayload = {
      activityId: id,
      activityTitle: activity.title,
      hostTownId: townIdStr,
      includedTownIds: allTownIds.slice(1),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    };

    if (outcome.event === AppEvent.ACTIVITY_UPDATED) {
      const changedFields = (['date', 'location', 'status'] as const).filter(
        (category) => diff.categories.has(category),
      );
      this.eventEmitter.emit(AppEvent.ACTIVITY_UPDATED, {
        ...basePayload,
        changedFields,
        newDate: diff.categories.has('date')
          ? new Date(activity.startDate).toLocaleDateString()
          : undefined,
        newLocation: diff.categories.has('location')
          ? (activity.townId?.toString() ?? undefined)
          : undefined,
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

    const { townIdStr, allTownIds } = this.activityEventTownIds(activity);

    this.eventEmitter.emit(AppEvent.ACTIVITY_DELETED, {
      activityId: id,
      activityTitle: activity.title,
      hostTownId: townIdStr,
      includedTownIds: allTownIds.slice(1),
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
        status: { $ne: ActivityStatus.CANCELLED },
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

  private activityEventTownIds(activity: ActivityDocument): {
    townIdStr: string;
    allTownIds: string[];
  } {
    const townIdStr = this.activityHelper.resolveTownIdString(activity.townId);
    const allTownIds = [
      townIdStr,
      ...(activity.includedTownIds || []).map((t) =>
        this.activityHelper.resolveTownIdString(t),
      ),
    ].filter(Boolean);
    return { townIdStr, allTownIds };
  }
}
