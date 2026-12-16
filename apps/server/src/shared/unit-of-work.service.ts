import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

/**
 * Saves several changes together, or none of them.
 *
 * MongoDB may run `work` more than once, so change documents before calling
 * `run`, and keep only database writes inside it, one after the other. Emails,
 * events and sockets come after it has returned, or go through `afterCommit`.
 */
@Injectable()
export class UnitOfWork {
  private readonly current = new AsyncLocalStorage<Array<() => void>>();

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    let result!: T;
    let tasks: Array<() => void> = [];
    await this.connection.transaction(async () => {
      // A new list for every attempt: what a failed one asked for is dropped.
      tasks = [];
      result = await this.current.run(tasks, work);
    });
    for (const task of tasks) task();
    return result;
  }

  /**
   * Does `task` once everything is saved, and never if saving fails. Outside
   * `run` there is nothing to wait for, so it happens at once.
   */
  afterCommit(task: () => void): void {
    const tasks = this.current.getStore();
    if (tasks) tasks.push(task);
    else task();
  }
}
