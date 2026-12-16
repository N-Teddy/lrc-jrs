import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import mongoose, { type Connection } from 'mongoose';
import { AppConfigService } from '../core/config/config.service';

// Every query and save inside UnitOfWork.run joins its transaction by itself.
mongoose.set('transactionAsyncLocalStorage', true);

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (cfg: AppConfigService) => {
        const logger = new Logger('MongooseConnection');
        return {
          uri: cfg.database.uri,
          connectionFactory: (connection: Connection) => {
            connection.on('connected', () => {
              logger.log(
                `MongoDB connected successfully to ${connection.host}:${connection.port}/${connection.name}`,
              );
            });
            connection.on('error', (error: Error) => {
              logger.error('MongoDB connection error:', error);
            });
            connection.on('disconnected', () => {
              logger.warn('MongoDB disconnected');
            });
            return connection;
          },
        };
      },
    }),
  ],
})
export class DatabaseModule {}
