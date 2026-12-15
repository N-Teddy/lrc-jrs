import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopRoot = path.resolve(__dirname, '..');

const env = { ...process.env };
env.WEBKIT_DISABLE_DMABUF_RENDERER = '1';
env.WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS = '1';

if (process.platform === 'win32') {
  // MinGW / GCC paths (Windows-only machine setup)
  const mingwBin = 'D:\\mingw\\mingw64\\bin';
  const mingwLib = 'D:\\mingw\\mingw64\\lib';
  const mingwGccLib =
    'D:\\mingw\\mingw64\\lib\\gcc\\x86_64-w64-mingw32\\16.2.0';
  const cargoBin = path.join(os.homedir(), '.cargo', 'bin');

  if (env.JRS_CARGO_TARGET_DIR?.trim()) {
    env.CARGO_TARGET_DIR = path.resolve(env.JRS_CARGO_TARGET_DIR.trim());
  }

  const libPaths = [mingwGccLib, mingwLib].filter((p) => fs.existsSync(p));
  if (libPaths.length > 0) {
    env.LIBRARY_PATH = [...libPaths, env.LIBRARY_PATH]
      .filter(Boolean)
      .join(path.delimiter);
  }

  const extraPaths = [cargoBin, mingwBin].filter((p) => fs.existsSync(p));
  if (extraPaths.length > 0) {
    // Put D:\mingw\mingw64\bin ahead of PATH so genuine GNU GCC is used instead of LLVM-MinGW clang wrapper
    env.PATH = [...extraPaths, env.PATH].filter(Boolean).join(path.delimiter);
  }
}

const tauriCliScript = path.join(
  desktopRoot,
  'node_modules',
  '@tauri-apps',
  'cli',
  'tauri.js',
);

const args = process.argv.slice(2);
const isDevCommand = args[0] === 'dev';

async function findAvailablePort(startPort = 1420, attempts = 20) {
  for (let port = startPort; port < startPort + attempts; port += 1) {
    const isAvailable = await new Promise((resolve, reject) => {
      const server = net.createServer();

      server.once('error', (error) => {
        if (error.code === 'EADDRINUSE') {
          resolve(false);
        } else {
          reject(error);
        }
      });
      server.listen(port, 'localhost', () => {
        server.close(() => resolve(true));
      });
    });

    if (isAvailable) return port;
  }

  throw new Error(
    `No available development server port found between ${startPort} and ${startPort + attempts - 1}.`,
  );
}

if (!fs.existsSync(tauriCliScript)) {
  console.error(`Tauri CLI entry point not found: ${tauriCliScript}`);
  process.exit(1);
}

if (isDevCommand) {
  try {
    const devPort = await findAvailablePort();
    env.TAURI_DEV_PORT = String(devPort);
    args.push(
      '--config',
      JSON.stringify({ build: { devUrl: `http://localhost:${devPort}` } }),
    );

    if (devPort !== 1420) {
      console.warn(
        `Port 1420 is already in use; using port ${devPort} for this Tauri dev session.`,
      );
    }
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

const child = spawn(process.execPath, [tauriCliScript, ...args], {
  cwd: desktopRoot,
  stdio: 'inherit',
  env,
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});

child.on('error', (err) => {
  console.error('Failed to start tauri:', err);
  process.exit(1);
});
