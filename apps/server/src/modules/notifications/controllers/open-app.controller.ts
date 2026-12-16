import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../../../core/decorators/public.decorator';
import { TemplateLoaderUtil } from '../../../core/utils/template-loader.util';
import { OPEN_APP_TEXT } from '../channels/email/email-text';

/**
 * The page behind the button of an email. Mail readers remove `lrc-jrs://`
 * links, so the email links here and this page opens the app.
 */
@ApiTags('Open app')
@Controller()
export class OpenAppController {
  @Public()
  @Get('open-app')
  @ApiOperation({ summary: 'Web page that opens the app from an email' })
  openApp(@Query('lang') lang: unknown, @Res() response: Response): void {
    const locale = lang === 'en' ? 'en' : 'fr';
    response.type('html').send(
      TemplateLoaderUtil.render('emails/open-app.hbs', {
        ...OPEN_APP_TEXT[locale],
        locale,
      }),
    );
  }
}
