import type {
  GlobalSearchResultType,
  IGlobalSearchGroup,
  IGlobalSearchResponse,
  IGlobalSearchResult,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { QueryFilterUtil } from '../../core/utils/query-filter.util';
import {
  Activity,
  type ActivityDocument,
  Attendance,
  type AttendanceDocument,
  IntakeStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
import type { GlobalSearchQueryDto } from './dto/global-search-query.dto';

@Injectable()
export class SearchService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Town.name) private readonly towns: Model<TownDocument>,
    @InjectModel(Activity.name)
    private readonly activities: Model<ActivityDocument>,
    @InjectModel(Attendance.name)
    private readonly attendance: Model<AttendanceDocument>,
  ) {}

  async search(query: GlobalSearchQueryDto): Promise<IGlobalSearchResponse> {
    const term = query.q.trim();
    const limit = query.limit ?? 5;
    const town = await this.towns
      .findOne(QueryFilterUtil.townIdentifier(query.townId))
      .select('_id name code')
      .lean()
      .exec();

    if (!town) return { query: term, groups: [], total: 0 };

    const townId = town._id as Types.ObjectId;
    const regex = new RegExp(QueryFilterUtil.escapeRegex(term), 'i');
    const activityTownFilter = {
      $or: [{ townId }, { hostTownId: townId }, { includedTownIds: townId }],
    };

    const [members, intakes, activityDocs, attendanceDocs, transferUsers] =
      await Promise.all([
        this.searchMembers(townId, regex, limit, false),
        this.searchMembers(townId, regex, limit, true),
        this.activities
          .find({
            isDeleted: false,
            ...activityTownFilter,
            $and: [
              {
                $or: [
                  { title: regex },
                  { notes: regex },
                  { locationVenue: regex },
                  { 'reports.filename': regex },
                  { 'reports.summary': regex },
                  { 'reports.uploadedByName': regex },
                  { 'report.filename': regex },
                  { 'report.summary': regex },
                  { 'report.uploadedByName': regex },
                ],
              },
            ],
          })
          .sort({ startDate: -1 })
          .limit(limit * 2)
          .lean()
          .exec(),
        this.searchAttendance(activityTownFilter, townId, regex, limit),
        this.searchTransfers(townId, regex, limit),
      ]);

    const memberGroup = this.memberGroup('MEMBER', members, townId);
    const intakeGroup = this.memberGroup('INTAKE', intakes, townId);
    const activityResults: IGlobalSearchResult[] = [];
    const reportResults: IGlobalSearchResult[] = [];

    for (const activity of activityDocs as any[]) {
      const reports = activity.reports?.length
        ? activity.reports
        : activity.report
          ? [activity.report]
          : [];
      const matchingReports = reports.filter(
        (report: any) =>
          regex.test(report.filename ?? '') ||
          regex.test(report.summary ?? '') ||
          regex.test(report.uploadedByName ?? ''),
      );
      for (const report of matchingReports) {
        if (reportResults.length >= limit) break;
        reportResults.push({
          id: `${activity._id.toString()}:${report.fileId}`,
          type: 'REPORT',
          title: report.filename,
          subtitle: activity.title,
          townId: townId.toString(),
          entityId: activity._id.toString(),
          parentId: activity._id.toString(),
          subTab: 'report',
          metadata: { summary: report.summary },
        });
      }

      if (
        activityResults.length < limit &&
        (regex.test(activity.title ?? '') ||
          regex.test(activity.notes ?? '') ||
          regex.test(activity.locationVenue ?? ''))
      ) {
        activityResults.push({
          id: activity._id.toString(),
          type: 'ACTIVITY',
          title: activity.title,
          subtitle: activity.locationVenue,
          townId: townId.toString(),
          entityId: activity._id.toString(),
          metadata: {
            startDate: activity.startDate?.toISOString?.(),
            activityType: activity.activityType,
          },
        });
      }
    }

    const groups = [
      memberGroup,
      this.group('ACTIVITY', activityResults),
      intakeGroup,
      this.group('ATTENDANCE', attendanceDocs),
      this.group('REPORT', reportResults),
      this.group('TOWN_TRANSFER', transferUsers),
    ].filter((group) => group.results.length > 0);

    return {
      query: term,
      groups,
      total: groups.reduce((sum, group) => sum + group.total, 0),
    };
  }

  private async searchMembers(
    townId: Types.ObjectId,
    regex: RegExp,
    limit: number,
    pending: boolean,
  ) {
    const filter = {
      homeTownId: townId,
      isAnonymized: { $ne: true },
      intakeStatus: pending
        ? IntakeStatus.PENDING_REVIEW
        : IntakeStatus.APPROVED,
      $or: [
        { fullName: regex },
        { phoneNumber: regex },
        { email: regex },
        ...(pending ? [{ intakeNote: regex }] : []),
      ],
    };
    const [items, total] = await Promise.all([
      this.users.find(filter).sort({ fullName: 1 }).limit(limit).lean().exec(),
      this.users.countDocuments(filter).exec(),
    ]);
    return { items, total };
  }

  private memberGroup(
    type: 'MEMBER' | 'INTAKE',
    data: { items: any[]; total: number },
    townId: Types.ObjectId,
  ): IGlobalSearchGroup {
    return {
      type,
      total: data.total,
      results: data.items.map((member) => ({
        id: member._id.toString(),
        type,
        title: member.fullName,
        subtitle: member.phoneNumber || member.email,
        townId: townId.toString(),
        entityId: member._id.toString(),
        subTab: type === 'INTAKE' ? 'reviews' : 'directory',
        metadata: { email: member.email, role: member.role },
      })),
    };
  }

  private async searchAttendance(
    activityTownFilter: Record<string, unknown>,
    activeTownId: Types.ObjectId,
    regex: RegExp,
    limit: number,
  ): Promise<IGlobalSearchResult[]> {
    const activities = await this.activities
      .find({ isDeleted: false, ...activityTownFilter })
      .select('_id title townId')
      .lean()
      .exec();
    if (activities.length === 0) return [];
    const activityMap = new Map(
      activities.map((activity: any) => [activity._id.toString(), activity]),
    );
    const docs = await this.attendance
      .find({
        activityId: { $in: activities.map((activity: any) => activity._id) },
        attendees: {
          $elemMatch: {
            attendeeType: 'GUEST',
            $or: [
              { 'guestInfo.fullName': regex },
              { 'guestInfo.phoneNumber': regex },
              { 'guestInfo.notes': regex },
            ],
          },
        },
      })
      .limit(limit)
      .lean()
      .exec();
    const results: IGlobalSearchResult[] = [];
    for (const doc of docs as any[]) {
      const activity = activityMap.get(doc.activityId.toString()) as any;
      for (const attendee of doc.attendees ?? []) {
        const guest = attendee.guestInfo;
        if (
          !guest ||
          (!regex.test(guest.fullName ?? '') &&
            !regex.test(guest.phoneNumber ?? '') &&
            !regex.test(guest.notes ?? ''))
        )
          continue;
        results.push({
          id: attendee._id?.toString() ?? `${doc._id}:${results.length}`,
          type: 'ATTENDANCE',
          title: guest.fullName,
          subtitle: activity?.title,
          townId: activeTownId.toString(),
          entityId: doc.activityId.toString(),
          parentId: doc.activityId.toString(),
          subTab: 'attendance',
          metadata: { phoneNumber: guest.phoneNumber },
        });
        if (results.length >= limit) return results;
      }
    }
    return results;
  }

  private async searchTransfers(
    townId: Types.ObjectId,
    regex: RegExp,
    limit: number,
  ): Promise<IGlobalSearchResult[]> {
    const town = townId.toString();
    const matchingTownIds = await this.towns
      .find({ $or: [{ name: regex }, { code: regex }] })
      .select('_id')
      .lean()
      .exec();
    const matchedTownValues = matchingTownIds.map((item: any) =>
      item._id.toString(),
    );
    const searchConditions: Record<string, unknown>[] = [
      { fullName: regex },
      { phoneNumber: regex },
      { 'transferHistory.transferredBy': regex },
      { 'transferHistory.reason': regex },
    ];
    if (matchedTownValues.length > 0) {
      searchConditions.push(
        { 'transferHistory.fromTownId': { $in: matchedTownValues } },
        { 'transferHistory.toTownId': { $in: matchedTownValues } },
      );
    }
    const docs = await this.users
      .find({
        $and: [
          {
            transferHistory: {
              $elemMatch: { $or: [{ fromTownId: town }, { toTownId: town }] },
            },
          },
          {
            $or: searchConditions,
          },
        ],
      })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((member: any) => ({
      id: member._id.toString(),
      type: 'TOWN_TRANSFER',
      title: member.fullName,
      subtitle: member.phoneNumber,
      townId: town,
      entityId: member._id.toString(),
      subTab: 'transfers',
    }));
  }

  private group(
    type: GlobalSearchResultType,
    results: IGlobalSearchResult[],
  ): IGlobalSearchGroup {
    return { type, results, total: results.length };
  }
}
