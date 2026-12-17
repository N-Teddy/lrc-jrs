import { useEffect, useState } from 'react';

interface ReservationEntry {
  id: string;
  memberId?: string;
  fullName: string;
  avatarUrl?: string;
  townName?: string;
  reservedAt: string;
}
interface ReservationInfo {
  activityId: string;
  activityTitle: string;
  activityType: string;
  startDate: string;
  endDate: string;
  townName: string;
  isExpired: boolean;
  reservations: ReservationEntry[];
}
const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const translate = (french: boolean, en: string, fr: string) =>
  french ? fr : en;

/** The server error codes a reservation can answer with, and their texts. */
const RESERVE_ERRORS: Record<string, [en: string, fr: string]> = {
  ERR_RESERVATION_ALREADY_EXISTS: [
    'A reservation already exists under this name.',
    'Une réservation existe déjà à ce nom.',
  ],
  ERR_RESERVATION_LIMIT_REACHED: [
    'All the places for this activity are taken.',
    'Toutes les places de cette activité sont prises.',
  ],
  ERR_RESERVATION_ACTIVITY_ENDED: [
    'This activity has already ended.',
    'Cette activité est déjà terminée.',
  ],
  ERR_RESERVATION_LINK_EXPIRED: [
    'This reservation link has expired.',
    'Ce lien de réservation a expiré.',
  ],
  ERR_RESERVATION_LINK_NOT_FOUND: [
    'This reservation link does not exist.',
    'Ce lien de réservation n’existe pas.',
  ],
  ERR_RESERVATION_NOT_ALLOWED: [
    'Reservations are closed for this activity.',
    'Les réservations sont fermées pour cette activité.',
  ],
  ERR_RESERVATION_RATE_LIMITED: [
    'Too many attempts. Please wait a moment and try again.',
    'Trop de tentatives. Patientez un instant puis réessayez.',
  ],
  ERR_TOO_MANY_REQUESTS: [
    'Too many attempts. Please wait a moment and try again.',
    'Trop de tentatives. Patientez un instant puis réessayez.',
  ],
};

/** An answer from the server, as opposed to a request that never got one. */
class ReserveRefused extends Error {}

export function ReservationFlow({
  token,
  onClose,
}: {
  token: string;
  onClose: () => void;
}) {
  const [info, setInfo] = useState<ReservationInfo | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const french = navigator.language.toLowerCase().startsWith('fr');
  const t = (en: string, fr: string) => (french ? fr : en);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBase}/public/reservations/${encodeURIComponent(token)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body?.errorCode ?? 'unavailable');
        const value = body.data ?? body;
        if (!value?.activityId || value.isExpired)
          throw new Error('unavailable');
        setInfo(value);
      })
      .catch(() =>
        setError(
          translate(
            french,
            'This reservation link is unavailable or the activity has ended.',
            'Ce lien de réservation est indisponible ou l’activité est terminée.',
          ),
        ),
      )
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [token, french]);

  const reserve = async () => {
    const fullName = name.trim();
    if (!fullName) return;
    setError('');
    try {
      const response = await fetch(
        `${apiBase}/public/reservations/${encodeURIComponent(token)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ fullName }),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new ReserveRefused(body?.errorCode ?? '');
      setInfo((current) =>
        current
          ? {
              ...current,
              reservations:
                body.data?.reservations ??
                body.reservations ??
                current.reservations,
            }
          : current,
      );
      setSuccess(true);
    } catch (failure) {
      const known =
        failure instanceof ReserveRefused
          ? RESERVE_ERRORS[failure.message]
          : undefined;
      if (known) {
        setError(t(...known));
      } else if (failure instanceof ReserveRefused) {
        setError(
          t(
            'We could not save your reservation. Please try again.',
            'Impossible d’enregistrer votre réservation. Réessayez.',
          ),
        );
      } else {
        setError(
          t(
            'We could not save your reservation. Check your connection and try again.',
            'Impossible d’enregistrer votre réservation. Vérifiez votre connexion et réessayez.',
          ),
        );
      }
    }
  };

  return (
    <section className="reservation-page">
      <button type="button" className="back-button" onClick={onClose}>
        {t('Back', 'Retour')}
      </button>
      {loading ? (
        <h1>{t('Loading activity…', 'Chargement de l’activité…')}</h1>
      ) : error && !info ? (
        <div className="outcome error-outcome">
          <h1>{t('Link unavailable', 'Lien indisponible')}</h1>
          <p>{error}</p>
          <button type="button" className="text-button" onClick={onClose}>
            {t('Return', 'Retour')}
          </button>
        </div>
      ) : (
        info && (
          <>
            <p className="eyebrow green">
              {t('Activity reservation', 'Réservation d’activité')}
            </p>
            <h1>{info.activityTitle}</h1>
            <p className="intro-copy">
              {info.townName} · {new Date(info.startDate).toLocaleString()}
            </p>
            {success ? (
              <div className="reservation-success" role="status">
                ✓{' '}
                {t(
                  'Your reservation is saved.',
                  'Votre réservation est enregistrée.',
                )}
              </div>
            ) : (
              <section className="reservation-card">
                <h2>{t('Reserve your place', 'Réservez votre place')}</h2>
                <label htmlFor="reservation-name">
                  {t('Your name', 'Votre nom')}
                </label>
                <input
                  id="reservation-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                />
                <p className="help">
                  {t(
                    'Enter your first and last name.',
                    'Saisissez votre nom et votre prénom.',
                  )}
                </p>
                {error && (
                  <p role="alert" className="field-error">
                    {error}
                  </p>
                )}
                <button
                  className="primary-button"
                  type="button"
                  disabled={!name.trim()}
                  onClick={() => void reserve()}
                >
                  {t('Save reservation', 'Enregistrer la réservation')}
                </button>
              </section>
            )}
          </>
        )
      )}
    </section>
  );
}
