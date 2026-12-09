import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export class EmailDeliveryError extends Error {
  constructor() {
    super('Transactional email delivery failed.');
    this.name = 'EmailDeliveryError';
  }
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService) {}

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const link = this.createLink('/verify-email', token);

    await this.send(
      email,
      'Verify your RiverPen Tutorials account',
      `Open this link to verify your email address: ${link}`,
      `<p>Verify your RiverPen Tutorials account:</p><p><a href="${link}">Verify email address</a></p>`,
    );
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const link = this.createLink('/reset-password', token);

    await this.send(
      email,
      'Reset your RiverPen Tutorials password',
      `Open this link to reset your password: ${link}`,
      `<p>Use this link to reset your RiverPen Tutorials password:</p><p><a href="${link}">Reset password</a></p>`,
    );
  }

  private createLink(path: string, token: string): string {
    const frontendUrl =
      this.config.get<string>('FRONTEND_URL') ??
      this.config.get<string>('WEB_ORIGIN');

    if (!frontendUrl) {
      throw new Error('FRONTEND_URL or WEB_ORIGIN must be configured.');
    }

    const url = new URL(path, frontendUrl);
    url.searchParams.set('token', token);
    return url.toString();
  }

  private async send(
    to: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    const from = this.config.get<string>('MAIL_FROM');

    if (!apiKey || !from) {
      this.logger.error('Resend email settings are missing.');
      throw new EmailDeliveryError();
    }

    let response: Response;

    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to, subject, text, html }),
      });
    } catch (error) {
      this.logger.error(
        'Resend email request could not be completed.',
        error instanceof Error ? error.stack : String(error),
      );
      throw new EmailDeliveryError();
    }

    if (!response.ok) {
      this.logger.error(`Resend rejected an email request (${response.status}).`);
      throw new EmailDeliveryError();
    }
  }
}
