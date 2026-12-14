import type { INotification } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { type Model, Types } from 'mongoose';
import { Server, Socket } from 'socket.io';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../../database/schemas/user.schema';
import { VerificationService } from '../../../../shared/verification.service';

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
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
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

        const payload = this.jwtService.verify<{
          sub: string;
          role: string;
          homeTownId: string;
          purpose?: string;
          iat?: number;
        }>(token);

        if (
          payload?.purpose !== 'access' ||
          !payload.sub ||
          !Types.ObjectId.isValid(payload.sub)
        ) {
          this.logger.warn(`Socket rejected: invalid JWT sub (${socket.id})`);
          return next(new Error('Invalid access token'));
        }

        const user = await this.userModel
          .findById(new Types.ObjectId(payload.sub))
          .exec();

        if (!user) {
          this.logger.warn(`Socket rejected: user ${payload.sub} not found`);
          return next(new Error('User not found'));
        }

        this.verify.assertAccountActive(user, { requireAppAccess: true });
        const status = user.account?.status ?? AccountStatus.ACTIVE;

        if (status === AccountStatus.REVOKED) {
          this.logger.warn(
            `Socket rejected: user ${user.id} has no app access`,
          );
          return next(new Error('User has no app access'));
        }
        if (
          payload.iat &&
          user.lastLogoutAt &&
          payload.iat < Math.floor(user.lastLogoutAt.getTime() / 1000)
        ) {
          return next(new Error('Session expired'));
        }

        socket.data.userId = user.id ?? user._id.toString();
        socket.data.role = user.role;
        socket.data.homeTownId = user.homeTownId?.toString();

        next();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Socket authentication error: ${msg}`);
        next(new Error(msg));
      }
    });
  }

  async handleConnection(@ConnectedSocket() client: Socket): Promise<void> {
    try {
      if (!client.data?.userId) {
        client.disconnect(true);
        return;
      }

      await client.join([
        `user:${client.data.userId}`,
        `town:${client.data.homeTownId}`,
        `role:${client.data.role}`,
      ]);

      this.logger.log(
        `Connected: user ${client.data.userId} on socket ${client.id}`,
      );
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

  terminateSession(userId: string, reason = 'ACCESS_REVOKED'): void {
    const room = `user:${userId}`;
    this.server?.to(room).emit('session:terminated', { userId, reason });
    this.server?.in(room).disconnectSockets(true);
  }
}
