import { readFile } from "node:fs/promises";

function readEnvFile(content) {
  return Object.fromEntries(
    content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const separator = line.indexOf("=");
        return separator < 0
          ? [line, ""]
          : [
              line.slice(0, separator).trim(),
              line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2"),
            ];
      }),
  );
}

async function loadEnv(path) {
  try {
    return readEnvFile(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

const webEnv = await loadEnv("apps/web/.env.local");
const apiEnv = await loadEnv("apps/api/.env");
const configuredUrl = process.env.API_BASE_URL ?? webEnv.API_BASE_URL;

if (!configuredUrl) {
  throw new Error("API_BASE_URL must be configured before starting the web app.");
}

const apiUrl = new URL(configuredUrl);
const apiPrefix = apiUrl.pathname.replace(/\/+$/, "").endsWith("/api/v1")
  ? apiUrl.pathname.replace(/\/+$/, "")
  : `${apiUrl.pathname.replace(/\/+$/, "")}/api/v1`;
apiUrl.pathname = `${apiPrefix}/health`;
apiUrl.search = "";
apiUrl.hash = "";

const deadline = Date.now() + 120_000;
let lastError = "API health check has not completed.";

while (Date.now() < deadline) {
  try {
    const response = await fetch(apiUrl, { signal: AbortSignal.timeout(3000) });
    if (response.ok) {
      console.log("API health check passed; starting Next.js.");
      process.exit(0);
    }
    lastError = `API health check returned HTTP ${response.status}.`;
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  }

  await new Promise((resolve) => setTimeout(resolve, 1000));
}

console.error(`API did not become ready within 120 seconds. ${lastError}`);
process.exit(1);
