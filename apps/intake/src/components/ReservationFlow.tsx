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
interface MemberMatch {
  id: string;
  fullName: string;
  avatarUrl?: string;
  townName?: string;
}
const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const translate = (french: boolean, en: string, fr: string) =>
  french ? fr : en;

export function ReservationFlow({
  token,
  onClose,
}: {
  token: string;
  onClose: () => void;
}) {
  const [info, setInfo] = useState<ReservationInfo | null>(null);
  const [matches, setMatches] = useState<MemberMatch[]>([]);
  const [selected, setSelected] = useState<MemberMatch | null>(null);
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

  useEffect(() => {
    const query = name.trim();
    if (query.length < 2 || selected) {
      setMatches([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(
        `${apiBase}/public/reservations/${encodeURIComponent(token)}/search?q=${encodeURIComponent(query)}`,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      )
        .then((response) => response.json())
        .then((body) => setMatches(body.data ?? body))
        .catch(() => setMatches([]));
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [name, selected, token]);

  const reserve = async () => {
    const fullName = selected?.fullName ?? name.trim();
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
          body: JSON.stringify(
            selected ? { memberId: selected.id } : { fullName },
          ),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body?.errorCode ?? 'error');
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
    } catch {
      setError(
        t(
          'We could not save your reservation. Check your connection and try again.',
          'Impossible d’enregistrer votre réservation. Vérifiez votre connexion et réessayez.',
        ),
      );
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
            <section className="reservation-card">
              <h2>
                {t('Already reserved', 'Déjà inscrits')} (
                {info.reservations.length})
              </h2>
              {info.reservations.length ? (
                <ul className="reservation-list">
                  {info.reservations.map((entry) => (
                    <li key={entry.id}>
                      {entry.avatarUrl ? (
                        <img src={entry.avatarUrl} alt="" />
                      ) : (
                        <span className="reservation-avatar">
                          {entry.fullName.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span>
                        <strong>{entry.fullName}</strong>
                        {entry.townName && <small>{entry.townName}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  {t(
                    'No reservations yet.',
                    'Aucune réservation pour le moment.',
                  )}
                </p>
              )}
            </section>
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
                  value={selected?.fullName ?? name}
                  onChange={(event) => {
                    setSelected(null);
                    setName(event.target.value);
                  }}
                  autoComplete="name"
                />
                {matches.length > 0 && (
                  <div className="member-matches" role="listbox">
                    {matches.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        role="option"
                        aria-selected={selected?.id === member.id}
                        onClick={() => {
                          setSelected(member);
                          setName(member.fullName);
                          setMatches([]);
                        }}
                      >
                        {member.avatarUrl ? (
                          <img src={member.avatarUrl} alt="" />
                        ) : (
                          <span className="reservation-avatar">
                            {member.fullName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span>
                          {member.fullName}
                          {member.townName && <small>{member.townName}</small>}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="help">
                  {t(
                    'Choose your name if it appears, or continue with the name you entered.',
                    'Choisissez votre nom s’il apparaît, ou continuez avec le nom saisi.',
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
                  disabled={!selected && !name.trim()}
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
