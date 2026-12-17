import type { IRegistrationLinkPublicInfo } from '@jrs/shared';
import {
  ArrowLeft,
  ArrowsClockwise,
  Check,
  CheckCircle,
  ClipboardText,
  Copy,
  LinkBreak,
  Link as LinkIcon,
  LockSimple,
  MapPin,
  UsersThree,
  WifiSlash,
} from '@phosphor-icons/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import communityIllustration from './assets/community.svg';
import { IntakeForm, Notice, PrimaryButton } from './components/IntakeForm';
import { ReservationFlow } from './components/ReservationFlow';
import { useLanguage } from './i18n';
import {
  type Draft,
  emptyDraft,
  extractToken,
  type FieldErrors,
  getInvitation,
  IntakeError,
  isUnavailable,
  type Receipt,
  routeToken,
  type Step,
  steps,
  submitIntake,
  validate,
} from './lib/intake';

type Status = 'loading' | 'ready' | 'unavailable' | 'connection';
function readStep(): Step {
  const hash = window.location.hash.slice(1);
  return steps.includes(hash as Step) ? (hash as Step) : 'welcome';
}

export function App() {
  const { t, language, setLanguage } = useLanguage();
  const [token, setToken] = useState(routeToken);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [status, setStatus] = useState<Status>('loading');
  const [reason, setReason] = useState('');
  const [info, setInfo] = useState<IRegistrationLinkPublicInfo | null>(null);
  const [reservationToken, setReservationToken] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [step, setStep] = useState<Step>('welcome');
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submitError, setSubmitError] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'copyFailed' | null>(
    null,
  );
  const [online, setOnline] = useState(navigator.onLine);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousView = useRef('');

  const go = (next: Step, replace = false) => {
    const url = `${window.location.pathname}${next === 'welcome' ? '' : `#${next}`}`;
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
    setStep(next);
    setErrors({});
    setSubmitError('');
  };
  useEffect(() => {
    // A refreshed page begins at welcome; personal data is deliberately kept in memory only.
    if (window.location.hash)
      window.history.replaceState(null, '', window.location.pathname);
    const historyChanged = () => {
      setToken(routeToken());
      setStep(readStep());
      setErrors({});
      setSubmitError('');
    };
    const connectivity = () => setOnline(navigator.onLine);
    window.addEventListener('popstate', historyChanged);
    window.addEventListener('hashchange', historyChanged);
    window.addEventListener('online', connectivity);
    window.addEventListener('offline', connectivity);
    return () => {
      window.removeEventListener('popstate', historyChanged);
      window.removeEventListener('hashchange', historyChanged);
      window.removeEventListener('online', connectivity);
      window.removeEventListener('offline', connectivity);
    };
  }, []);
  const changeLanguage = (next: 'en' | 'fr') => {
    setLanguage(next);
    setErrors({});
    setSubmitError('');
  };
  useEffect(() => {
    // Browser history and manually edited hashes must not bypass earlier fields.
    if (receipt) return;
    const currentIndex = steps.indexOf(step);
    for (const earlier of ['personal', 'contact', 'community'] as const) {
      if (steps.indexOf(earlier) >= currentIndex) break;
      if (Object.keys(validate(draft, earlier, t)).length) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}#${earlier}`,
        );
        setStep(earlier);
        break;
      }
    }
  }, [step, draft, t, receipt]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: The reload counter explicitly retries the same invitation.
  useEffect(() => {
    if (token === null) return;
    if (!token) {
      setReason('ERR_INTAKE_LINK_NOT_FOUND');
      setStatus('unavailable');
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    setInfo(null);
    setReservationToken(null);
    setReason('');
    getInvitation(
      token,
      AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result.town?.id || !result.expiresAt)
          throw new IntakeError(502, 'ERR_INVALID_RESPONSE');
        setInfo(result);
        if (
          result.isExpired ||
          !result.isActive ||
          new Date(result.expiresAt).getTime() <= Date.now()
        ) {
          setReason(
            !result.isActive
              ? 'ERR_INTAKE_LINK_INVALID'
              : new Date(result.expiresAt).getTime() <= Date.now()
                ? 'ERR_INTAKE_LINK_EXPIRED'
                : 'ERR_INTAKE_LINK_USAGE_EXCEEDED',
          );
          setStatus('unavailable');
          return;
        }
        setDraft((current) => ({
          ...current,
          homeTownId: result.availableTowns?.some(
            (town) => town.id === current.homeTownId,
          )
            ? current.homeTownId
            : result.town.id,
        }));
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const intakeError = error instanceof IntakeError ? error : null;
        if (
          intakeError &&
          (intakeError.status === 404 ||
            intakeError.code === 'ERR_INTAKE_LINK_NOT_FOUND')
        ) {
          const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(
            /\/+$/,
            '',
          );
          fetch(`${apiBase}/public/reservations/${encodeURIComponent(token)}`, {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(30000),
            ]),
            headers: { Accept: 'application/json' },
          })
            .then(async (response) => {
              const body = await response.json().catch(() => null);
              if (!response.ok)
                throw new IntakeError(
                  response.status,
                  body?.errorCode || 'ERR_RESERVATION_LINK_NOT_FOUND',
                );
              const reservation = body.data ?? body;
              if (!reservation?.activityId)
                throw new IntakeError(502, 'ERR_INVALID_RESPONSE');
              setReservationToken(token);
              setStatus('ready');
            })
            .catch((reservationError: unknown) => {
              if (controller.signal.aborted) return;
              const code =
                reservationError instanceof IntakeError
                  ? reservationError.code
                  : '';
              // Neither an invitation nor a reservation: the code is unknown.
              setReason(
                code === 'ERR_RESERVATION_LINK_NOT_FOUND'
                  ? 'ERR_INTAKE_LINK_NOT_FOUND'
                  : code,
              );
              setStatus(
                isUnavailable(reservationError) ? 'unavailable' : 'connection',
              );
            });
          return;
        }
        setReason(intakeError?.code || '');
        setStatus(isUnavailable(error) ? 'unavailable' : 'connection');
      });
    return () => controller.abort();
  }, [token, reload]);

  const view = `${token === null ? 'code' : reservationToken ? 'reservation' : receipt ? 'success' : status === 'ready' ? step : status}`;
  useEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [view]);

  const openCode = (event: FormEvent) => {
    event.preventDefault();
    const next = extractToken(code);
    if (!next) {
      setCodeError(true);
      return;
    }
    window.history.pushState(null, '', `/r/${encodeURIComponent(next)}`);
    setReceipt(null);
    setCopyStatus(null);
    setStep('welcome');
    setStatus('loading');
    setToken(next);
    setReload((value) => value + 1);
    setCodeError(false);
  };
  const anotherCode = () => {
    window.history.pushState(null, '', '/');
    setToken(null);
    setCode('');
    setCodeError(false);
    setReceipt(null);
    setSubmitError('');
  };
  const update = (key: keyof Draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSubmitError('');
  };
  const showErrors = (nextErrors: FieldErrors) => {
    setErrors(nextErrors);
    requestAnimationFrame(() =>
      document.getElementById(Object.keys(nextErrors)[0])?.focus(),
    );
  };
  const continueForm = async () => {
    if (submittingRef.current) return;
    const nextErrors = validate(draft, step, t);
    if (Object.keys(nextErrors).length) {
      showErrors(nextErrors);
      return;
    }
    if (step !== 'review') {
      go(steps[steps.indexOf(step) + 1]);
      return;
    }
    for (const check of ['personal', 'contact', 'community'] as const) {
      const found = validate(draft, check, t);
      if (Object.keys(found).length) {
        go(check);
        showErrors(found);
        return;
      }
    }
    if (!navigator.onLine) {
      setSubmitError(t('offlineSubmit'));
      return;
    }
    if (!token) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const result = await submitIntake(token, draft, photo);
      setReceipt(result);
      setDraft(emptyDraft);
      setPhoto(null);
      window.history.replaceState(null, '', window.location.pathname);
    } catch (error) {
      if (isUnavailable(error)) {
        setReason((error as IntakeError).code);
        setStatus('unavailable');
      } else if (
        error instanceof IntakeError &&
        error.code === 'ERR_INTAKE_ALREADY_REVIEWED'
      )
        setSubmitError(t('alreadyPending'));
      else if (
        error instanceof IntakeError &&
        error.code === 'ERR_MEMBER_ALREADY_EXISTS'
      )
        setSubmitError(t('alreadyMember'));
      else if (
        error instanceof IntakeError &&
        error.code === 'ERR_MEMBER_AGE_INELIGIBLE'
      ) {
        go('personal');
        showErrors({ dateOfBirth: t('ageError') });
      } else
        setSubmitError(
          t(
            error instanceof IntakeError && error.status < 500
              ? 'submissionError'
              : 'submitUnknown',
          ),
        );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };
  const copy = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.referenceCode);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('copyFailed');
    }
  };

  const activeStep = submitting ? 'review' : step;
  const formStep = activeStep !== 'welcome';
  const headingText =
    activeStep === 'personal'
      ? t('personalTitle')
      : activeStep === 'contact'
        ? t('contactTitle')
        : activeStep === 'community'
          ? t('communityTitle')
          : t('reviewTitle');
  const bodyText =
    activeStep === 'personal'
      ? t('personalBody')
      : activeStep === 'contact'
        ? t('contactBody')
        : activeStep === 'community'
          ? t('communityBody')
          : t('reviewBody');
  const stepLabel =
    activeStep === 'community'
      ? t('yourCommunity')
      : activeStep === 'personal'
        ? t('personal')
        : activeStep === 'contact'
          ? t('contact')
          : t('review');

  return (
    <div className="app-shell">
      <button
        type="button"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {t('skipContent')}
      </button>
      <header className="app-header">
        <a
          href="/"
          className="brand"
          onClick={(event) => {
            event.preventDefault();
            if (!submitting) anotherCode();
          }}
          aria-label="JRS"
        >
          <img src="/app-icon.png" alt="" width={38} height={38} />
          <strong>JRS</strong>
          <span>JRS Connect</span>
        </a>
        <fieldset className="language-switch" aria-label={t('language')}>
          <button
            type="button"
            lang="en"
            aria-pressed={language === 'en'}
            onClick={() => changeLanguage('en')}
          >
            EN
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            lang="fr"
            aria-pressed={language === 'fr'}
            onClick={() => changeLanguage('fr')}
          >
            FR
          </button>
        </fieldset>
      </header>
      <main id="main" tabIndex={-1} className={`main-content view-${view}`}>
        {!online && !receipt && <Notice>{t('offline')}</Notice>}
        {reservationToken ? (
          <ReservationFlow token={reservationToken} onClose={anotherCode} />
        ) : token === null ? (
          <>
            <div className="entry-intro">
              <div className="icon-tile">
                <LinkIcon size={30} aria-hidden="true" />
              </div>
              <p className="eyebrow">{t('invitationLabel')}</p>
              <h1 ref={heading} tabIndex={-1}>
                {t('invitationTitle')}
              </h1>
              <p className="intro-copy">{t('invitationBody')}</p>
            </div>
            <form className="code-card" onSubmit={openCode} noValidate>
              <label htmlFor="invitation-code">{t('code')}</label>
              <input
                id="invitation-code"
                name="invitation-code"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  setCodeError(false);
                }}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                placeholder={t('codePlaceholder')}
                aria-invalid={codeError || undefined}
                aria-describedby={codeError ? 'code-error' : 'code-help'}
              />
              <p className="help" id="code-help">
                {t('codeHelp')}
              </p>
              {codeError && (
                <p id="code-error" role="alert" className="field-error">
                  {t('codeError')}
                </p>
              )}
              <PrimaryButton type="submit">{t('continue')}</PrimaryButton>
            </form>
            <p className="privacy">
              <LockSimple size={18} aria-hidden="true" />
              {t('privacy')}
            </p>
            <p className="community-footer">
              <span />
              {t('communityName')}
            </p>
          </>
        ) : receipt ? (
          <div className="outcome success-outcome">
            <div className="outcome-icon success-icon">
              <Check size={54} aria-hidden="true" />
            </div>
            <p className="eyebrow green">{t('received')}</p>
            <h1 ref={heading} tabIndex={-1}>
              {t('successTitle')}
            </h1>
            <p className="intro-copy">
              {t('thanks')}, {receipt.fullName.split(' ')[0]}.{' '}
              {t('successBody')}
            </p>
            <div className="reference-card">
              <div>
                <p className="eyebrow">{t('reference')}</p>
                <strong>{receipt.referenceCode}</strong>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label={t('copy')}
                onClick={copy}
              >
                <Copy size={24} />
              </button>
            </div>
            <p className="copy-status" role="status">
              {copyStatus ? t(copyStatus) : ''}
            </p>
            <span className="status-badge">{t('pending')}</span>
            <section className="next-steps">
              <h2>{t('next')}</h2>
              <ol>
                <li>{t('nextOne')}</li>
                <li>{t('nextTwo')}</li>
              </ol>
            </section>
            <p className="outcome-footnote">{t('keepReference')}</p>
            <p className="close-page">{t('close')}</p>
          </div>
        ) : status === 'loading' ? (
          <div className="loading-outcome" role="status">
            <span className="spinner" />
            <h1 ref={heading} tabIndex={-1}>
              {t('loading')}
            </h1>
          </div>
        ) : status === 'unavailable' || status === 'connection' ? (
          <div className="outcome error-outcome">
            <div
              className={`outcome-icon ${status === 'connection' ? 'success-icon' : ''}`}
            >
              {status === 'connection' ? (
                <WifiSlash size={48} aria-hidden="true" />
              ) : (
                <LinkBreak size={48} aria-hidden="true" />
              )}
            </div>
            <p className="eyebrow">
              {status === 'connection' ? t('connection') : t('unavailable')}
            </p>
            <h1 ref={heading} tabIndex={-1}>
              {status === 'connection'
                ? t('connectionTitle')
                : t('unavailableTitle')}
            </h1>
            <p className="intro-copy">
              {status === 'connection'
                ? t('connectionBody')
                : reason === 'ERR_INTAKE_LINK_NOT_FOUND'
                  ? t('invalidBody')
                  : reason === 'ERR_INTAKE_LINK_EXPIRED'
                    ? t('expiredBody')
                    : reason === 'ERR_INTAKE_LINK_USAGE_EXCEEDED'
                      ? t('quotaBody')
                      : t('unavailableBody')}
            </p>
            {status === 'connection' ? (
              <Notice>{t('retryInfo')}</Notice>
            ) : (
              <div className="recovery-card">
                <h2>{t('newInvite')}</h2>
                <p>{t('askLeader')}</p>
              </div>
            )}
            <div className="outcome-actions">
              {status === 'connection' ? (
                <>
                  <PrimaryButton
                    onClick={() => setReload((value) => value + 1)}
                  >
                    <ArrowsClockwise size={20} aria-hidden="true" />
                    {t('retry')}
                  </PrimaryButton>
                  <button
                    type="button"
                    className="text-button"
                    onClick={anotherCode}
                  >
                    {t('anotherCode')}
                  </button>
                </>
              ) : (
                <>
                  <PrimaryButton onClick={anotherCode}>
                    {t('anotherCode')}
                  </PrimaryButton>
                  <p className="action-hint">{t('keepOpen')}</p>
                </>
              )}
            </div>
          </div>
        ) : (
          info &&
          (formStep ? (
            <>
              <button
                type="button"
                className="back-button"
                disabled={submitting}
                onClick={() =>
                  go(steps[Math.max(0, steps.indexOf(activeStep) - 1)])
                }
              >
                <ArrowLeft size={22} aria-hidden="true" />
                {t('back')}
              </button>
              <div className="progress-meta">
                <span>
                  {t('step')} {steps.indexOf(activeStep)} {t('of')} 4
                </span>
                <span>{stepLabel}</span>
              </div>
              <div
                className="progress-bars"
                role="progressbar"
                aria-label={stepLabel}
                aria-valuenow={steps.indexOf(activeStep)}
                aria-valuemin={0}
                aria-valuemax={4}
              >
                {[1, 2, 3, 4].map((index) => (
                  <span
                    key={index}
                    className={
                      index <= steps.indexOf(activeStep) ? 'complete' : ''
                    }
                  />
                ))}
              </div>
              <div className="form-intro">
                <h1 ref={heading} tabIndex={-1}>
                  {headingText}
                </h1>
                <p className="intro-copy">{bodyText}</p>
              </div>
              <IntakeForm
                step={activeStep}
                draft={draft}
                update={update}
                errors={errors}
                info={info}
                photo={photo}
                setPhoto={setPhoto}
                submitting={submitting}
                submitError={submitError}
                onContinue={continueForm}
                onEdit={go}
              />
            </>
          ) : (
            <>
              <span className="status-badge verified">
                <CheckCircle size={18} aria-hidden="true" />
                {t('verified')}
              </span>
              <div className="welcome-intro">
                <h1 ref={heading} tabIndex={-1}>
                  {t('welcomeTitle')}
                </h1>
                <p className="intro-copy">{t('welcomeBody')}</p>
              </div>
              <img
                className="welcome-illustration"
                src={communityIllustration}
                alt=""
                width={600}
                height={340}
              />
              <section className="welcome-card">
                <div>
                  <MapPin size={28} aria-hidden="true" />
                  <div>
                    <p className="eyebrow">{t('yourCommunity')}</p>
                    <h2>{info.town.name}</h2>
                  </div>
                </div>
                <p>{info.customMessage || t('defaultMessage')}</p>
              </section>
              <div className="journey">
                <div>
                  <UsersThree size={25} aria-hidden="true" />
                  <span>{t('yourDetails')}</span>
                </div>
                <div>
                  <MapPin size={25} aria-hidden="true" />
                  <span>{t('yourCommunity')}</span>
                </div>
                <div>
                  <ClipboardText size={25} aria-hidden="true" />
                  <span>{t('leaderReview')}</span>
                </div>
              </div>
              <div className="welcome-actions">
                <PrimaryButton onClick={() => go('personal')}>
                  {t('start')}
                </PrimaryButton>
                <p className="action-hint">{t('duration')}</p>
              </div>
            </>
          ))
        )}
      </main>
    </div>
  );
}
