import { Global, Module } from '@nestjs/common';
import { UnitOfWork } from './unit-of-work.service';
import { VerificationService } from './verification.service';

@Global()
@Module({
  providers: [VerificationService, UnitOfWork],
  exports: [VerificationService, UnitOfWork],
})
export class SharedModule {}
