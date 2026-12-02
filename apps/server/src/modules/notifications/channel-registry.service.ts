import { Injectable, Logger } from '@nestjs/common';
import type {
  ChannelPayload,
  ChannelType,
  INotificationChannel,
} from './channels/channel.interface';

@Injectable()
export class ChannelRegistryService {
  private readonly logger = new Logger(ChannelRegistryService.name);
  private readonly channels = new Map<ChannelType, INotificationChannel>();

  /**
   * Called by each channel implementation in its onModuleInit hook.
   * This keeps the registry decoupled from concrete channel classes.
   */
  register(channel: INotificationChannel): void {
    this.channels.set(channel.type, channel);
    this.logger.log(`Channel registered: ${channel.type}`);
  }

  get<T extends INotificationChannel>(type: ChannelType): T | undefined {
    return this.channels.get(type) as T | undefined;
  }

  /**
   * Fan-out delivery to the requested channel types for a single recipient payload.
   * Uses Promise.allSettled so one failing channel never blocks the others.
   */
  async deliverTo(
    types: ChannelType[],
    payload: ChannelPayload,
  ): Promise<void> {
    const targets = types
      .map((t) => this.channels.get(t))
      .filter((ch): ch is INotificationChannel => ch !== undefined);

    const results = await Promise.allSettled(
      targets.map((ch) => ch.deliver(payload)),
    );

    results.forEach((result, idx) => {
      if (result.status === 'rejected') {
        this.logger.warn(
          `Channel "${targets[idx]?.type}" delivery failed: ${result.reason}`,
        );
      }
    });
  }
}
