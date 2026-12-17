import { AVATAR_UPLOAD } from '@jrs/shared';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';

const AVATAR_MB = AVATAR_UPLOAD.MAX_FILE_MB;

const en = {
  intake: 'JRS Connect',
  language: 'Choose language',
  back: 'Back',
  continue: 'Continue',
  optional: 'Optional',
  skip: 'Skip',
  edit: 'Edit',
  remove: 'Remove',
  required: 'Required',
  invitationLabel: 'Registration and activity reservations',
  invitationTitle: 'Connect with your community.',
  invitationBody:
    'Open the link shared by your community leader to register as a member or reserve your place at an activity.',
  code: 'Invitation code',
  codePlaceholder: 'Paste your code or invitation link',
  codeHelp: 'You can also open the invitation link you received.',
  codeError: 'Enter a valid invitation code or a link ending in /r/your-code.',
  privacy: 'Your details are shared with your community leaders.',
  communityName: 'LRC Youth Community',
  verified: 'Invitation verified',
  welcomeTitle: 'Welcome to your community.',
  welcomeBody: 'A few details today. A stronger community together.',
  yourCommunity: 'Your community',
  defaultMessage: 'We are glad you are here. Tell us a little about yourself.',
  yourDetails: 'Your details',
  leaderReview: 'Leader review',
  start: 'Get started',
  duration: 'About 3 minutes · For members aged 18–30',
  step: 'Step',
  of: 'of',
  personal: 'Personal details',
  contact: 'Contact details',
  review: 'Review',
  personalTitle: 'Let’s start with you.',
  personalBody: 'Tell us the basics so your leaders can get to know you.',
  fullName: 'Full name',
  namePlaceholder: 'Your full name',
  dob: 'Date of birth',
  ageHelp: 'Members must be between 18 and 30 years old.',
  gender: 'Gender',
  male: 'Male',
  female: 'Female',
  nameError: 'Enter your full name.',
  dobError: 'Enter a valid date of birth.',
  ageError: 'Registration is for members aged 18–30. Check your date of birth.',
  contactTitle: 'Stay connected.',
  contactBody: 'How can your community leaders reach you?',
  phone: 'Phone number',
  phoneHelp: 'Use your Cameroon phone number.',
  phoneError: 'Enter a Cameroon number: 9 digits starting with 6 or 2.',
  email: 'Email address',
  emailPlaceholder: 'you@example.com',
  emailError: 'Enter a valid email address, or leave it blank.',
  phoneInfo: 'Your phone number helps us identify your registration.',
  communityTitle: 'Find your people.',
  communityBody: 'Choose your town and add a little more about you.',
  town: 'Community town',
  townHelp: 'Your invitation’s town is selected. You can change it.',
  joined: 'When did you join?',
  joinedError: 'Choose a valid month that is not in the future.',
  photo: 'Profile photo',
  addPhoto: 'Add a photo',
  photoHelp: `JPG or PNG · up to ${AVATAR_MB} MB`,
  photoError: `Choose a JPG or PNG image up to ${AVATAR_MB} MB.`,
  photoAlt: 'Your selected profile photo',
  note: 'A note for your leaders',
  notePlaceholder: 'Anything you would like your leaders to know?',
  reviewDetails: 'Review my details',
  checkBefore: 'You can check everything before sending.',
  reviewTitle: 'Looking good?',
  reviewBody: 'Take a moment to check your details.',
  notProvided: 'Not provided',
  joinedOn: 'Joined',
  photoAttached: 'Photo attached',
  reviewInfo:
    'Your leaders will review your information before confirming your membership.',
  submit: 'Submit my details',
  submitting: 'Sending your details…',
  secure: 'Sent to your community leaders.',
  nextContact: 'Next: Contact details',
  nextCommunity: 'Next: Your community',
  received: 'Details received',
  successTitle: 'You’re one step closer.',
  thanks: 'Thank you',
  successBody: 'Your details have been sent to your community leaders.',
  reference: 'Your reference',
  copy: 'Copy reference',
  copied: 'Reference copied',
  copyFailed: 'Could not copy. You can select and copy the reference above.',
  pending: 'Awaiting leader review',
  next: 'What happens next?',
  nextOne: 'Your leaders review your details.',
  nextTwo: 'They will get in touch about the next step.',
  keepReference: 'Keep your reference for any questions.',
  close: 'You can safely close this page.',
  unavailable: 'Invitation unavailable',
  unavailableTitle: 'This link is no longer available.',
  unavailableBody:
    'It may have expired or been closed by your community leader.',
  invalidBody:
    'We could not find this invitation. Check the link or ask your community leader for a new one.',
  expiredBody:
    'This invitation has expired. Ask your community leader for a new link.',
  quotaBody:
    'This invitation has reached its registration limit. Ask your community leader for a new link.',
  newInvite: 'Let’s get you a new invitation',
  askLeader: 'Ask the person who shared this link to send you a new one.',
  anotherCode: 'Enter another code',
  keepOpen: 'Already started? Keep this page open while you get a new link.',
  connection: 'Connection trouble',
  connectionTitle: 'Let’s try that again.',
  connectionBody:
    'We couldn’t load your invitation. Check your internet connection and try again.',
  retryInfo: 'You can try loading your invitation again when you’re connected.',
  retry: 'Try again',
  loading: 'Checking your invitation…',
  offline:
    'You’re offline. You can keep filling in your details and submit when you’re connected.',
  offlineSubmit:
    'Connect to the internet before submitting. Your details are still here.',
  submitUnknown:
    'We couldn’t confirm your submission. Your details are still here. Try again when connected; if it was received, we’ll let you know.',
  alreadyPending:
    'A registration with this phone number or email is already awaiting review. Please contact your community leader.',
  alreadyMember:
    'A member with this phone number or email already exists. Please contact your community leader.',
  submissionError:
    'We couldn’t submit your details. Check the information and try again.',
  sendingHelp: 'Please keep this page open while we send your details.',
  skipContent: 'Skip to content',
} as const;

type Key = keyof typeof en;
const fr: Record<Key, string> = {
  intake: 'JRS Connect',
  language: 'Choisir la langue',
  back: 'Retour',
  continue: 'Continuer',
  optional: 'Facultatif',
  skip: 'Passer',
  edit: 'Modifier',
  remove: 'Retirer',
  required: 'Obligatoire',
  invitationLabel: 'Votre communauté commence ici',
  invitationTitle: 'Une place pour vous.',
  invitationBody:
    'Saisissez le code d’invitation partagé par votre responsable de communauté.',
  code: 'Code d’invitation',
  codePlaceholder: 'Collez votre code ou lien d’invitation',
  codeHelp: 'Vous pouvez aussi ouvrir le lien d’invitation reçu.',
  codeError:
    'Saisissez un code valide ou un lien se terminant par /r/votre-code.',
  privacy:
    'Vos informations sont partagées avec vos responsables de communauté.',
  communityName: 'Communauté des jeunes LRC',
  verified: 'Invitation vérifiée',
  welcomeTitle: 'Bienvenue dans votre communauté.',
  welcomeBody:
    'Quelques informations aujourd’hui. Une communauté plus forte ensemble.',
  yourCommunity: 'Votre communauté',
  defaultMessage:
    'Nous sommes heureux de vous accueillir. Parlez-nous un peu de vous.',
  yourDetails: 'Vos informations',
  leaderReview: 'Validation',
  start: 'Commencer',
  duration: 'Environ 3 minutes · Pour les membres de 18 à 30 ans',
  step: 'Étape',
  of: 'sur',
  personal: 'Informations personnelles',
  contact: 'Coordonnées',
  review: 'Vérification',
  personalTitle: 'Commençons par vous.',
  personalBody:
    'Quelques informations pour que vos responsables apprennent à vous connaître.',
  fullName: 'Nom complet',
  namePlaceholder: 'Votre nom complet',
  dob: 'Date de naissance',
  ageHelp: 'Les membres doivent avoir entre 18 et 30 ans.',
  gender: 'Genre',
  male: 'Homme',
  female: 'Femme',
  nameError: 'Saisissez votre nom complet.',
  dobError: 'Saisissez une date de naissance valide.',
  ageError:
    'L’inscription est réservée aux membres de 18 à 30 ans. Vérifiez votre date de naissance.',
  contactTitle: 'Restons en contact.',
  contactBody: 'Comment vos responsables peuvent-ils vous joindre ?',
  phone: 'Numéro de téléphone',
  phoneHelp: 'Utilisez votre numéro camerounais.',
  phoneError:
    'Saisissez un numéro camerounais : 9 chiffres commençant par 6 ou 2.',
  email: 'Adresse e-mail',
  emailPlaceholder: 'vous@exemple.com',
  emailError: 'Saisissez une adresse e-mail valide ou laissez ce champ vide.',
  phoneInfo: 'Votre numéro nous aide à identifier votre inscription.',
  communityTitle: 'Trouvez votre communauté.',
  communityBody: 'Choisissez votre ville et parlez-nous un peu plus de vous.',
  town: 'Ville de la communauté',
  townHelp:
    'La ville de votre invitation est sélectionnée. Vous pouvez la modifier.',
  joined: 'Quand avez-vous rejoint la communauté ?',
  joinedError: 'Choisissez un mois valide qui n’est pas dans le futur.',
  photo: 'Photo de profil',
  addPhoto: 'Ajouter une photo',
  photoHelp: `JPG ou PNG · ${AVATAR_MB} Mo maximum`,
  photoError: `Choisissez une image JPG ou PNG de ${AVATAR_MB} Mo maximum.`,
  photoAlt: 'Votre photo de profil sélectionnée',
  note: 'Un message pour vos responsables',
  notePlaceholder: 'Que souhaitez-vous partager avec vos responsables ?',
  reviewDetails: 'Vérifier mes informations',
  checkBefore: 'Vous pouvez tout vérifier avant l’envoi.',
  reviewTitle: 'Tout est correct ?',
  reviewBody: 'Prenez un moment pour vérifier vos informations.',
  notProvided: 'Non renseigné',
  joinedOn: 'Arrivée :',
  photoAttached: 'Photo jointe',
  reviewInfo:
    'Vos responsables examineront vos informations avant de confirmer votre inscription.',
  submit: 'Envoyer mes informations',
  submitting: 'Envoi en cours…',
  secure: 'Envoyé à vos responsables de communauté.',
  nextContact: 'Ensuite : coordonnées',
  nextCommunity: 'Ensuite : votre communauté',
  received: 'Informations reçues',
  successTitle: 'Vous y êtes presque.',
  thanks: 'Merci',
  successBody:
    'Vos informations ont été envoyées à vos responsables de communauté.',
  reference: 'Votre référence',
  copy: 'Copier la référence',
  copied: 'Référence copiée',
  copyFailed:
    'Copie impossible. Vous pouvez sélectionner et copier la référence ci-dessus.',
  pending: 'En attente de validation',
  next: 'Et maintenant ?',
  nextOne: 'Vos responsables examinent vos informations.',
  nextTwo: 'Ils vous contacteront pour la suite.',
  keepReference: 'Conservez votre référence pour toute question.',
  close: 'Vous pouvez fermer cette page.',
  unavailable: 'Invitation indisponible',
  unavailableTitle: 'Ce lien n’est plus disponible.',
  unavailableBody:
    'Il a peut-être expiré ou été désactivé par votre responsable.',
  invalidBody:
    'Cette invitation est introuvable. Vérifiez le lien ou demandez une nouvelle invitation à votre responsable.',
  expiredBody:
    'Cette invitation a expiré. Demandez un nouveau lien à votre responsable.',
  quotaBody:
    'Cette invitation a atteint sa limite d’inscriptions. Demandez un nouveau lien à votre responsable.',
  newInvite: 'Obtenons une nouvelle invitation',
  askLeader:
    'Demandez un nouveau lien à la personne qui vous a partagé cette invitation.',
  anotherCode: 'Saisir un autre code',
  keepOpen:
    'Déjà commencé ? Gardez cette page ouverte en attendant un nouveau lien.',
  connection: 'Problème de connexion',
  connectionTitle: 'Essayons à nouveau.',
  connectionBody:
    'Impossible de charger votre invitation. Vérifiez votre connexion internet et réessayez.',
  retryInfo: 'Vous pourrez recharger votre invitation une fois connecté.',
  retry: 'Réessayer',
  loading: 'Vérification de votre invitation…',
  offline:
    'Vous êtes hors ligne. Continuez à remplir vos informations et envoyez-les une fois connecté.',
  offlineSubmit:
    'Connectez-vous à internet avant l’envoi. Vos informations sont toujours ici.',
  submitUnknown:
    'Impossible de confirmer l’envoi. Vos informations sont toujours ici. Réessayez une fois connecté ; si elles ont été reçues, nous vous le signalerons.',
  alreadyPending:
    'Une inscription avec ce téléphone ou cet e-mail est déjà en attente. Contactez votre responsable.',
  alreadyMember:
    'Un membre avec ce téléphone ou cet e-mail existe déjà. Contactez votre responsable.',
  submissionError:
    'Impossible d’envoyer vos informations. Vérifiez-les et réessayez.',
  sendingHelp: 'Gardez cette page ouverte pendant l’envoi.',
  skipContent: 'Aller au contenu',
};

export type Translate = (key: Key) => string;
const LanguageContext = createContext<{
  language: 'en' | 'fr';
  setLanguage: (value: 'en' | 'fr') => void;
  t: Translate;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<'en' | 'fr'>(() =>
    navigator.language.startsWith('fr') ? 'fr' : 'en',
  );
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `JRS · ${language === 'fr' ? fr.intake : en.intake}`;
  }, [language]);
  const t: Translate = (key) => (language === 'fr' ? fr : en)[key];
  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('LanguageProvider is required');
  return value;
}
