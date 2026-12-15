import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient | null;

  constructor() {
    const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DATABASE_URL } = process.env;
    const url = DATABASE_URL || (DB_HOST && DB_USER && DB_PASSWORD
      ? `mysql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT || '3306'}/${encodeURIComponent(DB_NAME || 'nt548')}?connection_limit=4&connect_timeout=10`
      : undefined);
    if (!url && process.env.NODE_ENV === 'production') {
      throw new Error('Order database configuration is required in production');
    }
    this.client = url ? new PrismaClient({ datasources: { db: { url } } }) : null;
  }

  async onModuleInit() {
    if (!this.client) return;
    await this.client.$connect();
    // Read-only schema compatibility check; no DDL or seed against RDS.
    await this.client.order.findFirst();
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
  }
}
