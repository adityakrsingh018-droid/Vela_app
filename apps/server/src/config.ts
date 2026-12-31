import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const AI_MODELS = {
  text: 'gemini-helium',
  transcribe: 'gemini-transcribe-1',
  image: 'gemini-nano-banana-2.1',
} as const;

export interface ServerConfig {
  port: number;
  corsOrigin: string | string[];
  databaseMode: 'sqlite' | 'postgres';
  sqlitePath: string;
  uploadsDir: string;
  geminiApiKey: string | undefined;
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const modeEnv = (process.env.DATABASE_MODE ?? 'sqlite').toLowerCase();
  const databaseMode: 'sqlite' | 'postgres' = modeEnv === 'postgres' ? 'postgres' : 'sqlite';

  const rawOrigin = process.env.CORS_ORIGIN ?? '*';
  const corsOrigin =
    rawOrigin === '*'
      ? '*'
      : rawOrigin
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  const sqlitePath =
    overrides.sqlitePath ??
    path.resolve(process.cwd(), process.env.SQLITE_PATH ?? './data/vela.sqlite');

  const uploadsDir =
    overrides.uploadsDir ??
    (sqlitePath === ':memory:'
      ? path.resolve(process.cwd(), './data/uploads')
      : path.resolve(path.dirname(sqlitePath), 'uploads'));

  return {
    port: overrides.port ?? Number(process.env.PORT ?? 4000),
    corsOrigin: overrides.corsOrigin ?? corsOrigin,
    databaseMode: overrides.databaseMode ?? databaseMode,
    sqlitePath,
    uploadsDir,
    geminiApiKey: overrides.geminiApiKey ?? (process.env.GEMINI_API_KEY?.trim() || undefined),
  };
}
