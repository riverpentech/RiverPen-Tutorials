#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/79e73d2078096eb6da9179418d6cf7703dac3bbb4d6f0c5aca7521d8c600d947/contract';
import endContract from '../../snapshots/79e73d2078096eb6da9179418d6cf7703dac3bbb4d6f0c5aca7521d8c600d947/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/80bf4426b9932b95d75fcbc6e892f87e8ba43a5c5e2652425d99a093b16c82c1/contract';
import startContract from '../../snapshots/80bf4426b9932b95d75fcbc6e892f87e8ba43a5c5e2652425d99a093b16c82c1/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'AssignmentSubmission',
        columns: [
          col('assignmentId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('attachmentUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('content', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('feedback', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('grade', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('gradedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('learnerId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('submittedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AssignmentSubmission',
        constraint: 'AssignmentSubmission_assignmentId_learnerId_key',
        columns: ['assignmentId', 'learnerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssignmentSubmission',
        index: 'AssignmentSubmission_assignmentId_gradedAt_idx_fab763e7',
        columns: ['assignmentId', 'gradedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssignmentSubmission',
        index: 'AssignmentSubmission_assignmentId_idx_8cfb4ac4',
        columns: ['assignmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssignmentSubmission',
        index: 'AssignmentSubmission_learnerId_idx_a2f7d5dc',
        columns: ['learnerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssignmentSubmission',
        index: 'AssignmentSubmission_learnerId_submittedAt_idx_068312de',
        columns: ['learnerId', 'submittedAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AssignmentSubmission',
        foreignKey: {
          name: 'AssignmentSubmission_assignmentId_fkey',
          columns: ['assignmentId'],
          references: { schema: 'public', table: 'Assignment', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AssignmentSubmission',
        foreignKey: {
          name: 'AssignmentSubmission_learnerId_fkey',
          columns: ['learnerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
