export default async function Page() {
  const apiBaseUrl =
    process.env.API_BASE_URL ?? "http://localhost:4000/api/v1";

  let apiStatus = "Unavailable";
  let databaseStatus = "Unknown";

  try {
    const response = await fetch(`${apiBaseUrl}/health`, {
      cache: "no-store"
    });

    if (response.ok) {
      const data = await response.json();

      apiStatus = data.status;
      databaseStatus = data.database;
    }
  } catch {
    apiStatus = "Connection failed";
    databaseStatus = "Unknown";
  }

  return (
    <main className="min-h-screen bg-background px-6 py-16 text-foreground">
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-blue-soft">
          RiverPen Technologies
        </p>

        <h1 className="mt-4 text-4xl font-bold tracking-tight">
          RiverPen LMS
        </h1>

        <p className="mt-3 max-w-xl text-muted-foreground">
          Learning management infrastructure is being established.
        </p>

        <section className="mt-12 border-t border-border pt-8">
          <h2 className="text-lg font-semibold">
            Infrastructure status
          </h2>

          <dl className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Backend API</dt>
              <dd className="mt-1 font-semibold">{apiStatus}</dd>
            </div>

            <div>
              <dt className="text-sm text-muted-foreground">Database</dt>
              <dd className="mt-1 font-semibold">{databaseStatus}</dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  );
}