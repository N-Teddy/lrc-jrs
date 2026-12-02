import { Global, Module } from '@nestjs/common';
import { ConfigModule, registerAs } from '@nestjs/config';
import { APP_CONFIG_KEY, loadConfig } from './config';
import { AppConfigService } from './config.service';

const appConfigLoader = registerAs(APP_CONFIG_KEY, loadConfig);

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfigLoader],
      envFilePath: ['.env', 'apps/server/.env'],
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
