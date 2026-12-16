import {
  BIRTHDAY_RULES,
  DateUtil,
  type IUpcomingBirthday,
  JR_AGE_RANGE,
  SCHEDULES,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import type { Model, Types } from 'mongoose';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import { User, type UserDocument } from '../../../database/schemas';
import { NOT_REVOKED_FILTER } from '../../../shared/account-access.util';
import { APPROVED_MEMBER_FILTER } from '../../../shared/approved-member-filter';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  BirthdayTodayEvent,
  BirthdayUpcomingEvent,
} from '../../notifications/events/intake.events';

const twoDigits = (value: number): string => String(value).padStart(2, '0');
/** "MM-DD", the way a birth date is stored. */
const monthAndDay = (date: Date): string =>
  `${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

@Injectable()
export class BirthdayReminderService {
  private readonly logger = new Logger(BirthdayReminderService.name);

  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Runs at 08:00 UTC, 09:00 in Cameroon. Tells the leaders of a town about a
   * member's birthday one week before, and again on the day. Members who are now
   * too old to be JR stop counting as one.
   */
  @Cron(SCHEDULES.DAILY_AT_8_AM)
  async runDaily(): Promise<void> {
    const today = DateUtil.now();
    await this.endJrStatus(today);
    await this.sendReminders(today);
  }

  /**
   * Looks at everyone past the age and not only at today's birthdays, so a day
   * on which the server was off is made up for.
   */
  private async endJrStatus(today: Date): Promise<void> {
    // Whoever was born on this day or before has passed the last JR birthday.
    const lastBirthDate = `${today.getFullYear() - JR_AGE_RANGE.MAX - 1}-${monthAndDay(today)}`;
    const { modifiedCount } = await this.userModel.updateMany(
      // Some birth dates have a time after the day; "~" sorts after it.
      { isJr: true, dateOfBirth: { $lte: `${lastBirthDate}~` } },
      { $set: { isJr: false } },
    );
    if (modifiedCount > 0) {
      this.logger.log(`${modifiedCount} member(s) passed the JR age.`);
    }
  }

  private async sendReminders(today: Date): Promise<void> {
    const nextWeek = DateUtil.addDays(
      today,
      BIRTHDAY_RULES.ADVANCE_NOTICE_DAYS,
    );

    const celebrants = await this.findBornOn(monthAndDay(today));
    for (const member of celebrants) {
      this.eventEmitter.emit(
        AppEvent.REMINDER_BIRTHDAY_TODAY,
        this.birthdayEvent(member, today),
      );
    }
    const upcoming = await this.findBornOn(monthAndDay(nextWeek));
    for (const member of upcoming) {
      this.eventEmitter.emit(AppEvent.REMINDER_BIRTHDAY_UPCOMING, {
        ...this.birthdayEvent(member, nextWeek),
        daysUntil: BIRTHDAY_RULES.ADVANCE_NOTICE_DAYS,
        formattedDate: `${twoDigits(nextWeek.getDate())}/${twoDigits(nextWeek.getMonth() + 1)}`,
      } satisfies BirthdayUpcomingEvent);
    }
    this.logger.log(
      `Birthday reminders sent: ${celebrants.length} for today, ${upcoming.length} for next week.`,
    );
  }

  /**
   * Birthdays in the given month, in these towns or everywhere. Today's come
   * first, then the ones still to come, then the ones that have passed.
   */
  async getUpcomingBirthdays(
    townIds: Types.ObjectId[] | undefined,
    month: number,
    now: Date,
  ): Promise<{
    upcomingBirthdays: IUpcomingBirthday[];
    hasBirthdayToday: boolean;
    todayCelebrants: IUpcomingBirthday[];
  }> {
    const members = await this.findBornOn(`${twoDigits(month)}-`, townIds);
    const upcomingBirthdays = members
      .map((member): IUpcomingBirthday => {
        const birthDay = Number(member.dateOfBirth.slice(8, 10));
        const daysUntil = birthDay - now.getDate();
        return {
          id: member._id.toString(),
          fullName: member.fullName,
          avatarUrl: member.avatarUrl,
          dateOfBirth: member.dateOfBirth,
          birthMonth: month,
          birthDay,
          ageTurning: Math.max(0, this.ageIn(now, member)),
          isToday: daysUntil === 0,
          daysUntil,
          phoneNumber: member.phoneNumber,
          homeTownName: toTownSummary(member.homeTownId)?.name,
        };
      })
      .sort(
        (a, b) =>
          Number(a.daysUntil < 0) - Number(b.daysUntil < 0) ||
          a.birthDay - b.birthDay,
      );
    const todayCelebrants = upcomingBirthdays.filter(({ isToday }) => isToday);
    return {
      upcomingBirthdays,
      hasBirthdayToday: todayCelebrants.length > 0,
      todayCelebrants,
    };
  }

  /**
   * Members whose birth date has this month, or month and day ("MM-" or
   * "MM-DD"). Birth dates are text starting with YYYY-MM-DD; some also have a
   * time after it.
   */
  private findBornOn(monthOrDay: string, townIds?: Types.ObjectId[]) {
    return this.userModel
      .find({
        dateOfBirth: { $regex: `^\\d{4}-${monthOrDay}` },
        ...NOT_REVOKED_FILTER,
        ...APPROVED_MEMBER_FILTER,
        ...(townIds ? { homeTownId: { $in: townIds } } : {}),
      })
      .populate('homeTownId', 'name code')
      .exec();
  }

  private birthdayEvent(member: UserDocument, birthday: Date) {
    return {
      memberId: member._id.toString(),
      memberName: member.fullName,
      townId: refId(member.homeTownId),
      townName: toTownSummary(member.homeTownId)?.name ?? '',
      age: this.ageIn(birthday, member),
    } satisfies BirthdayTodayEvent;
  }

  /** The age someone turns in the year of `date`. */
  private ageIn(date: Date, { dateOfBirth }: UserDocument): number {
    return date.getFullYear() - Number(dateOfBirth.slice(0, 4));
  }
}
