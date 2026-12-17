/**
 * The notifications the server writes. The apps show them from their key, and
 * the server turns them into text itself for phone banners, which the system
 * displays before any app code runs.
 */
const en = {
  activity: {
    monthlyDigest: {
      title: 'Monthly Activity Schedule',
      body: 'Check out the upcoming community activities planned for this month',
    },
    reminderParticipating: {
      title: 'Activity Reminder',
      body: 'Activity {{name}} is starting soon ({{date}})',
    },
    reportWarning: {
      title: 'Activity Report Due',
      body: 'The activity report for {{name}} has not yet been submitted',
    },
    createdTitle: 'New Activity Added',
    createdBody: '{{title}} scheduled for {{date}}',
    updatedTitle: 'Activity Updated',
    updatedBody: 'Details for {{title}} have been updated',
    rescheduledBody: '{{title}} has been rescheduled to {{newDate}}',
    locationChangedBody:
      'The location for {{title}} has moved to {{newLocation}}',
    cancelledTitle: 'Activity Cancelled',
    cancelledBody: '{{title}} has been cancelled',
    reopenedTitle: 'Activity Reopened',
    reopenedBody: '{{title}} has been reopened',
    completedTitle: 'Activity Concluded',
    completedBody:
      '{{title}} has concluded. Please finalize attendance and submit reports.',
    deletedTitle: 'Activity Deleted',
    deletedBody: '{{title}} was deleted',
    townRemovedTitle: 'Town Removed From Activity',
    townRemovedBody: '{{actor}} removed your town from {{title}}',
  },
  attendance: {
    recordedTitle: 'Attendance Finalized',
    recordedBody:
      'Attendance for {{title}} has been recorded ({{count}} attendees)',
    lockedTitle: 'Attendance Locked',
    lockedBody: 'Attendance for {{title}} has been finalized and locked',
    unlockedTitle: 'Attendance Unlocked',
    unlockedBody: 'Attendance for {{title}} was unlocked for modification',
  },
  member: {
    registeredTitle: 'New Member Joined',
    registeredBody: '{{name}} has joined {{town}}',
    updatedTitle: 'Member Profile Updated',
    updatedBody: 'Profile details for {{name}} have been updated',
    deletedTitle: 'Member Removed',
    deletedBody: '{{name}} was removed from {{town}}',
    transferredSelfTitle: 'Town Relocation',
    transferredSelfBody:
      'You have been transferred from {{fromTown}} to {{toTown}}',
    transferredTitle: 'Town Relocation',
    transferredBody: '{{name}} was transferred from {{fromTown}} to {{toTown}}',
    transferredOutTitle: 'Member Transferred Out',
    transferredOutBody: '{{name}} left {{fromTown}} for {{toTown}}',
    contactChangedByPcTitle: 'Coordinator Contact Changed',
    contactChangedByPcBody:
      '{{actor}} changed the phone number or email of coordinator {{name}}',
    updated: {
      fullNameBody: 'The full name of {{name}} was updated by {{actor}}',
      phoneNumberBody: 'The phone number of {{name}} was updated by {{actor}}',
      emailBody: 'The email address of {{name}} was updated by {{actor}}',
      dateOfBirthBody: 'The date of birth of {{name}} was updated by {{actor}}',
      roleBody: 'The role of {{name}} was updated by {{actor}}',
      homeTownIdBody: 'The home town of {{name}} was updated by {{actor}}',
      hasAppAccessBody: 'App access for {{name}} was updated by {{actor}}',
      avatarUrlBody: 'The avatar of {{name}} was updated by {{actor}}',
      genderBody: 'The gender of {{name}} was updated by {{actor}}',
      integrationDateBody:
        'The integration date of {{name}} was updated by {{actor}}',
      preferredLanguageBody:
        'The preferred language of {{name}} was updated by {{actor}}',
      isActivePCBody:
        'The coordinator status of {{name}} was updated by {{actor}}',
    },
  },
  access: {
    grantedTitle: 'App Access Granted',
    grantedBody: 'Your access to the LRC JRS portal is now active',
    revokedTitle: 'App Access Revoked',
    revokedBody: 'Your account access has been revoked by administration',
    revokedBroadcastTitle: 'Account Access Revoked',
    revokedBroadcastBody: 'Account access for {{name}} has been suspended.',
    roleChangedTitle: 'Role Updated',
    roleChangedBody: 'Your role has been updated to {{newRole}}',
    townScopeUpdatedTitle: 'Additional Town Access Granted',
    townScopeUpdatedBody:
      'Your access has been updated with permissions to view additional towns',
    pcAppointedTitle: 'Contact Person Appointment',
    pcAppointedBody: '{{actor}} appointed you as Contact Person for {{town}}.',
    pcSteppedDownTitle: 'Contact Person Role Ended',
    pcSteppedDownBody:
      'You are no longer the Contact Person for {{town}} (updated by {{actor}}).',
    newPcAnnouncedTitle: 'New Contact Person',
    newPcAnnouncedBody:
      'Please welcome {{name}} as the new Contact Person for {{town}}.',
  },
  auth: {
    temporaryPasswordTitle: 'Temporary Password Issued',
    temporaryPasswordBody:
      'Your temporary password has been generated. Check your email or WhatsApp for your credentials.',
    passwordChangedTitle: 'Security Alert: Password Changed',
    passwordChangedBody: 'The password for your account was recently updated',
    accountActivatedTitle: 'Account Activated',
    accountActivatedBody: '{{name}} has completed account setup and logged in.',
    passwordResetTitle: 'Password Reset Requested',
    passwordResetBody:
      'A password reset code was requested for your account. Check your email or WhatsApp.',
  },
  intake: {
    submittedTitle: 'New Member Self-Entry',
    submittedBody: '{{name}} submitted their member information',
    approvedSelfTitle: 'Information Validated',
    approvedSelfBody:
      'Your member information has been verified and recorded by {{actor}}',
    approvedTitle: 'Member Intake Approved',
    approvedBody: 'The intake for {{name}} was approved by {{actor}}',
    rejectedTitle: 'Member Intake Rejected',
    rejectedBody: 'The intake for {{name}} was rejected by {{actor}}',
    rejectedApplicantTitle: 'Membership Update',
    rejectedApplicantBody:
      'Your membership request has been reviewed. Please contact your local coordinator for more information.',
  },
  report: {
    uploadedTitle: 'Report Uploaded',
    uploadedBody: 'A report for {{title}} was uploaded by {{actor}}',
    deletedTitle: 'Report Deleted',
    deletedBody: 'A report for {{title}} was deleted by {{actor}}',
  },
  birthday: {
    todayTitle: '🎉 Birthday Today: {{name}} ({{age}} yrs)!',
    todayBody:
      "Today is {{name}}'s birthday ({{age}} yrs, {{town}}). Remember to send warm greetings on behalf of the community!",
    upcoming7dTitle: '🎂 Birthday in 7 Days: {{name}} ({{age}} yrs)',
    upcoming7dBody:
      '{{name}} ({{town}}) will turn {{age}} on {{date}}. Remember to prepare greetings.',
  },
  registrationLinkDeactivatedTitle: 'Registration Link Deactivated',
  registrationLinkDeactivatedBody:
    'The registration link for {{town}} was deactivated early by {{by}}',
};

// Typed as the English one, so a missing or extra key doesn't compile.
const fr: typeof en = {
  activity: {
    monthlyDigest: {
      title: 'Planning mensuel des activités',
      body: 'Découvrez les prochaines activités programmées ce mois-ci',
    },
    reminderParticipating: {
      title: "Rappel d'activité",
      body: "L'activité {{name}} commence bientôt ({{date}})",
    },
    reportWarning: {
      title: "Rapport d'activité attendu",
      body: "Le rapport d'activité pour {{name}} n'a pas encore été finalisé",
    },
    createdTitle: 'Nouvelle activité programmée',
    createdBody: '{{title}} programmée pour le {{date}}',
    updatedTitle: 'Activité modifiée',
    updatedBody: 'Les informations de {{title}} ont été mises à jour',
    rescheduledBody: '{{title}} a été reprogrammée au {{newDate}}',
    locationChangedBody:
      'Le lieu pour {{title}} a été déplacé à {{newLocation}}',
    cancelledTitle: 'Activité annulée',
    cancelledBody: '{{title}} a été annulée',
    reopenedTitle: 'Activité réouverte',
    reopenedBody: '{{title}} a été réouverte',
    completedTitle: 'Activité terminée',
    completedBody:
      '{{title}} a pris fin. Veuillez finaliser les présences et déposer le rapport.',
    deletedTitle: 'Activité supprimée',
    deletedBody: '{{title}} a été supprimée',
    townRemovedTitle: "Ville retirée de l'activité",
    townRemovedBody: '{{actor}} a retiré votre ville de {{title}}',
  },
  attendance: {
    recordedTitle: 'Présences enregistrées',
    recordedBody:
      'La feuille de présence pour {{title}} a été validée ({{count}} participants)',
    lockedTitle: 'Présences verrouillées',
    lockedBody:
      'La feuille de présence pour {{title}} a été validée et verrouillée',
    unlockedTitle: 'Présences déverrouillées',
    unlockedBody:
      'La feuille de présence pour {{title}} a été déverrouillée pour révision',
  },
  member: {
    registeredTitle: 'Nouveau membre inscrit',
    registeredBody: '{{name}} a rejoint la ville de {{town}}',
    updatedTitle: 'Profil membre mis à jour',
    updatedBody: 'Les informations du profil de {{name}} ont été mises à jour',
    deletedTitle: 'Membre retiré',
    deletedBody: '{{name}} a été retiré(e) de {{town}}',
    transferredSelfTitle: 'Mutation de ville',
    transferredSelfBody:
      'Vous avez été transféré(e) de {{fromTown}} vers {{toTown}}',
    transferredTitle: 'Mutation de ville',
    transferredBody: '{{name}} a été transféré de {{fromTown}} vers {{toTown}}',
    transferredOutTitle: 'Membre transféré',
    transferredOutBody: '{{name}} a quitté {{fromTown}} pour {{toTown}}',
    contactChangedByPcTitle: "Coordonnées d'un coordinateur modifiées",
    contactChangedByPcBody:
      "{{actor}} a modifié le téléphone ou l'e-mail du coordinateur {{name}}",
    updated: {
      fullNameBody: 'Le nom complet de {{name}} a été modifié par {{actor}}',
      phoneNumberBody:
        'Le numéro de téléphone de {{name}} a été modifié par {{actor}}',
      emailBody: "L'adresse e-mail de {{name}} a été modifiée par {{actor}}",
      dateOfBirthBody:
        'La date de naissance de {{name}} a été modifiée par {{actor}}',
      roleBody: 'Le rôle de {{name}} a été modifié par {{actor}}',
      homeTownIdBody:
        'La ville de rattachement de {{name}} a été modifiée par {{actor}}',
      hasAppAccessBody:
        "L'accès à l'application de {{name}} a été modifié par {{actor}}",
      avatarUrlBody: "L'avatar de {{name}} a été modifié par {{actor}}",
      genderBody: 'Le genre de {{name}} a été modifié par {{actor}}',
      integrationDateBody:
        "La date d'intégration de {{name}} a été modifiée par {{actor}}",
      preferredLanguageBody:
        'La langue préférée de {{name}} a été modifiée par {{actor}}',
      isActivePCBody:
        'Le statut de coordinateur de {{name}} a été modifié par {{actor}}',
    },
  },
  access: {
    grantedTitle: "Accès à l'application activé",
    grantedBody: 'Votre accès au portail LRC JRS est désormais actif',
    revokedTitle: "Accès à l'application révoqué",
    revokedBody: 'Votre accès a été révoqué par la coordination',
    revokedBroadcastTitle: 'Accès au compte révoqué',
    revokedBroadcastBody: "L'accès au compte de {{name}} a été suspendu.",
    roleChangedTitle: 'Rôle modifié',
    roleChangedBody: 'Votre rôle a été mis à jour : {{newRole}}',
    townScopeUpdatedTitle: "Accès étendu à d'autres centres",
    townScopeUpdatedBody:
      "Votre accès a été étendu avec les permissions de consultation pour d'autres centres",
    pcAppointedTitle: 'Nomination de personne contact',
    pcAppointedBody:
      '{{actor}} vous a nommé(e) personne contact pour {{town}}.',
    pcSteppedDownTitle: 'Fin du rôle de personne contact',
    pcSteppedDownBody:
      "Vous n'êtes plus personne contact pour {{town}} (modifié par {{actor}}).",
    newPcAnnouncedTitle: 'Nouvelle personne contact',
    newPcAnnouncedBody:
      'Veuillez accueillir {{name}} en tant que nouvelle personne contact pour {{town}}.',
  },
  auth: {
    temporaryPasswordTitle: 'Mot de passe temporaire généré',
    temporaryPasswordBody:
      'Votre mot de passe temporaire a été généré. Consultez votre e-mail ou WhatsApp pour vos identifiants.',
    passwordChangedTitle: 'Alerte de sécurité : Mot de passe modifié',
    passwordChangedBody:
      'Le mot de passe de votre compte a été récemment mis à jour',
    accountActivatedTitle: 'Compte activé',
    accountActivatedBody: "{{name}} a activé son compte et s'est connecté.",
    passwordResetTitle: 'Réinitialisation de mot de passe demandée',
    passwordResetBody:
      'Un code de réinitialisation de mot de passe a été demandé pour votre compte. Consultez votre e-mail ou WhatsApp.',
  },
  intake: {
    submittedTitle: 'Nouvelle fiche de renseignement',
    submittedBody: '{{name}} a renseigné sa fiche de coordonnées',
    approvedSelfTitle: 'Fiche validée',
    approvedSelfBody:
      'Votre fiche de membre a été validée et enregistrée par {{actor}}',
    approvedTitle: 'Fiche membre approuvée',
    approvedBody: 'La fiche de {{name}} a été approuvée par {{actor}}',
    rejectedTitle: 'Fiche membre refusée',
    rejectedBody: 'La fiche de {{name}} a été refusée par {{actor}}',
    rejectedApplicantTitle: 'Mise à jour de votre fiche',
    rejectedApplicantBody:
      "Votre demande d'adhésion a été examinée. Veuillez contacter votre coordinateur local pour plus d'informations.",
  },
  report: {
    uploadedTitle: 'Rapport téléversé',
    uploadedBody: 'Un rapport pour {{title}} a été téléversé par {{actor}}',
    deletedTitle: 'Rapport supprimé',
    deletedBody: 'Un rapport pour {{title}} a été supprimé par {{actor}}',
  },
  birthday: {
    todayTitle: "🎉 Anniversaire aujourd'hui : {{name}} ({{age}} ans) !",
    todayBody:
      "C'est l'anniversaire de {{name}} aujourd'hui ({{age}} ans, {{town}}). Pensez à lui envoyer un message de vœux !",
    upcoming7dTitle: '🎂 Anniversaire dans 7 jours : {{name}} ({{age}} ans)',
    upcoming7dBody:
      '{{name}} ({{town}}) fêtera ses {{age}} ans le {{date}}. Pensez à lui préparer ses vœux.',
  },
  registrationLinkDeactivatedTitle: "Lien d'inscription désactivé",
  registrationLinkDeactivatedBody:
    "Le lien d'inscription pour {{town}} a été désactivé par {{by}}",
};

export const notificationMessages = { fr, en };
