import { SetMetadata } from '@nestjs/common';

export const SETUP_TOKEN_KEY = 'setupToken';
export const SetupToken = () => SetMetadata(SETUP_TOKEN_KEY, true);
