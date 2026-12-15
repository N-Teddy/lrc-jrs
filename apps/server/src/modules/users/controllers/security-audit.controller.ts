import { UserRole } from '@jrs/shared';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { SecurityAuditService } from '../services/security-audit.service';

@ApiTags('Security Audit')
@ApiBearerAuth()
@Controller('security-audit')
export class SecurityAuditController {
  constructor(private readonly audit: SecurityAuditService) {}

  @Get()
  @Authorize({ roles: [UserRole.AP], action: 'read' })
  list(
    @Query('targetId') targetId: string | undefined,
    @Query('action') action: string | undefined,
    @Query('page') page: string | undefined,
    @Query('limit') limit: string | undefined,
  ) {
    return this.audit.list({
      targetId,
      action,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
