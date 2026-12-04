import crypto from 'node:crypto';
import https from 'node:https';
import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { AppConfigService } from '../../core/config/config.service';

@Injectable()
export class GoogleDriveAuthClient {
  private readonly logger = new Logger(GoogleDriveAuthClient.name);
  readonly clientEmail?: string;
  readonly privateKey?: string;
  readonly rootFolderId?: string;
  readonly httpsAgent = new https.Agent({ family: 4, keepAlive: true });

  private cachedAccessToken?: string;
  private tokenExpiresAt = 0;

  constructor(configService: AppConfigService) {
    this.clientEmail = configService.googleDrive.clientEmail ?? undefined;
    this.privateKey = configService.googleDrive.privateKey ?? undefined;
    this.rootFolderId = configService.googleDrive.rootFolderId ?? undefined;

    if (!this.clientEmail || !this.privateKey) {
      this.logger.warn(
        `Google Drive credentials are not configured (target folder: ${this.rootFolderId || 'root'}). Cloud storage features will run in mock mode.`,
      );
    }
  }

  async getAccessToken(): Promise<string | null> {
    if (!this.clientEmail || !this.privateKey) return null;

    const now = Math.floor(Date.now() / 1000);
    if (this.cachedAccessToken && this.tokenExpiresAt > now + 60) {
      return this.cachedAccessToken;
    }

    try {
      const formattedPrivateKey = this.privateKey.includes('\\n')
        ? this.privateKey.replace(/\\n/g, '\n')
        : this.privateKey;

      const header = { alg: 'RS256', typ: 'JWT' };
      const claimSet = {
        iss: this.clientEmail,
        scope: 'https://www.googleapis.com/auth/drive',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      };

      const base64UrlEncode = (obj: object) =>
        Buffer.from(JSON.stringify(obj))
          .toString('base64')
          .replace(/=/g, '')
          .replace(/\+/g, '-')
          .replace(/\//g, '_');

      const unsignedToken = `${base64UrlEncode(header)}.${base64UrlEncode(claimSet)}`;

      const sign = crypto.createSign('RSA-SHA256');
      sign.update(unsignedToken);
      const signature = sign
        .sign(formattedPrivateKey, 'base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');

      const jwt = `${unsignedToken}.${signature}`;

      const response = await axios.post(
        'https://oauth2.googleapis.com/token',
        new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: jwt,
        }).toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          httpsAgent: this.httpsAgent,
          timeout: 8000,
        },
      );

      this.cachedAccessToken = response.data.access_token;
      this.tokenExpiresAt = now + (response.data.expires_in || 3600);
      return this.cachedAccessToken || null;
    } catch (err: unknown) {
      const error = err as {
        message?: string;
        response?: { data?: { error_description?: string } };
      };
      this.logger.error(
        `Failed to obtain Google Drive access token: ${error.response?.data?.error_description || error.message}`,
      );
      return null;
    }
  }
}
