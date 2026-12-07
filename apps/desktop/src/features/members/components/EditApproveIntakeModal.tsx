import { useTranslation } from '@jrs/client-core';
import type { ITown, IUser } from '@jrs/shared';
import {
  Check,
  EnvelopeSimple,
  GenderFemale,
  GenderMale,
  Key,
  User,
  Warning,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  CustomSelect,
  DatePicker,
  type SelectOption,
  UserAvatar,
} from '../../../components';
import {
  extractCameroonLocalDigits,
  formatCameroonPhoneInput,
} from '../../../shared/formatting';
import { calculateAge } from '../utils/member-ui.utils';

export interface EditApproveIntakeModalProps {
  isOpen: boolean;
  candidate: IUser | null;
  availableTowns: ITown[];
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (data: {
    fullName: string;
    townId: string;
    phoneNumber: string;
    email?: string;
    gender: 'MALE' | 'FEMALE';
    dateOfBirth: string;
    grantAppAccess: boolean;
    reviewNotes?: string;
  }) => Promise<void> | void;
}

export const EditApproveIntakeModal: React.FC<EditApproveIntakeModalProps> = ({
  isOpen,
  candidate,
  availableTowns,
  isSubmitting = false,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();

  const [fullName, setFullName] = useState('');
  const [townId, setTownId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [grantAppAccess, setGrantAppAccess] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Sync form state whenever candidate changes
  useEffect(() => {
    if (candidate) {
      setFullName(candidate.fullName || '');
      setPhoneNumber(formatCameroonPhoneInput(candidate.phoneNumber || ''));
      setEmail(candidate.email || '');
      setGender(candidate.gender || 'MALE');
      setDateOfBirth(
        candidate.dateOfBirth
          ? new Date(candidate.dateOfBirth).toISOString().split('T')[0]
          : '',
      );

      const candidateTownId =
        typeof candidate.homeTownId === 'object' &&
        candidate.homeTownId !== null
          ? (candidate.homeTownId as any)._id?.toString() ||
            (candidate.homeTownId as any).id
          : candidate.homeTownId?.toString() || '';

      setTownId(candidateTownId || (availableTowns[0]?.id ?? ''));
      setGrantAppAccess(false);
      setReviewNotes('');
      setFormError(null);
    }
  }, [candidate, availableTowns]);

  const townOptions: SelectOption[] = useMemo(() => {
    return availableTowns.map((town) => ({
      value: town.id,
      label: `${town.name} (${town.code})`,
    }));
  }, [availableTowns]);

  if (!isOpen || !candidate) return null;

  const calculatedAge = dateOfBirth ? calculateAge(dateOfBirth) : null;
  const todayStr = new Date().toISOString().split('T')[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError(
        t('members:intake.errors.fullNameRequired', 'Full Name is required'),
      );
      return;
    }
    const localPhoneDigits = extractCameroonLocalDigits(phoneNumber);
    if (!localPhoneDigits) {
      setFormError(
        t('members:intake.errors.phoneRequired', 'Phone Number is required'),
      );
      return;
    }
    if (!townId) {
      setFormError(
        t(
          'members:intake.errors.townRequired',
          'Please select a community town',
        ),
      );
      return;
    }

    try {
      await onConfirm({
        fullName: fullName.trim(),
        townId,
        phoneNumber: `+237${localPhoneDigits}`,
        email: email.trim() || undefined,
        gender,
        dateOfBirth: dateOfBirth || candidate.dateOfBirth || '',
        grantAppAccess,
        reviewNotes: reviewNotes.trim() || undefined,
      });
    } catch (err: any) {
      setFormError(
        err?.message ||
          t('members:intake.approveError', 'Failed to validate member entry.'),
      );
    }
  };

  const selectedTown = availableTowns.find((town) => town.id === townId);

  return (
    <div
      className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[680px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden max-h-[92vh] animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-approve-intake-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - App Theme */}
        <div className="p-6 pb-4 flex items-start justify-between border-b border-surface-container shrink-0">
          <div className="flex items-center gap-3.5">
            <UserAvatar
              name={fullName || candidate.fullName}
              avatarUrl={candidate.avatarUrl}
              size="lg"
              className="ring-2 ring-peach-container shadow-xs shrink-0"
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface-container-low text-primary-container border border-peach-container">
                  {t(
                    'members:intake.reviewModalBadge',
                    'Intake Review & Enrollment',
                  )}
                </span>
                {candidate.createdAt && (
                  <span className="text-[11px] text-outline">
                    {t('members:intake.submitted', 'Submitted:')}{' '}
                    {new Date(candidate.createdAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <h2
                id="edit-approve-intake-title"
                className="text-lg font-bold text-on-surface mt-0.5"
              >
                {t('members:intake.editProfileTitle', {
                  name: candidate.fullName,
                  defaultValue: `Review & Edit: ${candidate.fullName}`,
                })}
              </h2>
              <p className="text-xs text-outline">
                {t(
                  'members:intake.editProfileSubtitle',
                  'Adjust profile details, reassign town if needed, and confirm admittance into the directory.',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer shrink-0"
            aria-label={t('common:close', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto flex-1 p-6 space-y-5"
        >
          {formError && (
            <div className="p-3.5 rounded-lg bg-error-container border border-peach-border text-error text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
              <Warning size={18} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Candidate Identity */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span className="text-xs font-bold text-outline uppercase tracking-wider">
                {t('members:intake.sectionIdentity', 'Identity & Demographics')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Full Name */}
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label
                  htmlFor="intake-full-name"
                  className="text-xs font-bold text-on-surface"
                >
                  {t('members:intake.editFullName', 'Full Name')}{' '}
                  <span className="text-primary-container">*</span>
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-outline"
                  />
                  <input
                    id="intake-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t(
                      'members:intake.fullNamePlaceholder',
                      'Member full name',
                    )}
                    required
                    className="w-full h-10 pl-9 pr-3.5 rounded-md border border-[#ded5d0] bg-white text-xs font-medium text-on-surface placeholder:text-outline outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all"
                  />
                </div>
              </div>

              {/* Gender */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-on-surface">
                  {t('members:intake.editGender', 'Gender')}{' '}
                  <span className="text-primary-container">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2 h-10">
                  <button
                    type="button"
                    onClick={() => setGender('MALE')}
                    className={`flex items-center justify-center gap-2 rounded-md border text-xs font-bold transition-all cursor-pointer ${
                      gender === 'MALE'
                        ? 'bg-on-primary-container border-primary-container text-primary-container shadow-xs'
                        : 'bg-surface-container-low border-surface-container-highest text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <GenderMale size={16} weight="bold" />
                    <span>{t('members:intake.filterMale', 'Male')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('FEMALE')}
                    className={`flex items-center justify-center gap-2 rounded-md border text-xs font-bold transition-all cursor-pointer ${
                      gender === 'FEMALE'
                        ? 'bg-on-primary-container border-primary-container text-primary-container shadow-xs'
                        : 'bg-surface-container-low border-surface-container-highest text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <GenderFemale size={16} weight="bold" />
                    <span>{t('members:intake.filterFemale', 'Female')}</span>
                  </button>
                </div>
              </div>

              {/* Date of Birth with Custom DatePicker & Age Pill */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="intake-dob"
                    className="text-xs font-bold text-on-surface"
                  >
                    {t('members:intake.editDob', 'Date of Birth')}{' '}
                    <span className="text-primary-container">*</span>
                  </label>
                  {calculatedAge !== null && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-container-low text-primary-container border border-peach-container">
                      {calculatedAge} {t('members:intake.yearsOld', 'yrs old')}
                    </span>
                  )}
                </div>
                <DatePicker
                  id="intake-dob"
                  value={dateOfBirth}
                  onChange={(val) => setDateOfBirth(val)}
                  maxDate={todayStr}
                  placeholder={t(
                    'members:modal.selectBirthDate',
                    'Select birth date',
                  )}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Hub Assignment & Contact */}
          <div className="flex flex-col gap-3 pt-3 border-t border-surface-container">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span className="text-xs font-bold text-outline uppercase tracking-wider">
                {t(
                  'members:intake.sectionAssignment',
                  'Town Assignment & Contact',
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Community Town Custom Select */}
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label
                  htmlFor="intake-town-id"
                  className="text-xs font-bold text-on-surface"
                >
                  {t('members:intake.editTown', 'Town')}{' '}
                  <span className="text-primary-container">*</span>
                </label>
                <CustomSelect
                  id="intake-town-id"
                  value={townId}
                  onChange={(val) => setTownId(val)}
                  options={townOptions}
                  variant="form"
                  placeholder={t(
                    'members:intake.selectTownPlaceholder',
                    'Select Town...',
                  )}
                />
              </div>

              {/* Phone Number with 6xx xx xx xx Formatter & Country Prefix */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="intake-phone"
                  className="text-xs font-bold text-on-surface"
                >
                  {t('members:intake.editPhone', 'WhatsApp Phone Number')}{' '}
                  <span className="text-primary-container">*</span>
                </label>
                <div className="flex items-center h-10 w-full bg-white rounded-md border border-[#ded5d0] focus-within:border-primary-container focus-within:ring-1 focus-within:ring-primary-container transition-all overflow-hidden">
                  <div className="px-3 border-r border-surface-container-highest bg-surface-container-low h-full flex items-center gap-1.5 shrink-0 select-none">
                    <span className="text-xs font-bold text-on-surface-variant">
                      🇨🇲 +237
                    </span>
                  </div>
                  <input
                    id="intake-phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) =>
                      setPhoneNumber(formatCameroonPhoneInput(e.target.value))
                    }
                    placeholder="6xx xx xx xx"
                    required
                    className="flex-1 h-full px-3 text-xs font-mono font-medium text-on-surface outline-none bg-transparent placeholder:text-outline"
                  />
                </div>
              </div>

              {/* Email Address */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="intake-email"
                  className="text-xs font-bold text-on-surface"
                >
                  {t('members:intake.editEmail', 'Email Address')}{' '}
                  <span className="text-outline font-normal text-[11px]">
                    (Optional)
                  </span>
                </label>
                <div className="relative">
                  <EnvelopeSimple
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-outline"
                  />
                  <input
                    id="intake-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-10 pl-9 pr-3.5 rounded-md border border-[#ded5d0] bg-white text-xs font-medium text-on-surface placeholder:text-outline outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Applicant Note Callout (if submitted by candidate) */}
          {candidate.intakeNote && (
            <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs text-on-surface-variant flex items-start gap-2.5">
              <span className="font-bold text-primary-container shrink-0">
                {t('members:intake.applicantNote', 'Applicant Note:')}
              </span>
              <p className="italic text-on-surface">"{candidate.intakeNote}"</p>
            </div>
          )}

          {/* Section 3: Access & Verification */}
          <div className="flex flex-col gap-3 pt-3 border-t border-surface-container">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span className="text-xs font-bold text-outline uppercase tracking-wider">
                {t('members:intake.sectionAccess', 'Security, Access & Notes')}
              </span>
            </div>

            {/* Grant App Access Interactive Toggle Card */}
            <div
              onClick={() => setGrantAppAccess(!grantAppAccess)}
              className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-start justify-between gap-3 select-none ${
                grantAppAccess
                  ? 'bg-on-primary-container border-primary-container/50 ring-1 ring-primary-container/30'
                  : 'bg-surface-container-low border-surface-container-highest hover:border-primary-container/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    grantAppAccess
                      ? 'bg-primary-container text-white'
                      : 'bg-surface-container-highest text-outline'
                  }`}
                >
                  <Key size={18} weight="bold" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-on-surface">
                      {t('members:intake.grantAccessTitle', 'Grant App Access')}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        grantAppAccess
                          ? 'bg-primary-container text-white'
                          : 'bg-surface-container-highest text-outline'
                      }`}
                    >
                      {grantAppAccess
                        ? t('common:enabled', 'ENABLED')
                        : t('common:disabled', 'OFF')}
                    </span>
                  </div>
                  <p className="text-[11px] text-outline mt-0.5 leading-relaxed">
                    {t(
                      'members:intake.grantAccessDesc',
                      'By default, prospective members are enrolled into the directory only without web credentials. Check to issue login privileges.',
                    )}
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <div
                className={`w-11 h-6 rounded-full transition-colors flex items-center p-0.5 shrink-0 ${
                  grantAppAccess ? 'bg-primary-container' : 'bg-[#ded5d0]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                    grantAppAccess ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </div>

            {/* Review Notes */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="intake-review-notes"
                className="text-xs font-bold text-on-surface"
              >
                {t(
                  'members:intake.reviewNotesLabel',
                  'Verification / Audit Note',
                )}{' '}
                <span className="text-outline font-normal text-[11px]">
                  (Optional)
                </span>
              </label>
              <input
                id="intake-review-notes"
                type="text"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={t(
                  'members:intake.notesPlaceholder',
                  'e.g. Identity verified via WhatsApp call with member',
                )}
                className="w-full h-10 px-3.5 rounded-md border border-[#ded5d0] bg-white text-xs text-on-surface placeholder:text-outline outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-all"
              />
            </div>
          </div>

          {/* Footer Controls */}
          <div className="pt-4 border-t border-surface-container flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-outline">
              {selectedTown
                ? `${t('members:intake.enrollingInto', 'Assigning member to')}: `
                : ''}
              <strong className="text-primary-container">
                {selectedTown?.name || 'Selected Town'}
              </strong>
            </span>

            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
              >
                {t('common:cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={
                  isSubmitting || !fullName.trim() || !phoneNumber.trim()
                }
                className="px-5 py-2.5 rounded-lg bg-primary-container hover:bg-primary text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>
                      {t(
                        'members:intake.approving',
                        'Approving & Enrolling...',
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <Check size={16} weight="bold" />
                    <span>
                      {t(
                        'members:intake.confirmApprove',
                        'Confirm & Enroll Member',
                      )}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
