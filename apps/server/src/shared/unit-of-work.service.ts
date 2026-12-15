import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

/**
 * Saves several changes together, or none of them.
 *
 * MongoDB may run `work` more than once, so change documents before calling
 * `run`, and keep only database writes inside it, one after the other. Emails,
 * events and sockets come after it has returned.
 */
@Injectable()
export class UnitOfWork {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    let result!: T;
    await this.connection.transaction(async () => {
      result = await work();
    });
    return result;
  }
}
