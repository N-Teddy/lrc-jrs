import { Injectable } from '@nestjs/common';
import { ChannelRegistryService } from './channel-registry.service';
import type { IWhatsAppChannel } from './channels/whatsapp/whatsapp.channel.interface';

@Injectable()
export class WhatsAppContactVerifierService {
  constructor(private readonly registry: ChannelRegistryService) {}

  async isReachable(phoneNumber: string): Promise<boolean> {
    const channel = this.registry.get<IWhatsAppChannel>('whatsapp');
    return channel ? channel.checkContact(phoneNumber) : false;
  }
}
