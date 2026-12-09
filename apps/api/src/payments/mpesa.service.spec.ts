import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';

import { DatabaseService } from '../database/db.service.js';
import { MpesaService } from './mpesa.service.js';

describe('MpesaService callback validation', () => {
  let module: TestingModule;
  let service: MpesaService;

  beforeEach(async () => {
    const config = {
      get: (key: string) =>
        ({
          MPESA_ENV: 'sandbox',
          MPESA_CONSUMER_KEY: 'consumer-key',
          MPESA_CONSUMER_SECRET: 'consumer-secret',
          MPESA_SHORTCODE: '123456',
          MPESA_PASSKEY: 'passkey',
          MPESA_CALLBACK_URL:
            'https://api.example.test/api/v1/payments/mpesa/callback',
          MPESA_CALLBACK_TOKEN: 'a'.repeat(48),
        })[key],
    };

    module = await Test.createTestingModule({
      providers: [
        MpesaService,
        { provide: DatabaseService, useValue: {} },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = module.get(MpesaService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('rejects callbacks with an invalid shared token', async () => {
    await expect(
      service.handleCallback('wrong-token', {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects malformed callback payloads before querying payment records', async () => {
    await expect(
      service.handleCallback('a'.repeat(48), { Body: {} }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
