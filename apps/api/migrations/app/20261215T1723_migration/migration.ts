#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/e0a6858080eb37d782440eab2dac656fd820014108ef9c3a3ecf72cc642d5b94/contract';
import endContract from '../../snapshots/e0a6858080eb37d782440eab2dac656fd820014108ef9c3a3ecf72cc642d5b94/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f2c20bc7d69abb4de128fe659f3b724b8f7e2b68a3593ff94728ad5271adbec0/contract';
import startContract from '../../snapshots/f2c20bc7d69abb4de128fe659f3b724b8f7e2b68a3593ff94728ad5271adbec0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('courseId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('kind', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('lessonId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('provider', 'text', {
          notNull: true,
          default: lit('LOCAL'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('publicId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('secureUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('status', 'text', {
          notNull: true,
          default: lit('PENDING'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'UploadedFile',
        column: col('uploadId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'UploadedFile',
        constraint: 'UploadedFile_publicId_key',
        columns: ['publicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'UploadedFile',
        index: 'UploadedFile_courseId_idx_12f72d2a',
        columns: ['courseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'UploadedFile',
        index: 'UploadedFile_lessonId_idx_e358970d',
        columns: ['lessonId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'UploadedFile',
        foreignKey: {
          name: 'UploadedFile_courseId_fkey',
          columns: ['courseId'],
          references: { schema: 'public', table: 'Course', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'UploadedFile',
        foreignKey: {
          name: 'UploadedFile_lessonId_fkey',
          columns: ['lessonId'],
          references: { schema: 'public', table: 'Lesson', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
