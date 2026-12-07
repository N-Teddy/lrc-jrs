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
  ActivityCancelledEvent,
  ActivityCompletedEvent,
  ActivityCreatedEvent,
  ActivityDeletedEvent,
  ActivityReopenedEvent,
  ActivityUpdatedEvent,
} from '../../notifications/events/activity.events';
import { AppEvent } from '../../notifications/events/app.events';
import type { CreateActivityDto, UpdateActivityDto } from '../dto';
import { ActivityHelper } from '../helpers/activity.helper';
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

    let hostTownId: Types.ObjectId | null = null;
    if (dto.hostTownId) {
      const hostTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(dto.hostTownId),
        { required: false },
      );
      hostTownId = (hostTown?._id as Types.ObjectId | undefined) ?? null;
    } else if (currentUser.homeTownId) {
      const hostTown = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(currentUser.homeTownId),
        { required: false },
      );
      hostTownId = (hostTown?._id as Types.ObjectId | undefined) ?? null;
    } else {
      hostTownId = townId;
    }

    const status = this.activityHelper.determineStatus(startDate, endDate);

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
      hostTownId: (hostTownId ?? townId).toString(),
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

    const effectiveStatus = this.activityHelper.effectiveStatus(activity);

    if (effectiveStatus === ActivityStatus.COMPLETED) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
    }

    // Detect critical changes for audit history
    let dateChanged = false;
    let locationChanged = false;
    let statusChanged = false;
    let typeChanged = false;
    let participantsChanged = false;
    let detailsChanged = false;

    const previousValues: Record<string, any> = {};
    const newValues: Record<string, any> = {};

    if (dto.startDate) {
      const newStart = new Date(dto.startDate);
      if (activity.startDate.toISOString() !== newStart.toISOString()) {
        this.activityHelper.validateActivityDate(newStart);
        dateChanged = true;
        previousValues.startDate = activity.startDate.toISOString();
        newValues.startDate = newStart.toISOString();
        activity.startDate = newStart;
      }
    }

    if (dto.endDate) {
      const newEnd = new Date(dto.endDate);
      if (activity.endDate.toISOString() !== newEnd.toISOString()) {
        dateChanged = true;
        previousValues.endDate = activity.endDate.toISOString();
        newValues.endDate = newEnd.toISOString();
        activity.endDate = newEnd;
      }
    }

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
      const newTownId = newTown._id as Types.ObjectId;
      if (activity.townId.toString() !== newTownId.toString()) {
        locationChanged = true;
        previousValues.townId = activity.townId.toString();
        newValues.townId = newTownId.toString();
        activity.townId = newTownId;
      }
    }

    // Handle activity cancellation and reopening
    if (dto.status === ActivityStatus.CANCELLED) {
      if (activity.status !== ActivityStatus.CANCELLED) {
        statusChanged = true;
        previousValues.status = activity.status;
        newValues.status = ActivityStatus.CANCELLED;
        activity.status = ActivityStatus.CANCELLED;
      }
    } else if (activity.status === ActivityStatus.CANCELLED && dto.status) {
      // Reopen cancelled activity
      const restoredStatus = this.activityHelper.determineStatus(
        activity.startDate,
        activity.endDate,
      );
      statusChanged = true;
      previousValues.status = ActivityStatus.CANCELLED;
      newValues.status = restoredStatus;
      activity.status = restoredStatus;
    } else if (activity.status !== ActivityStatus.CANCELLED) {
      const computedStatus = this.activityHelper.determineStatus(
        activity.startDate,
        activity.endDate,
      );
      if (computedStatus !== activity.status) {
        statusChanged = true;
        previousValues.status = activity.status;
        newValues.status = computedStatus;
        activity.status = computedStatus;
      }
    }

    if (dto.title !== undefined) {
      const trimmedTitle = dto.title.trim();
      if (trimmedTitle !== activity.title) {
        detailsChanged = true;
        previousValues.title = activity.title;
        newValues.title = trimmedTitle;
        activity.title = trimmedTitle;
      }
    }

    if (dto.activityType !== undefined) {
      if (dto.activityType !== activity.activityType) {
        typeChanged = true;
        previousValues.activityType = activity.activityType;
        newValues.activityType = dto.activityType;
        activity.activityType = dto.activityType;
      }
    }

    if (dto.notes !== undefined) {
      const trimmedNotes = dto.notes?.trim() || '';
      const existingNotes = activity.notes?.trim() || '';
      if (trimmedNotes !== existingNotes) {
        detailsChanged = true;
        previousValues.notes = activity.notes || '';
        newValues.notes = trimmedNotes;
        activity.notes = trimmedNotes;
      }
    }

    if (dto.includedTownIds !== undefined) {
      const updatedIncludedTownIds = await this.resolveIncludedTownIds(
        dto.includedTownIds,
        activity.hostTownId,
      );

      const prevIds = (activity.includedTownIds || [])
        .map((id) => id.toString())
        .sort();
      const nextIds = updatedIncludedTownIds.map((id) => id.toString()).sort();

      const areParticipantsEqual =
        prevIds.length === nextIds.length &&
        prevIds.every((id, idx) => id === nextIds[idx]);

      if (!areParticipantsEqual) {
        participantsChanged = true;
        previousValues.includedTownIds = prevIds;
        newValues.includedTownIds = nextIds;
        activity.includedTownIds = updatedIncludedTownIds;
      }
    }

    // Push to change history if any audited field changed
    const hasAnyChange =
      dateChanged ||
      locationChanged ||
      statusChanged ||
      typeChanged ||
      participantsChanged ||
      detailsChanged;

    if (hasAnyChange) {
      let changeType = 'UPDATED';
      if (activity.status === ActivityStatus.CANCELLED && statusChanged) {
        changeType = 'CANCELLED';
      } else if (
        previousValues.status === ActivityStatus.CANCELLED &&
        statusChanged
      ) {
        changeType = 'REOPENED';
      } else if (
        dateChanged &&
        !typeChanged &&
        !participantsChanged &&
        !detailsChanged
      ) {
        changeType = 'RESCHEDULED';
      } else if (
        locationChanged &&
        !dateChanged &&
        !typeChanged &&
        !participantsChanged &&
        !detailsChanged
      ) {
        changeType = 'LOCATION_CHANGED';
      } else if (
        typeChanged &&
        !dateChanged &&
        !locationChanged &&
        !participantsChanged &&
        !detailsChanged
      ) {
        changeType = 'TYPE_CHANGED';
      } else if (
        participantsChanged &&
        !dateChanged &&
        !locationChanged &&
        !typeChanged &&
        !detailsChanged
      ) {
        changeType = 'PARTICIPANTS_CHANGED';
      } else if (
        detailsChanged &&
        !dateChanged &&
        !locationChanged &&
        !typeChanged &&
        !participantsChanged
      ) {
        changeType = 'DETAILS_CHANGED';
      } else if (statusChanged) {
        changeType = 'STATUS_CHANGED';
      }

      activity.changeHistory.push({
        changeType,
        changedBy: new Types.ObjectId(currentUser.id),
        changedByName: currentUser.fullName,
        changedAt: new Date(),
        previousValues,
        newValues,
        reason:
          dto.changeReason ||
          `Updated ${changeType.toLowerCase().replace(/_/g, ' ')}`,
      });
    }

    await activity.save();

    const { townIdStr, allTownIds } = this.activityEventTownIds(activity);

    // Determine which specific event to emit
    const changedFields: string[] = [];
    if (dateChanged) changedFields.push('date');
    if (locationChanged) changedFields.push('location');
    if (statusChanged) changedFields.push('status');

    if (activity.status === ActivityStatus.CANCELLED) {
      this.eventEmitter.emit(AppEvent.ACTIVITY_CANCELLED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityCancelledEvent);
    } else if (previousValues.status === ActivityStatus.CANCELLED) {
      this.eventEmitter.emit(AppEvent.ACTIVITY_REOPENED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityReopenedEvent);
    } else if (activity.status === ActivityStatus.COMPLETED) {
      this.eventEmitter.emit(AppEvent.ACTIVITY_COMPLETED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityCompletedEvent);
    } else {
      this.eventEmitter.emit(AppEvent.ACTIVITY_UPDATED, {
        activityId: id,
        activityTitle: activity.title,
        hostTownId: townIdStr,
        includedTownIds: allTownIds.slice(1),
        changedFields,
        newDate: dateChanged
          ? new Date(activity.startDate).toLocaleDateString()
          : undefined,
        newLocation: locationChanged
          ? (activity.townId?.toString() ?? undefined)
          : undefined,
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies ActivityUpdatedEvent);
    }

    const result = await this.activityQuery.findById(id);
    const successCode =
      activity.status === ActivityStatus.CANCELLED
        ? SuccessCode.ACTIVITY_CANCELLED
        : previousValues.status === ActivityStatus.CANCELLED
          ? SuccessCode.ACTIVITY_REOPENED
          : activity.status === ActivityStatus.COMPLETED
            ? SuccessCode.ACTIVITY_CLOSED
            : SuccessCode.ACTIVITY_UPDATED;

    return operationResult(result, successCode);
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

    activity.isDeleted = true;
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
    const resolvedIds: Types.ObjectId[] = [];
    if (!Array.isArray(rawIds)) return resolvedIds;
    for (const rawId of rawIds) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(rawId),
        { required: false },
      );
      const resolved = town?._id as Types.ObjectId | undefined;
      if (
        resolved &&
        !(excludeTownId && resolved.equals(excludeTownId)) &&
        !resolvedIds.some((id) => id.equals(resolved))
      ) {
        resolvedIds.push(resolved);
      }
    }
    return resolvedIds;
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
