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
import {
  BadRequestAppException,
  ConflictAppException,
} from '../../../core/exceptions/app.exception';
import {
  Activity,
  type ActivityDocument,
  ActivityScheduleLock,
  type ActivityScheduleLockDocument,
} from '../../../database/schemas';
import { TownLookup } from '../../../shared/town-lookup.service';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import type {
  ActivityCreatedEvent,
  ActivityUpdatedEvent,
} from '../../notifications/events/activity.events';
import { AppEvent } from '../../notifications/events/app.events';
import type { CreateActivityDto, UpdateActivityDto } from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
import {
  activityChangeLabel,
  compareActivity,
  resolveUpdateOutcome,
  snapshotActivity,
} from '../helpers/activity-change.util';
import { activityStatus } from '../helpers/activity-status.util';
import { activityTownFilter } from '../helpers/activity-town.util';
import { ActivityLookup } from './activity-lookup.service';
import { ActivityQueryService } from './activity-query.service';
import { ReservationService } from './reservation.service';

/** Day/month/year in Cameroon time, whatever timezone the server runs in. */
const formatEventDate = (date: Date): string =>
  date.toLocaleDateString('fr-FR', { timeZone: 'Africa/Douala' });

@Injectable()
export class ActivityCommandService {
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(ActivityScheduleLock.name)
    private readonly scheduleLocks: Model<ActivityScheduleLockDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly unitOfWork: UnitOfWork,
    private readonly reservations: ReservationService,
    private readonly towns: TownLookup,
    private readonly activities: ActivityLookup,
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

    if (endDate <= startDate) {
      throw new BadRequestAppException(
        ErrorCode.ACTIVITY_END_DATE_BEFORE_START,
      );
    }

    const { _id: townId } = await this.towns.require(
      dto.townId,
      () => new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
    );

    const { _id: hostTownId } = await this.towns.require(
      dto.hostTownId,
      () => new BadRequestAppException(ErrorCode.ACTIVITY_HOST_TOWN_REQUIRED),
    );
    assertTownAccess(currentUser, hostTownId.toString(), 'write');

    const includedTownIds = await this.resolveIncludedTownIds(
      dto.includedTownIds,
      hostTownId,
    );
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

    const saved = await this.scheduleExclusively(
      [townId, hostTownId, ...includedTownIds],
      async () => {
        await this.assertNoOverlappingActivity(startDate, endDate, [
          townId,
          hostTownId,
          ...includedTownIds,
        ]);
        return newActivity.save();
      },
    );
    const result = await this.activityQuery.findById(saved._id.toString());

    this.eventEmitter.emit(AppEvent.ACTIVITY_CREATED, {
      ...this.activityHelper.event(saved, currentUser),
      scheduledDate: formatEventDate(saved.startDate),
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
    const activity = await this.activities.require(id);
    assertTownAccess(currentUser, activity.hostTownId.toString(), 'write');

    // The form sends the version it was loaded with; cancel and restore don't.
    const loadedVersion = activity.editVersion ?? 0;
    if (
      dto.expectedVersion !== undefined &&
      dto.expectedVersion !== loadedVersion
    ) {
      throw new ConflictAppException(ErrorCode.ACTIVITY_VERSION_CONFLICT);
    }

    const previousStatus = activityStatus(activity);
    if (previousStatus === ActivityStatus.COMPLETED) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }

    const before = snapshotActivity(activity);
    const townsBefore = this.activityHelper.eventTowns(activity).townIds;

    if (dto.startDate !== undefined) {
      const startDate = new Date(dto.startDate);
      if (startDate.getTime() !== activity.startDate.getTime()) {
        this.activityHelper.validateActivityDate(startDate);
      }
      activity.startDate = startDate;
    }
    if (dto.endDate !== undefined) activity.endDate = new Date(dto.endDate);
    if (activity.endDate <= activity.startDate) {
      throw new BadRequestAppException(
        ErrorCode.ACTIVITY_END_DATE_BEFORE_START,
      );
    }

    let newVenueName: string | undefined;
    if (dto.townId) {
      const newTown = await this.towns.require(
        dto.townId,
        () => new BadRequestAppException(ErrorCode.ACTIVITY_LOCATION_REQUIRED),
      );
      newVenueName = newTown.name;
      activity.townId = newTown._id;
    }

    // Sending CANCELLED cancels; sending any other status reopens a cancelled
    // activity. Nothing else is stored, the rest follows from the dates.
    if (dto.status !== undefined) {
      activity.isCancelled = dto.status === ActivityStatus.CANCELLED;
    }
    activity.title = dto.title?.trim() ?? activity.title;
    if (dto.activityType !== undefined)
      activity.activityType = dto.activityType;
    activity.notes = dto.notes?.trim() ?? activity.notes;
    if (dto.includedTownIds !== undefined) {
      activity.includedTownIds = await this.resolveIncludedTownIds(
        dto.includedTownIds,
        activity.hostTownId,
      );
    }

    const changes = compareActivity(before, snapshotActivity(activity));
    const changed = changes.categories;
    const outcome = resolveUpdateOutcome(
      activityStatus(activity),
      previousStatus,
    );

    if (!changed.size) {
      return operationResult(
        await this.activityQuery.findById(id),
        outcome.successCode,
      );
    }

    const changeType = activityChangeLabel(changes);
    activity.changeHistory.push({
      changeType,
      changedBy: new Types.ObjectId(currentUser.id),
      changedByName: currentUser.fullName,
      changedAt: new Date(),
      previousValues: changes.previousValues,
      newValues: changes.newValues,
      reason:
        dto.changeReason ||
        `Updated ${changeType.toLowerCase().replace(/_/g, ' ')}`,
    });

    const towns = [
      activity.townId,
      activity.hostTownId,
      ...(activity.includedTownIds ?? []),
    ];
    const movesInTime =
      changed.has('date') ||
      changed.has('location') ||
      changed.has('participants');
    await this.scheduleExclusively(movesInTime ? towns : [], async () => {
      // Someone else saved since this edit started: theirs would be undone.
      const claimed = await this.activityModel
        .updateOne(
          {
            _id: activity._id,
            $or: [
              { editVersion: loadedVersion },
              ...(loadedVersion === 0
                ? [{ editVersion: { $exists: false } }]
                : []),
            ],
          },
          { $inc: { editVersion: 1 } },
          { timestamps: false },
        )
        .exec();
      if (!claimed.modifiedCount) {
        throw new ConflictAppException(ErrorCode.ACTIVITY_VERSION_CONFLICT);
      }
      if (movesInTime) {
        await this.assertNoOverlappingActivity(
          activity.startDate,
          activity.endDate,
          towns,
          activity._id,
        );
      }
      await activity.save();
    });

    const townsAfter = this.activityHelper.eventTowns(activity).townIds;
    const removedTownIds = townsBefore.filter(
      (townId) => !townsAfter.includes(townId),
    );
    await this.reservations.deactivateLinksOfRemovedTowns(
      activity._id,
      removedTownIds,
    );

    const basePayload = this.activityHelper.event(activity, currentUser);
    if (outcome.event === AppEvent.ACTIVITY_UPDATED) {
      const changedFields = (['date', 'location'] as const).filter((category) =>
        changed.has(category),
      );
      this.eventEmitter.emit(AppEvent.ACTIVITY_UPDATED, {
        ...basePayload,
        changedFields,
        newDate: changed.has('date')
          ? formatEventDate(activity.startDate)
          : undefined,
        newLocation: changed.has('location') ? newVenueName : undefined,
        removedTownIds,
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
    const activity = await this.activities.require(id);

    if (activity.isAttendanceLocked) {
      throw new BadRequestAppException(ErrorCode.ATTENDANCE_ALREADY_LOCKED);
    }

    activity.isDeleted = true;
    activity.deletedAt = new Date();
    await activity.save();

    this.eventEmitter.emit(
      AppEvent.ACTIVITY_DELETED,
      this.activityHelper.event(activity, currentUser),
    );

    return operationResult({ success: true }, SuccessCode.ACTIVITY_DELETED);
  }

  /** Only the host town needs write access: a PC may invite any town. */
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
      const { _id: resolved } = await this.towns.require(
        rawId,
        () => new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND),
      );
      if (
        !(excludeTownId && resolved.equals(excludeTownId)) &&
        !resolvedIds.some((id) => id.equals(resolved))
      ) {
        resolvedIds.push(resolved);
      }
    }
    return resolvedIds;
  }

  /**
   * Runs `work` in a transaction that first changes the schedule lock of each
   * town. Two activities planned at the same moment in one town therefore wait
   * for each other: the second one sees the first in its overlap check.
   */
  private async scheduleExclusively<T>(
    townIds: ReadonlyArray<Types.ObjectId | null | undefined>,
    work: () => Promise<T>,
  ): Promise<T> {
    const ids = [
      ...new Set(townIds.filter(Boolean).map((id) => String(id))),
    ].map((id) => new Types.ObjectId(id));
    // Created outside the transaction, so that two first-time creates don't
    // collide on the insert.
    if (ids.length) {
      await this.scheduleLocks.bulkWrite(
        ids.map((_id) => ({
          updateOne: {
            filter: { _id },
            update: { $setOnInsert: { version: 0 } },
            upsert: true,
          },
        })),
      );
    }
    return this.unitOfWork.run(async () => {
      if (ids.length) {
        await this.scheduleLocks
          .updateMany({ _id: { $in: ids } }, { $inc: { version: 1 } })
          .exec();
      }
      return work();
    });
  }

  private async assertNoOverlappingActivity(
    startDate: Date,
    endDate: Date,
    townIds: Types.ObjectId[],
    excludeId?: Types.ObjectId,
  ): Promise<void> {
    const overlap = await this.activityModel
      .exists({
        isDeleted: false,
        isCancelled: false,
        startDate: { $lt: endDate },
        endDate: { $gt: startDate },
        ...(excludeId ? { _id: { $ne: excludeId } } : {}),
        ...activityTownFilter(townIds),
      })
      .exec();
    if (overlap)
      throw new BadRequestAppException(ErrorCode.ACTIVITY_OVERLAPPING);
  }
}
