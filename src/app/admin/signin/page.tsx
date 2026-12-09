import GameHeader from "../../_components/GameHeader";

export const dynamic = "force-dynamic";

// The emailed link lands here. Signing in takes a button press (a POST) so
// mail scanners that open links ahead of the reader can't use up the link.
export default async function SignInLanding({
  searchParams,
}: {
  searchParams: Promise<{ k?: string }>;
}) {
  const { k = "" } = await searchParams;
  return (
    <main className="px-5 py-10">
      <GameHeader />
      <div className="mx-auto mt-8 max-w-sm text-center">
        <h1 className="font-display text-2xl font-bold">Throwback admin</h1>
        <form action="/api/admin/verify" method="post" className="mt-6">
          <input type="hidden" name="k" value={k} />
          <button
            type="submit"
            className="w-full rounded-lg bg-ink py-3 font-semibold text-white hover:bg-slate-800"
          >
            Sign in
          </button>
        </form>
        <p className="mt-3 text-xs text-muted">
          This link works once and expires 15 minutes after it was sent.
        </p>
      </div>
    </main>
  );
}
