import { AVATAR_UPLOAD, type IRegistrationLinkPublicInfo } from '@jrs/shared';
import {
  ArrowRight,
  Check,
  ClipboardText,
  Info,
  LockSimple,
  Plus,
  User,
} from '@phosphor-icons/react';
import { type ChangeEvent, type ReactNode, useEffect, useState } from 'react';
import { useLanguage } from '../i18n';
import {
  type Draft,
  type FieldErrors,
  localDate,
  localPhone,
  type Step,
} from '../lib/intake';

export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? 'notice-error' : ''}`}
      role={error ? 'alert' : undefined}
    >
      <Info size={22} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function PrimaryButton({
  children,
  busy = false,
  disabled = false,
  onClick,
  type = 'button',
}: {
  children: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      className="primary-button"
      type={type}
      disabled={disabled || busy}
      aria-busy={busy}
      onClick={onClick}
    >
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
      {!busy && <ArrowRight size={22} aria-hidden="true" />}
    </button>
  );
}

function Field({
  id,
  label,
  optional,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={id}>
          {label}
          {!optional && (
            <span className="required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
        {optional && <span>{t('optional')}</span>}
      </div>
      {children}
      {help && (
        <p className="help" id={`${id}-help`}>
          {help}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function IntakeForm({
  step,
  draft,
  update,
  errors,
  info,
  photo,
  setPhoto,
  submitting,
  submitError,
  onContinue,
  onEdit,
}: {
  step: Exclude<Step, 'welcome'>;
  draft: Draft;
  update: (name: keyof Draft, value: string) => void;
  errors: FieldErrors;
  info: IRegistrationLinkPublicInfo;
  photo: File | null;
  setPhoto: (file: File | null) => void;
  submitting: boolean;
  submitError: string;
  onContinue: () => void;
  onEdit: (step: Step) => void;
}) {
  const { t, language } = useLanguage();
  const [photoError, setPhotoError] = useState(false);
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const aria = (key: keyof Draft, help = false) => ({
    'aria-invalid': errors[key] ? (true as const) : undefined,
    'aria-describedby':
      [help ? `${key}-help` : '', errors[key] ? `${key}-error` : '']
        .filter(Boolean)
        .join(' ') || undefined,
  });
  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (
      !['image/jpeg', 'image/png'].includes(file.type) ||
      file.size > AVATAR_UPLOAD.MAX_FILE_MB * 1024 * 1024
    ) {
      setPhotoError(true);
      return;
    }
    setPhotoError(false);
    setPhoto(file);
  };
  const towns = info.availableTowns?.length ? info.availableTowns : [info.town];
  const allTowns = towns.some((town) => town.id === info.town.id)
    ? towns
    : [info.town, ...towns];
  const townName =
    allTowns.find((town) => town.id === draft.homeTownId)?.name ||
    info.town.name;
  const formatDate = (value: string, monthOnly = false) => {
    const date = new Date(`${value}${monthOnly ? '-01' : ''}T12:00:00`);
    return Number.isNaN(date.getTime())
      ? t('notProvided')
      : new Intl.DateTimeFormat(language === 'fr' ? 'fr-CM' : 'en-GB', {
          ...(monthOnly ? {} : { day: 'numeric' as const }),
          month: 'long',
          year: 'numeric',
        }).format(date);
  };
  const summary = (title: string, target: Step, children: ReactNode) => (
    <section className="summary-card">
      <div className="summary-header">
        <h2>{title}</h2>
        <button
          type="button"
          className="text-button"
          onClick={() => onEdit(target)}
          aria-label={`${t('edit')}: ${title}`}
        >
          {t('edit')}
        </button>
      </div>
      {children}
    </section>
  );

  return (
    <form
      className={`intake-form ${step}`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onContinue();
      }}
    >
      <fieldset disabled={submitting}>
        {step === 'personal' && (
          <>
            <Field id="fullName" label={t('fullName')} error={errors.fullName}>
              <input
                id="fullName"
                name="fullName"
                autoComplete="name"
                required
                value={draft.fullName}
                placeholder={t('namePlaceholder')}
                onChange={(event) => update('fullName', event.target.value)}
                {...aria('fullName')}
              />
            </Field>
            <Field
              id="dateOfBirth"
              label={t('dob')}
              help={t('ageHelp')}
              error={errors.dateOfBirth}
            >
              <input
                id="dateOfBirth"
                name="dateOfBirth"
                type="date"
                autoComplete="bday"
                max={localDate()}
                required
                value={draft.dateOfBirth}
                onChange={(event) => update('dateOfBirth', event.target.value)}
                {...aria('dateOfBirth', true)}
              />
            </Field>
            <fieldset className="gender-field">
              <legend>
                {t('gender')} <span>{t('optional')}</span>
              </legend>
              <div className="gender-options">
                {(['MALE', 'FEMALE', ''] as const).map((value) => (
                  <label
                    className={`gender-option ${draft.gender === value ? 'selected' : ''}`}
                    key={value || 'skip'}
                  >
                    <input
                      type="radio"
                      name="gender"
                      value={value}
                      checked={draft.gender === value}
                      onChange={() => update('gender', value)}
                    />
                    <span>
                      {value === 'MALE'
                        ? t('male')
                        : value === 'FEMALE'
                          ? t('female')
                          : t('skip')}
                    </span>
                    {draft.gender === value && (
                      <Check size={16} aria-hidden="true" />
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {step === 'contact' && (
          <>
            <Field
              id="phoneNumber"
              label={t('phone')}
              help={t('phoneHelp')}
              error={errors.phoneNumber}
            >
              <div
                className={`phone-input ${errors.phoneNumber ? 'invalid' : ''}`}
              >
                <span aria-hidden="true">+237</span>
                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  required
                  aria-label={`${t('phone')} (+237)`}
                  value={draft.phoneNumber}
                  placeholder="671 234 567"
                  onChange={(event) =>
                    update('phoneNumber', localPhone(event.target.value))
                  }
                  {...aria('phoneNumber', true)}
                />
              </div>
            </Field>
            <Field id="email" label={t('email')} optional error={errors.email}>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={draft.email}
                placeholder={t('emailPlaceholder')}
                onChange={(event) => update('email', event.target.value)}
                {...aria('email')}
              />
            </Field>
            <Notice>{t('phoneInfo')}</Notice>
          </>
        )}
        {step === 'community' && (
          <>
            <Field id="homeTownId" label={t('town')} help={t('townHelp')}>
              <select
                id="homeTownId"
                name="homeTownId"
                value={draft.homeTownId}
                onChange={(event) => update('homeTownId', event.target.value)}
                aria-describedby="homeTownId-help"
              >
                {allTowns.map((town) => (
                  <option key={town.id} value={town.id}>
                    {town.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="integrationDate"
              label={t('joined')}
              optional
              error={errors.integrationDate}
            >
              <input
                id="integrationDate"
                name="integrationDate"
                type="month"
                max={localDate().slice(0, 7)}
                value={draft.integrationDate}
                onChange={(event) =>
                  update('integrationDate', event.target.value)
                }
                {...aria('integrationDate')}
              />
            </Field>
            <div className="field">
              <div className="field-label">
                <label htmlFor="avatar">{t('photo')}</label>
                <span>{t('optional')}</span>
              </div>
              <div className="upload-row">
                <div className="avatar-preview">
                  {preview ? (
                    <img src={preview} alt={t('photoAlt')} />
                  ) : (
                    <User size={28} aria-hidden="true" />
                  )}
                </div>
                <label className="upload-label" htmlFor="avatar">
                  <strong>{photo ? photo.name : t('addPhoto')}</strong>
                  <span>{t('photoHelp')}</span>
                  <Plus size={22} aria-hidden="true" />
                </label>
                <input
                  className="visually-hidden"
                  id="avatar"
                  name="avatar"
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handlePhoto}
                  aria-invalid={photoError || undefined}
                  aria-describedby={photoError ? 'photo-error' : undefined}
                />
              </div>
              {photo && (
                <button
                  className="text-button remove-photo"
                  type="button"
                  onClick={() => {
                    setPhoto(null);
                    setPhotoError(false);
                  }}
                >
                  {t('remove')}
                </button>
              )}
              {photoError && (
                <p className="field-error" id="photo-error" role="alert">
                  {t('photoError')}
                </p>
              )}
            </div>
            <Field id="intakeNote" label={t('note')} optional>
              <textarea
                id="intakeNote"
                name="intakeNote"
                value={draft.intakeNote}
                placeholder={t('notePlaceholder')}
                rows={3}
                onChange={(event) => update('intakeNote', event.target.value)}
              />
            </Field>
          </>
        )}
        {step === 'review' && (
          <div className="summary-list">
            {summary(
              t('personal'),
              'personal',
              <>
                <strong>{draft.fullName.trim()}</strong>
                <p>
                  {formatDate(draft.dateOfBirth)} ·{' '}
                  {draft.gender === 'MALE'
                    ? t('male')
                    : draft.gender === 'FEMALE'
                      ? t('female')
                      : t('notProvided')}
                </p>
              </>,
            )}
            {summary(
              t('contact'),
              'contact',
              <>
                <strong>
                  +237{' '}
                  {localPhone(draft.phoneNumber).replace(
                    /(\d{3})(\d{3})(\d{3})/,
                    '$1 $2 $3',
                  )}
                </strong>
                <p>{draft.email.trim() || t('notProvided')}</p>
              </>,
            )}
            {summary(
              t('yourCommunity'),
              'community',
              <>
                <strong>{townName}</strong>
                {draft.integrationDate && (
                  <p>
                    {t('joinedOn')} {formatDate(draft.integrationDate, true)}
                  </p>
                )}
                {draft.intakeNote.trim() && (
                  <p className="review-note">{draft.intakeNote.trim()}</p>
                )}
                {photo && (
                  <div className="review-photo">
                    <img src={preview} alt={t('photoAlt')} />
                    <span>{t('photoAttached')}</span>
                  </div>
                )}
              </>,
            )}
            <div className="notice">
              <ClipboardText size={26} aria-hidden="true" />
              <div>{t('reviewInfo')}</div>
            </div>
          </div>
        )}
      </fieldset>
      <div className="form-actions">
        {submitError && <Notice error>{submitError}</Notice>}
        {step === 'personal' && (
          <p className="privacy">
            <LockSimple size={18} aria-hidden="true" />
            {t('privacy')}
          </p>
        )}
        <PrimaryButton type="submit" busy={submitting}>
          {submitting
            ? t('submitting')
            : step === 'review'
              ? t('submit')
              : step === 'community'
                ? t('reviewDetails')
                : t('continue')}
        </PrimaryButton>
        <p className="action-hint" aria-live="polite">
          {submitting
            ? t('sendingHelp')
            : step === 'personal'
              ? t('nextContact')
              : step === 'contact'
                ? t('nextCommunity')
                : step === 'community'
                  ? t('checkBefore')
                  : t('secure')}
        </p>
      </div>
    </form>
  );
}
