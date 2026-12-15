export function MissingApiConfigScreen() {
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
          Portal setup is incomplete
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
          This build is missing the API address. Please contact your
          administrator to configure the desktop application.
        </p>
      </section>
    </main>
  );
}
