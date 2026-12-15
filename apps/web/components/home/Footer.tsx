import Image from "next/image";
import Link from "next/link";

export default async function Footer() {
  "use cache";

  return (
    <footer className="border-t border-white/10 bg-[#09090b] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
        <Link href="/" className="inline-flex items-center gap-3 self-start rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue-bright">
          <Image src="/rt-logo.png" alt="" width={36} height={36} className="size-9 object-contain" />
          <span className="font-semibold tracking-tight">
            <span className="text-brand-amber-bright">RiverPen</span> Tutorials
          </span>
        </Link>

        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/70">
          <Link href="/courses" className="transition-colors hover:text-white">Browse courses</Link>
          <Link href="/about" className="transition-colors hover:text-white">About</Link>
          <Link href="/signin" className="transition-colors hover:text-white">Sign in</Link>
        </nav>
      </div>
      <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-white/55 sm:px-8">
        © {new Date().getFullYear()} RiverPen Tutorials · A RiverPen Technologies learning platform
      </div>
    </footer>
  );
}
