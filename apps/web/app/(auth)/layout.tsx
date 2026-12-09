import Image from "next/image";
import Link from "next/link";

/**
 * Shared layout for authentication pages.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center bg-surface px-4 py-10 text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(43,127,255,0.14),transparent_70%)]"
      />

      <main className="relative w-full max-w-sm">
        <Link href="/" className="mb-8 flex flex-col items-center gap-3" aria-label="RiverPen Tutorials home">
          <Image src="/rt-logo.png" alt="" width={72} height={55} priority className="h-auto w-[72px]" />
          <span className="text-sm font-medium tracking-wide text-foreground-muted">
            RiverPen Tutorials
          </span>
        </Link>

        <div className="card-rim-blue rounded-lg border border-border bg-surface-elevated p-6 sm:p-8">
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-foreground-muted">
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          <span className="mx-2">&middot;</span>
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
        </p>
      </main>
    </div>
  );
}