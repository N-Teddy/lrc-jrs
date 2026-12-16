import type { NotificationResource } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { JifiHubWhatsAppChannel } from '../channels/whatsapp/jifihub.whatsapp.channel';
import { AppEvent } from '../events/app.events';
import type {
  BirthdayTodayEvent,
  BirthdayUpcomingEvent,
  IntakeApprovedEvent,
  IntakeRejectedEvent,
  IntakeSubmittedEvent,
  RegistrationLinkDeactivatedEvent,
} from '../events/intake.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

const aboutIntake = (
  entityId: string,
  townId: string,
): NotificationResource => ({ entityType: 'INTAKE', entityId, townId });

const aboutBirthday = (event: BirthdayTodayEvent): NotificationResource => ({
  entityType: 'BIRTHDAY',
  entityId: event.memberId,
  townId: event.townId,
  subTab: 'directory',
});

@Injectable()
export class IntakeNotificationListener {
  constructor(
    private readonly dispatch: NotificationDispatchService,
    private readonly whatsApp: JifiHubWhatsAppChannel,
  ) {}

  @OnAppEvent(AppEvent.INTAKE_SUBMITTED)
  onSubmitted(event: IntakeSubmittedEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      level: 'INFO',
      action: 'MEMBER_INTAKE_SUBMITTED',
      text: 'intake.submitted',
      bodyParams: { name: event.applicantName },
      resource: aboutIntake(event.intakeId, event.townId),
    });
  }

  @OnAppEvent(AppEvent.INTAKE_APPROVED)
  async onApproved(event: IntakeApprovedEvent): Promise<void> {
    const notice = {
      level: 'SUCCESS',
      action: 'MEMBER_INTAKE_APPROVED',
      resource: aboutIntake(event.intakeId, event.townId),
    } as const;
    await this.dispatch.toPerson(event.memberId, {
      ...notice,
      text: 'intake.approvedSelf',
      bodyParams: { actor: event.actorName },
    });
    await this.dispatch.toLeaders(event, {
      ...notice,
      text: 'intake.approved',
      bodyParams: { name: event.memberName, actor: event.actorName },
      push: false,
    });
  }

  @OnAppEvent(AppEvent.INTAKE_REJECTED)
  async onRejected(event: IntakeRejectedEvent): Promise<void> {
    await this.dispatch.toLeaders(event, {
      level: 'WARNING',
      action: 'MEMBER_INTAKE_REJECTED',
      text: 'intake.rejected',
      bodyParams: { name: event.applicantName, actor: event.actorName },
      resource: aboutIntake(event.intakeId, event.townId),
      push: false,
    });

    // The applicant has no app account
    if (event.applicantPhone) {
      await this.whatsApp.sendText(
        event.applicantPhone,
        `Bonjour ${event.applicantName}, votre demande d'adhésion a été examinée. Veuillez contacter votre coordinateur local pour plus d'informations.`,
      );
    }
  }

  @OnAppEvent(AppEvent.REGISTRATION_LINK_DEACTIVATED)
  onLinkDeactivated(event: RegistrationLinkDeactivatedEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      level: 'WARNING',
      action: 'SYSTEM_ANNOUNCEMENT',
      text: 'registrationLinkDeactivated',
      bodyParams: { town: event.townName, by: event.actorName },
      resource: {
        ...aboutIntake(event.linkId, event.townId),
        subTab: 'links',
      },
    });
  }

  @OnAppEvent(AppEvent.REMINDER_BIRTHDAY_TODAY)
  onBirthdayToday(event: BirthdayTodayEvent): Promise<void> {
    const { memberName: name, townName: town, age } = event;
    return this.dispatch.toLeaders(event, {
      level: 'INFO',
      action: 'MEMBER_BIRTHDAY_TODAY',
      text: 'birthday.today',
      titleParams: { name, age },
      bodyParams: { name, age, town },
      resource: aboutBirthday(event),
    });
  }

  @OnAppEvent(AppEvent.REMINDER_BIRTHDAY_UPCOMING)
  onBirthdayUpcoming(event: BirthdayUpcomingEvent): Promise<void> {
    const { memberName: name, townName: town, age } = event;
    return this.dispatch.toLeaders(event, {
      level: 'INFO',
      action: 'MEMBER_BIRTHDAY_UPCOMING_7D',
      text: 'birthday.upcoming7d',
      titleParams: { name, age },
      bodyParams: {
        name,
        age,
        town,
        date: event.formattedDate,
        days: event.daysUntil,
      },
      resource: aboutBirthday(event),
    });
  }
}
