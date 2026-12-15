export const APP_CONFIG_KEY = 'app_config';

export type AppConfig = {
  app: {
    port: number;
    nodeEnv: 'development' | 'production' | 'test';
    apiPrefix: string;
    e2eMode: boolean;
    corsAllowedOrigins: string[];
    trustProxyHops: number;
  };
  database: {
    uri: string;
  };
  jwt: {
    secret: string;
    expiresIn: string;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
  };
  whatsapp: {
    apiBaseUrl: string;
    apiKey: string;
    deliveryMode: 'auto' | 'live' | 'suppress';
  };
  push: {
    expoApiUrl: string;
  };
  googleDrive: {
    clientEmail: string;
    privateKey: string;
    rootFolderId: string;
  };
  media: {
    uploadDir: string | null;
    appUrl: string | null;
    avatarStyle: string;
    documentProvider: 'google-drive' | 'memory';
    cloudinary: {
      cloudName: string | null;
      apiKey: string | null;
      apiSecret: string | null;
      folder: string | null;
    };
  };
  sentry: {
    dsn: string | null;
    environment: string;
    release: string;
  };
  retention: {
    rejectedApplicantDays: number;
    deletedActivityDays: number;
  };
};

function requireVar(
  env: Record<string, string | undefined>,
  key: string,
): string {
  const value = env[key];
  if (!value || value.trim() === '') {
    throw new Error(
      `\n❌ [ENV ERROR] Missing required environment variable: ${key}\n` +
        `   The application cannot start until this is set.\n`,
    );
  }
  return value.trim();
}

function optionalVar(
  env: Record<string, string | undefined>,
  key: string,
): string | null {
  const value = env[key];
  return value && value.trim() !== '' ? value.trim() : null;
}

function requireJwtSecret(env: Record<string, string | undefined>): string {
  const secret = requireVar(env, 'JWT_SECRET');
  const normalized = secret.toLowerCase();
  if (
    Buffer.byteLength(secret, 'utf8') < 32 ||
    ['your_jwt_secret_key_here', 'change-me', 'changeme', 'example'].some(
      (placeholder) => normalized.includes(placeholder),
    )
  ) {
    throw new Error(
      '[ENV ERROR] JWT_SECRET must be at least 32 bytes and must not be a placeholder.',
    );
  }
  return secret;
}

function corsAllowedOrigins(
  env: Record<string, string | undefined>,
  nodeEnv: AppConfig['app']['nodeEnv'],
): string[] {
  const configured = optionalVar(env, 'CORS_ALLOWED_ORIGINS');
  if (!configured && nodeEnv === 'production') {
    throw new Error(
      '[ENV ERROR] CORS_ALLOWED_ORIGINS is required in production.',
    );
  }

  const origins = configured
    ? configured.split(',').map((origin) => origin.trim())
    : nodeEnv === 'development'
      ? ['http://localhost:5173', 'http://localhost:4173']
      : [];

  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (
        parsed.origin !== origin ||
        !['http:', 'https:'].includes(parsed.protocol)
      ) {
        throw new Error();
      }
    } catch {
      throw new Error(
        `[ENV ERROR] Invalid CORS origin "${origin}". Use exact origins without paths or trailing slashes.`,
      );
    }
  }
  return [...new Set(origins)];
}

function retentionDays(
  env: Record<string, string | undefined>,
  key: string,
  fallback: number,
): number {
  const configured = optionalVar(env, key);
  if (!configured) return fallback;
  const days = Number(configured);
  if (!Number.isSafeInteger(days) || days < 1) {
    throw new Error(
      `[ENV ERROR] ${key} must be a positive whole number of days.`,
    );
  }
  return days;
}

function trustProxyHops(
  env: Record<string, string | undefined>,
  nodeEnv: AppConfig['app']['nodeEnv'],
): number {
  const configured = optionalVar(env, 'TRUST_PROXY_HOPS');
  if (configured === null && nodeEnv === 'production') {
    throw new Error(
      '[ENV ERROR] TRUST_PROXY_HOPS is required in production. Set it to the number of trusted proxy hops, or 0 when clients connect directly.',
    );
  }
  const hops = configured === null ? 0 : Number(configured);
  if (!Number.isSafeInteger(hops) || hops < 0 || hops > 10) {
    throw new Error(
      '[ENV ERROR] TRUST_PROXY_HOPS must be a whole number from 0 to 10.',
    );
  }
  return hops;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): AppConfig {
  const nodeEnv = (optionalVar(env, 'NODE_ENV') ??
    'development') as AppConfig['app']['nodeEnv'];
  const cloudinaryVar = (key: string): string | null =>
    nodeEnv === 'development' ? optionalVar(env, key) : requireVar(env, key);

  return {
    app: {
      port: parseInt(optionalVar(env, 'PORT') ?? '3000', 10),
      nodeEnv,
      apiPrefix: optionalVar(env, 'API_PREFIX') ?? 'api',
      e2eMode: optionalVar(env, 'E2E_MODE') === 'true',
      corsAllowedOrigins: corsAllowedOrigins(env, nodeEnv),
      trustProxyHops: trustProxyHops(env, nodeEnv),
    },
    database: {
      uri: requireVar(env, 'MONGODB_URI'),
    },
    jwt: {
      secret: requireJwtSecret(env),
      expiresIn: optionalVar(env, 'JWT_EXPIRATION') ?? '15m',
    },
    smtp: {
      host: requireVar(env, 'SMTP_HOST'),
      port: parseInt(requireVar(env, 'SMTP_PORT'), 10),
      secure: optionalVar(env, 'SMTP_SECURE') === 'true',
      user: optionalVar(env, 'SMTP_USER') ?? '',
      pass: optionalVar(env, 'SMTP_PASS') ?? '',
      from: requireVar(env, 'SMTP_FROM'),
    },
    whatsapp: {
      apiBaseUrl: requireVar(env, 'WHATSAPP_API_BASE_URL'),
      apiKey: requireVar(env, 'WHATSAPP_API_KEY'),
      deliveryMode: (optionalVar(env, 'WHATSAPP_DELIVERY_MODE') ??
        'auto') as AppConfig['whatsapp']['deliveryMode'],
    },
    push: {
      expoApiUrl:
        optionalVar(env, 'EXPO_PUSH_API_URL') ??
        'https://exp.host/--/api/v2/push/send',
    },
    googleDrive: {
      clientEmail: requireVar(env, 'GOOGLE_DRIVE_CLIENT_EMAIL'),
      privateKey: requireVar(env, 'GOOGLE_DRIVE_PRIVATE_KEY'),
      rootFolderId: requireVar(env, 'GOOGLE_DRIVE_ROOT_FOLDER_ID'),
    },
    media: {
      uploadDir: optionalVar(env, 'UPLOAD_DIR'),
      appUrl:
        optionalVar(env, 'APP_URL') ?? optionalVar(env, 'RENDER_EXTERNAL_URL'),
      avatarStyle: optionalVar(env, 'MEDIA_AVATAR_STYLE') ?? 'avataaars',
      documentProvider:
        optionalVar(env, 'MEDIA_DOCUMENT_PROVIDER') === 'memory'
          ? 'memory'
          : 'google-drive',
      cloudinary: {
        cloudName: cloudinaryVar('CLOUDINARY_CLOUD_NAME'),
        apiKey: cloudinaryVar('CLOUDINARY_API_KEY'),
        apiSecret: cloudinaryVar('CLOUDINARY_API_SECRET'),
        folder: optionalVar(env, 'CLOUDINARY_FOLDER'),
      },
    },
    sentry: {
      dsn:
        optionalVar(env, 'SENTRY_DSN') ??
        optionalVar(env, 'SENTRY_BACKEND_DSN') ??
        optionalVar(env, 'SENTRY_SERVER_DSN'),
      environment: optionalVar(env, 'SENTRY_ENVIRONMENT') ?? nodeEnv,
      release:
        optionalVar(env, 'SENTRY_RELEASE') ??
        optionalVar(env, 'npm_package_version') ??
        '0.0.1',
    },
    retention: {
      rejectedApplicantDays: retentionDays(
        env,
        'REJECTED_APPLICANT_RETENTION_DAYS',
        180,
      ),
      deletedActivityDays: retentionDays(
        env,
        'DELETED_ACTIVITY_RETENTION_DAYS',
        365,
      ),
    },
  };
}
