import { useTranslation } from '@jrs/client-core';

export function MissingApiConfigScreen() {
  const { t } = useTranslation('common');
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-6 py-12">
      <section
        aria-labelledby="missing-api-title"
        className="w-full max-w-md rounded-xl border border-surface-container-highest bg-white p-8 text-center shadow-lg"
      >
        <h1
          id="missing-api-title"
          className="text-xl font-bold text-on-surface"
        >
          {t('common:missingApi.title')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
          {t('common:missingApi.desc')}
        </p>
      </section>
    </main>
  );
}
