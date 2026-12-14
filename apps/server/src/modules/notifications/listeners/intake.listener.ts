import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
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

@Injectable()
export class IntakeNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.INTAKE_SUBMITTED)
  async onIntakeSubmitted(event: IntakeSubmittedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'MEMBER_INTAKE_SUBMITTED',
      titleKey: 'notifications:intake.submittedTitle',
      bodyKey: 'notifications:intake.submittedBody',
      bodyParams: { name: event.applicantName },
      resource: {
        entityType: 'INTAKE',
        entityId: event.intakeId,
        townId: event.townId,
      },
    });
  }

  @OnAppEvent(AppEvent.INTAKE_APPROVED)
  async onIntakeApproved(event: IntakeApprovedEvent): Promise<void> {
    // Notify the new member
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.memberId],
      level: 'SUCCESS',
      action: 'MEMBER_INTAKE_APPROVED',
      titleKey: 'notifications:intake.approvedSelfTitle',
      bodyKey: 'notifications:intake.approvedSelfBody',
      bodyParams: { actor: event.actorName },
      resource: {
        entityType: 'INTAKE',
        entityId: event.intakeId,
        townId: event.townId,
      },
    });

    // Notify town AP and PC
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'SUCCESS',
      action: 'MEMBER_INTAKE_APPROVED',
      titleKey: 'notifications:intake.approvedTitle',
      bodyKey: 'notifications:intake.approvedBody',
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: {
        entityType: 'INTAKE',
        entityId: event.intakeId,
        townId: event.townId,
      },
    });
  }

  @OnAppEvent(AppEvent.INTAKE_REJECTED)
  async onIntakeRejected(event: IntakeRejectedEvent): Promise<void> {
    // Notify town AP and PC
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'WARNING',
      action: 'MEMBER_INTAKE_REJECTED',
      titleKey: 'notifications:intake.rejectedTitle',
      bodyKey: 'notifications:intake.rejectedBody',
      bodyParams: { name: event.applicantName, actor: event.actorName },
      resource: {
        entityType: 'INTAKE',
        entityId: event.intakeId,
        townId: event.townId,
      },
    });

    // Send direct WhatsApp to the applicant (they have no app account)
    if (event.applicantPhone) {
      await this.dispatch.send({
        channels: ['whatsapp'],
        directRecipients: [{ phone: event.applicantPhone, locale: 'fr' }],
        level: 'WARNING',
        action: 'MEMBER_INTAKE_REJECTED',
        titleKey: 'notifications:intake.rejectedApplicantTitle',
        bodyKey: 'notifications:intake.rejectedApplicantBody',
        renderedBody: `Bonjour ${event.applicantName}, votre demande d'adhésion a été examinée. Veuillez contacter votre coordinateur local pour plus d'informations.`,
      });
    }
  }

  @OnAppEvent(AppEvent.REGISTRATION_LINK_DEACTIVATED)
  async onRegistrationLinkDeactivated(
    event: RegistrationLinkDeactivatedEvent,
  ): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'WARNING',
      action: 'SYSTEM_ANNOUNCEMENT',
      titleKey: 'notifications:registrationLinkDeactivatedTitle',
      bodyKey: 'notifications:registrationLinkDeactivatedBody',
      bodyParams: { town: event.townName, by: event.actorName },
      resource: {
        entityType: 'INTAKE',
        entityId: event.linkId,
        townId: event.townId,
        subTab: 'links',
      },
    });
  }

  @OnAppEvent(AppEvent.REMINDER_BIRTHDAY_TODAY)
  async onBirthdayToday(event: BirthdayTodayEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'MEMBER_BIRTHDAY_TODAY',
      titleKey: 'notifications:birthday.todayTitle',
      titleParams: { name: event.memberName, age: event.age },
      bodyKey: 'notifications:birthday.todayBody',
      bodyParams: {
        name: event.memberName,
        age: event.age,
        town: event.townName,
      },
      resource: {
        entityType: 'BIRTHDAY',
        entityId: event.memberId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }

  @OnAppEvent(AppEvent.REMINDER_BIRTHDAY_UPCOMING)
  async onBirthdayUpcoming(event: BirthdayUpcomingEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'MEMBER_BIRTHDAY_UPCOMING_7D',
      titleKey: 'notifications:birthday.upcoming7dTitle',
      titleParams: { name: event.memberName, age: event.age },
      bodyKey: 'notifications:birthday.upcoming7dBody',
      bodyParams: {
        name: event.memberName,
        age: event.age,
        town: event.townName,
        date: event.formattedDate,
        days: event.daysUntil,
      },
      resource: {
        entityType: 'BIRTHDAY',
        entityId: event.memberId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }
}
