import type { ConfigService } from '@nestjs/config';

export function getRequiredSecret(config: ConfigService, name: string): string {
  const secret = config.get<string>(name);

  if (!secret || secret.length < 32) {
    throw new Error(`${name} must be configured with at least 32 characters.`);
  }

  return secret;
}

export function getFrontendOrigin(config: ConfigService): string {
  const configuredUrl =
    config.get<string>('FRONTEND_URL') ?? config.get<string>('WEB_ORIGIN');

  if (!configuredUrl) {
    throw new Error('FRONTEND_URL or WEB_ORIGIN must be configured.');
  }

  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Unsupported frontend URL protocol.');
    }

    return url.origin;
  } catch {
    throw new Error('FRONTEND_URL or WEB_ORIGIN must be a valid URL.');
  }
}
