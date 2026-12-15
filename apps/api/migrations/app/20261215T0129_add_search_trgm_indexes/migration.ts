#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/a75e054b55ca8177ad84cd8b54a2c5123fe0de9491f6d74b4ad7896560c16741/contract';
import startContract from '../../snapshots/a75e054b55ca8177ad84cd8b54a2c5123fe0de9491f6d74b4ad7896560c16741/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f2c20bc7d69abb4de128fe659f3b724b8f7e2b68a3593ff94728ad5271adbec0/contract';
import endContract from '../../snapshots/f2c20bc7d69abb4de128fe659f3b724b8f7e2b68a3593ff94728ad5271adbec0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, rawSql } from '@prisma/orm-postgres/migration';
import type { SqlMigrationPlanOperation } from '@prisma/orm-postgres/migration';

type Op = SqlMigrationPlanOperation<{
  schema: string;
  objectType: string;
  name: string;
  table?: string;
}>;

function indexOp(table: string, indexName: string, column: string): Op {
  const qualifiedIndex = `"public"."${indexName}"`;
  return {
    id: `index.${table}.${indexName}`,
    label: `Create trigram index "${indexName}" on "${table}"`,
    summary: `Creates trigram GIN index "${indexName}" on "${table}" ("${column}")`,
    operationClass: 'additive',
    target: {
      id: 'postgres',
      details: { schema: 'public', objectType: 'index', name: indexName, table },
    },
    precheck: [],
    execute: [
      {
        description: `create index "${indexName}"`,
        sql: `CREATE INDEX IF NOT EXISTS "${indexName}" ON "public"."${table}" USING gin ("${column}" gin_trgm_ops)`,
      },
    ],
    postcheck: [
      {
        description: `verify index "${indexName}" exists on "${table}"`,
        sql: `SELECT (to_regclass($1)) IS NOT NULL AS "result"`,
        params: [qualifiedIndex],
        expectation: {
          expects: 'present',
          object: `index "${indexName}" on "${table}"`,
        },
      },
    ],
  };
}

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    const extension: Op = {
      id: 'extension.pg_trgm',
      label: 'Enable pg_trgm extension',
      summary: 'Creates the pg_trgm extension for trigram search indexes',
      operationClass: 'additive',
      target: {
        id: 'postgres',
        details: { schema: 'public', objectType: 'extension', name: 'pg_trgm' },
      },
      precheck: [],
      execute: [
        {
          description: 'create extension pg_trgm',
          sql: 'CREATE EXTENSION IF NOT EXISTS pg_trgm',
        },
      ],
      postcheck: [
        {
          description: 'verify pg_trgm extension is installed',
          sql: `SELECT EXISTS (SELECT 1 AS "one" FROM "pg_extension" WHERE "extname" = 'pg_trgm') AS "result"`,
          expectation: {
            expects: 'present',
            object: 'extension "pg_trgm"',
          },
        },
      ],
    };

    return [
      rawSql(extension),
      rawSql(indexOp('Course', 'Course_title_trgm_idx', 'title')),
      rawSql(
        indexOp('Course', 'Course_shortDescription_trgm_idx', 'shortDescription'),
      ),
      rawSql(indexOp('CourseCategory', 'CourseCategory_name_trgm_idx', 'name')),
      rawSql(indexOp('User', 'User_fullName_trgm_idx', 'fullName')),
      rawSql(indexOp('User', 'User_email_trgm_idx', 'email')),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
