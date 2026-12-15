const DEFAULT_NEXT_PATH = "/dashboard";
const BLOCKED_PATHS = new Set(["/signin", "/signup"]);

export function safeNextPath(next) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return DEFAULT_NEXT_PATH;
  try {
    const target = new URL(next, "https://riverpen.invalid");
    if (target.origin !== "https://riverpen.invalid") return DEFAULT_NEXT_PATH;
    if ([...BLOCKED_PATHS].some((path) => target.pathname === path || target.pathname.startsWith(`${path}/`))) {
      return DEFAULT_NEXT_PATH;
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return DEFAULT_NEXT_PATH;
  }
}
