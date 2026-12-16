import { ErrorCode } from '@jrs/shared';
import { Controller, Get, Head } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckService,
  MongooseHealthIndicator,
} from '@nestjs/terminus';
import { AppConfigService } from '../../core/config/config.service';
import { Public } from '../../core/decorators/public.decorator';
import { NotFoundAppException } from '../../core/exceptions/app.exception';

@ApiTags('Health')
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly mongoose: MongooseHealthIndicator,
    private readonly config: AppConfigService,
  ) {}

  @Public()
  @Get('/')
  @Head('/')
  @ApiOperation({ summary: 'Liveness status and API version info' })
  status(): {
    status: string;
    service: string;
    version: string;
    minClientVersion: string;
    serverTime: string;
  } {
    return {
      status: 'online',
      service: 'LRC Youth Community Platform API',
      version: '1.0.0',
      minClientVersion: '1.0.0',
      serverTime: new Date().toISOString(),
    };
  }

  @Public()
  @Get('health')
  @Head('health')
  @HealthCheck()
  @ApiOperation({
    summary: 'Health check and API / Database connectivity status via Terminus',
  })
  check() {
    return this.health.check([() => this.mongoose.pingCheck('database')]);
  }

  @Public()
  @Get('test-sentry')
  @ApiOperation({
    summary:
      'Diagnostic endpoint to trigger a simulated backend error for Sentry verification',
  })
  testSentry() {
    if (this.config.app.nodeEnv === 'production') {
      throw new NotFoundAppException(ErrorCode.NOT_FOUND);
    }
    throw new Error(
      'LRC JRS Sentry Diagnostic Verification Error (Backend Test)',
    );
  }
}
