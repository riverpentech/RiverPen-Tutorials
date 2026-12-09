import Link from "next/link";

export default function NotFound() {

  return (
    <div className="min-h-screen bg-[#060709] text-white font-sans antialiased selection:bg-[#3B82F6]/30 selection:text-white relative overflow-x-hidden flex flex-col">
      {/* RiverPen Signature Top-Center Ambient Warm Gold & Electric Blue Glow */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-64 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute -top-24 left-[37%] -translate-x-1/2 w-[360px] h-[175px] rounded-full blur-[75px] opacity-30"
          style={{ background: "#F59E0B" }}
        />
        <div
          className="absolute -top-24 left-[55%] -translate-x-1/2 w-[360px] h-[175px] rounded-full blur-[80px] opacity-25"
          style={{ background: "#3B82F6" }}
        />
      </div>

      {/* Subtle Dark Radial Atmosphere */}
      <div
        className="pointer-events-none fixed inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 50% 28%, rgba(59, 130, 246, 0.05) 0%, transparent 55%)",
        }}
      />


      {/* Main 404 Hero & Recovery Content */}
      <main className="relative z-10 flex-1 max-w-[1040px] w-full mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-16 flex flex-col justify-center">
        {/* Centered 404 Hero Section */}
        <section className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">

          {/* Oversized Crisp Geometric 404 Display Typography */}
          <div className="relative select-none my-1">
            <span
              className="block text-[5.25rem] sm:text-[7.5rem] font-extrabold tracking-tighter leading-none bg-gradient-to-b from-white via-slate-200 to-slate-500 bg-clip-text text-transparent"
              aria-hidden="true"
            >
              404
            </span>
          </div>

          <h1 className="mt-2 text-2xl sm:text-[2.35rem] font-bold tracking-tight text-white leading-tight">
            Not Found
          </h1>

          {/* Primary & Secondary Pill Action Row */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/"
              className="w-full sm:w-auto py-3.5 px-7 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-[#060709] font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-[0_6px_26px_rgba(59,130,246,0.32)]"
            >
              <span>Home</span>
            </Link>

            <Link
              href="/dashboard"
              className="w-full sm:w-auto py-3.5 px-7 rounded-full bg-[#FBBF24] hover:bg-[#F59E0B] text-[#060709] font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-[0_6px_24px_rgba(251,191,36,0.24)]"
            >
              <span>Dashboard</span>
            </Link>
          </div>
        </section>

      </main>

      {/* Minimal Footer */}
      <footer className="relative z-10 border-t border-white/[0.08] py-5">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>© RiverPen Tutorials</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-slate-300 transition-colors">
              Home
            </Link>
            <span>•</span>
            <Link href="/dashboard" className="hover:text-slate-300 transition-colors">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}