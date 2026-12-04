import { OnEvent } from '@nestjs/event-emitter';
import type { AppEventName } from './events/app.events';

export const OnAppEvent = (event: AppEventName): MethodDecorator =>
  OnEvent(event, { async: true, suppressErrors: true });
