import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from './config';
import { APP_CONFIG_KEY } from './config';

@Injectable()
export class AppConfigService {
  constructor(private readonly configService: ConfigService) {}

  private get config(): AppConfig {
    return this.configService.get<AppConfig>(APP_CONFIG_KEY) as AppConfig;
  }

  get app() {
    return this.config.app;
  }

  get database() {
    return this.config.database;
  }

  get jwt() {
    return this.config.jwt;
  }

  get smtp() {
    return this.config.smtp;
  }

  get whatsapp() {
    return this.config.whatsapp;
  }

  get push() {
    return this.config.push;
  }

  get googleDrive() {
    return this.config.googleDrive;
  }

  get media() {
    return this.config.media;
  }

  get sentry() {
    return this.config.sentry;
  }

  get retention() {
    return this.config.retention;
  }
}
