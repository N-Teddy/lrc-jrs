import {
  ErrorCode,
  type INotification,
  type SessionEndReason,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AppException } from '../../../../core/exceptions/app.exception';
import {
  type JwtPayload,
  SessionAuthenticator,
} from '../../../../shared/token';

@Injectable()
@WebSocketGateway({
  cors: { origin: '*', credentials: true },
  namespace: '/notifications',
})
export class InAppGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(InAppGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly sessions: SessionAuthenticator,
  ) {}

  afterInit(server: Server): void {
    server.use(async (socket, next) => {
      try {
        const authHeader = socket.handshake.headers.authorization;
        const authToken = socket.handshake.auth?.token as string | undefined;
        const token =
          authToken ||
          (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

        if (!token) {
          this.logger.warn(`Socket rejected: no auth token (${socket.id})`);
          return next(new Error('No auth token provided'));
        }

        const payload = this.jwtService.verify<JwtPayload>(token);
        const user = await this.sessions.authenticate(payload, 'access');
        socket.data.userId = user._id.toString();
        socket.data.sessionId = payload.sid;
        next();
      } catch (err: unknown) {
        // The app asks for a new token when the message says "expired".
        const reason =
          err instanceof AppException
            ? err.errorCode === ErrorCode.AUTH_TOKEN_EXPIRED
              ? 'Session expired'
              : err.errorCode
            : err instanceof Error
              ? err.message
              : String(err);
        this.logger.warn(`Socket rejected: ${reason}`);
        next(new Error(reason));
      }
    });
  }

  async handleConnection(@ConnectedSocket() client: Socket): Promise<void> {
    try {
      const { userId, sessionId }: { userId?: string; sessionId?: string } =
        client.data ?? {};
      if (!userId) {
        client.disconnect(true);
        return;
      }

      await client.join([
        `user:${userId}`,
        ...(sessionId ? [`session:${sessionId}`] : []),
      ]);

      this.logger.log(`Connected: user ${userId} on socket ${client.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Socket connection error: ${msg}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(@ConnectedSocket() client: Socket): void {
    this.logger.log(`Disconnected: socket ${client.id}`);
  }

  emitToUser(userId: string, notification: INotification): void {
    this.server?.to(`user:${userId}`).emit('notification:new', notification);
  }

  emitUnreadCount(userId: string, unreadCount: number): void {
    this.server
      ?.to(`user:${userId}`)
      .emit('notification:unread_count', { unreadCount });
  }

  terminateSession(userId: string, reason: SessionEndReason): void {
    const room = `user:${userId}`;
    this.server?.to(room).emit('session:terminated', { userId, reason });
    this.server?.in(room).disconnectSockets(true);
  }

  /** Ends the app of one sign-in; the person's other devices stay connected. */
  terminateDeviceSession(
    userId: string,
    sessionId: string,
    reason: SessionEndReason,
  ): void {
    const room = `session:${sessionId}`;
    this.server?.to(room).emit('session:terminated', { userId, reason });
    this.server?.in(room).disconnectSockets(true);
  }
}
