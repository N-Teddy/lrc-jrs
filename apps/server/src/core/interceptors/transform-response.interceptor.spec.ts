import { operationResult, SuccessCode } from '@jrs/shared';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { TransformResponseInterceptor } from './transform-response.interceptor';

function context(statusCode = 200, headersSent = false): ExecutionContext {
  return {
    switchToHttp: () => ({
      getResponse: () => ({ statusCode, headersSent }),
    }),
  } as unknown as ExecutionContext;
}

function handler<T>(value: T): CallHandler<T> {
  return { handle: () => of(value) };
}

describe('TransformResponseInterceptor', () => {
  const interceptor = new TransformResponseInterceptor();

  it('keeps the legacy envelope for ordinary values', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(context(), handler({ id: 'member-1' })),
    );

    expect(result).toMatchObject({
      success: true,
      statusCode: 200,
      data: { id: 'member-1' },
    });
  });

  it('unwraps an operation result into the response envelope', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(
        context(201),
        handler(
          operationResult({ id: 'member-1' }, SuccessCode.MEMBER_CREATED),
        ),
      ),
    );

    expect(result).toMatchObject({
      success: true,
      statusCode: 201,
      successCode: SuccessCode.MEMBER_CREATED,
      data: { id: 'member-1' },
    });
    expect(result).not.toHaveProperty('message');
  });

  it('preserves legacy pagination metadata', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(
        context(),
        handler({
          data: [{ id: 'member-1' }],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      ),
    );

    expect(result).toMatchObject({
      success: true,
      statusCode: 200,
      data: [{ id: 'member-1' }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it('does not wrap a response after headers have been sent', async () => {
    const value = { stream: true };
    const result = await firstValueFrom(
      interceptor.intercept(context(200, true), handler(value)),
    );

    expect(result).toBe(value);
  });
});
