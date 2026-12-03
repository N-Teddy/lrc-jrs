export const APP_CONFIG_KEY = 'app_config';

export type AppConfig = {
  app: {
    port: number;
    nodeEnv: 'development' | 'production' | 'test';
    apiPrefix: string;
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
  };
  googleDrive: {
    clientEmail: string | null;
    privateKey: string | null;
    rootFolderId: string | null;
  };
  media: {
    storageDriver: 'local' | 'cloudinary';
    uploadDir: string | null;
    appUrl: string | null;
    avatarStyle: string;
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
  seeds: {
    defaultPassword: string;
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

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): AppConfig {
  const nodeEnv = (optionalVar(env, 'NODE_ENV') ??
    'development') as AppConfig['app']['nodeEnv'];

  return {
    app: {
      port: parseInt(optionalVar(env, 'PORT') ?? '3000', 10),
      nodeEnv,
      apiPrefix: optionalVar(env, 'API_PREFIX') ?? 'api',
    },
    database: {
      uri: requireVar(env, 'MONGODB_URI'),
    },
    jwt: {
      secret: requireVar(env, 'JWT_SECRET'),
      expiresIn: optionalVar(env, 'JWT_EXPIRATION') ?? '7d',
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
    },
    googleDrive: {
      clientEmail: optionalVar(env, 'GOOGLE_DRIVE_CLIENT_EMAIL'),
      privateKey: optionalVar(env, 'GOOGLE_DRIVE_PRIVATE_KEY'),
      rootFolderId: optionalVar(env, 'GOOGLE_DRIVE_ROOT_FOLDER_ID'),
    },
    media: {
      storageDriver: (optionalVar(env, 'MEDIA_STORAGE_DRIVER') ??
        (nodeEnv === 'production' ? 'cloudinary' : 'local')) as
        | 'local'
        | 'cloudinary',
      uploadDir: optionalVar(env, 'UPLOAD_DIR'),
      appUrl:
        optionalVar(env, 'APP_URL') ?? optionalVar(env, 'RENDER_EXTERNAL_URL'),
      avatarStyle: optionalVar(env, 'MEDIA_AVATAR_STYLE') ?? 'avataaars',
      cloudinary: {
        cloudName: optionalVar(env, 'CLOUDINARY_CLOUD_NAME'),
        apiKey: optionalVar(env, 'CLOUDINARY_API_KEY'),
        apiSecret: optionalVar(env, 'CLOUDINARY_API_SECRET'),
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
    seeds: {
      defaultPassword:
        optionalVar(env, 'SEED_DEFAULT_PASSWORD') ?? 'ChangeMe123!',
    },
  };
}
