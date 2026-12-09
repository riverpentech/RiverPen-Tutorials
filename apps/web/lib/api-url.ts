export function getApiBaseUrl(): string {
  const configuredUrl = process.env.API_BASE_URL;

  if (!configuredUrl) {
    throw new Error("API_BASE_URL must be configured for the web server.");
  }

  const url = new URL(configuredUrl);
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "API_BASE_URL must be an HTTP(S) URL without credentials, query, or fragment.",
    );
  }

  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/api/v1") ? path : `${path}/api/v1`;
  return url.toString().replace(/\/+$/, "");
}
