import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class SetupJwtAuthGuard extends AuthGuard('jwt-setup') {}
