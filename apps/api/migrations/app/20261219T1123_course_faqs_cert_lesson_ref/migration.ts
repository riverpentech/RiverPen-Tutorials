#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/06edcb3b62d1b1eb303a96cd7619f183d1110fd86ab3c2dd5307f7405162b588/contract';
import endContract from '../../snapshots/06edcb3b62d1b1eb303a96cd7619f183d1110fd86ab3c2dd5307f7405162b588/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e0a6858080eb37d782440eab2dac656fd820014108ef9c3a3ecf72cc642d5b94/contract';
import startContract from '../../snapshots/e0a6858080eb37d782440eab2dac656fd820014108ef9c3a3ecf72cc642d5b94/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Course',
        column: col('faqs', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Course',
        column: col('grantsCertificate', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Lesson',
        column: col('refId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
