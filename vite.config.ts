import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

interface BuildManifest {
  buildId: string;
  commitSha: string;
  builtAt: string;
  dataVersion: string;
  dataSyncedAt: string;
  recipeCount: number;
  githubRepo: string;
}

function resolveCommitSha(): string {
  const fromEnv = process.env.VITE_GIT_SHA || process.env.GITHUB_SHA;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim().slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

function readDataMeta() {
  try {
    const metaPath = path.resolve(__dirname, 'src/data/meta.json');
    const raw = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    return {
      dataVersion: String(raw.version || 'Global Season 1'),
      dataSyncedAt: String(raw.syncedAt || ''),
      recipeCount: Number(raw.recipeCount || 0),
    };
  } catch {
    return { dataVersion: 'Global Season 1', dataSyncedAt: '', recipeCount: 0 };
  }
}

function createBuildManifest(): BuildManifest {
  const commitSha = resolveCommitSha();
  const builtAt = new Date().toISOString();
  const meta = readDataMeta();
  const githubRepo = (process.env.VITE_GITHUB_REPO || process.env.GITHUB_REPOSITORY || '').trim();
  return {
    buildId: `${commitSha}-${builtAt}`,
    commitSha,
    builtAt,
    dataVersion: meta.dataVersion,
    dataSyncedAt: meta.dataSyncedAt,
    recipeCount: meta.recipeCount,
    githubRepo,
  };
}

function versionManifestPlugin(manifest: BuildManifest): Plugin {
  return {
    name: 'atreia-version-manifest',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(manifest, null, 2));
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(manifest, null, 2),
      });
    },
  };
}

const buildManifest = createBuildManifest();

export default defineConfig({
  plugins: [react(), tailwindcss(), versionManifestPlugin(buildManifest)],
  define: {
    __APP_BUILD_INFO__: JSON.stringify(buildManifest),
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
  },
});
