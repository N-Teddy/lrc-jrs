import path from 'node:path';
import process from 'node:process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const host = process.env.TAURI_DEV_HOST;
const devPort = Number(process.env.TAURI_DEV_PORT) || 1420;

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Vite's mode is the source of truth for the webview build environment.
  // NODE_ENV is a compatibility define for dependencies that expect Node; it
  // is not an application configuration variable and should not be read from
  // the shell environment.
  const nodeEnv = mode === 'production' ? 'production' : 'development';

  return {
    define: {
      'process.env.NODE_ENV': JSON.stringify(nodeEnv),
      __DEV__: nodeEnv === 'development',
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@jrs/client-core': path.resolve(
          import.meta.dirname,
          '../../packages/client-core/src/index.ts',
        ),
        '@jrs/shared': path.resolve(
          import.meta.dirname,
          '../../packages/shared/src/index.ts',
        ),
      },
    },
    build: {
      sourcemap: false,
      cssMinify: true,
      rolldownOptions: {
        output: {
          minify:
            mode === 'production'
              ? { compress: { dropConsole: true, dropDebugger: true } }
              : false,
          legalComments: 'none',
        },
      },
    },

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // 2. tauri expects a fixed port, fail if that port is not available
    server: {
      port: devPort,
      strictPort: true,
      host: host || false,
      hmr: host
        ? {
            protocol: 'ws',
            host,
            port: devPort,
          }
        : {
            protocol: 'ws',
            host: 'localhost',
            port: devPort,
          },
      watch: {
        // 3. tell Vite to ignore watching `src-tauri`
        ignored: ['**/src-tauri/**'],
      },
    },
  };
});
