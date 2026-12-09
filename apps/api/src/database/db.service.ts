
import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';

import { db } from '../prisma/db.js';

@Injectable()
export class DatabaseService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(DatabaseService.name);

  /**
   * The shared Prisma 8 database instance.
   * All modules use this same connection pool.
   */
  readonly client = db;

  /**
   * Establish the database connection when NestJS starts.
   */
  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();

      this.logger.log('Prisma 8 database connection established.');
    } catch (error) {
      this.logger.error(
        'Failed to establish database connection.',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  /**
   * Expose the Prisma 8 ORM API.
   */
  get orm() {
    return this.client.orm;
  }

  /**
   * Expose the SQL query builder when needed.
   */
  get sql() {
    return this.client.sql;
  }
  

  /**
   * Close the database connection gracefully
   * when the NestJS application shuts down.
   */
  async onApplicationShutdown(): Promise<void> {
    try {
      await this.client.close();

      this.logger.log('Prisma 8 database connection closed.');
    } catch (error) {
      this.logger.error(
        'Error while closing database connection.',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }
}
