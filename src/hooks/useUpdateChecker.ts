import { useCallback, useEffect, useState } from 'react';
import type { AppBuildInfo } from '../vite-env';

export interface UpdateStatus {
  current: AppBuildInfo;
  serverUpdateAvailable: boolean;
  serverVersion: AppBuildInfo | null;
  githubAheadCommit: { sha: string; date: string; message: string } | null;
  checking: boolean;
  lastCheckedAt: string | null;
}

const POLL_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

function getCurrentBuildInfo(): AppBuildInfo {
  if (typeof __APP_BUILD_INFO__ !== 'undefined') {
    return __APP_BUILD_INFO__;
  }
  return {
    buildId: 'dev',
    commitSha: 'dev',
    builtAt: new Date().toISOString(),
    dataVersion: 'Global Season 1',
    dataSyncedAt: '',
    recipeCount: 0,
    githubRepo: '',
  };
}

/**
 * Checks `/version.json` (served with Cache-Control: no-store by both Nginx Docker and Firebase Hosting)
 * to detect when a newer container or Firebase deploy is live, and optionally checks GitHub `main`
 * when `githubRepo` is configured at build time.
 */
export function useUpdateChecker() {
  const current = getCurrentBuildInfo();
  const [status, setStatus] = useState<UpdateStatus>({
    current,
    serverUpdateAvailable: false,
    serverVersion: null,
    githubAheadCommit: null,
    checking: false,
    lastCheckedAt: null,
  });

  const checkForUpdates = useCallback(async (includeGithub = false) => {
    setStatus((prev) => ({ ...prev, checking: true }));
    let serverVersion: AppBuildInfo | null = null;
    let serverUpdateAvailable = false;
    let githubAheadCommit: { sha: string; date: string; message: string } | null = null;

    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const remote = (await res.json()) as AppBuildInfo;
        serverVersion = remote;
        if (remote.buildId && current.buildId && remote.buildId !== current.buildId) {
          serverUpdateAvailable = true;
        }
      }
    } catch {
      // Offline / local dev without network — silently ignore
    }

    const repo = serverVersion?.githubRepo || current.githubRepo;
    if (includeGithub && repo && current.commitSha && current.commitSha !== 'local' && current.commitSha !== 'dev') {
      try {
        const ghRes = await fetch(`https://api.github.com/repos/${repo}/commits/main`, {
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (ghRes.ok) {
          const data = (await ghRes.json()) as {
            sha?: string;
            commit?: { message?: string; committer?: { date?: string } };
          };
          const remoteShort = (data.sha || '').slice(0, 7);
          if (remoteShort && !remoteShort.startsWith(current.commitSha) && !current.commitSha.startsWith(remoteShort)) {
            githubAheadCommit = {
              sha: remoteShort,
              date: data.commit?.committer?.date || '',
              message: (data.commit?.message || '').split('\n')[0],
            };
          }
        }
      } catch {
        // GitHub rate limit or offline — silently ignore
      }
    }

    setStatus({
      current,
      serverUpdateAvailable,
      serverVersion,
      githubAheadCommit,
      checking: false,
      lastCheckedAt: new Date().toISOString(),
    });
  }, [current]);

  useEffect(() => {
    // Silent check shortly after load and periodically + on tab focus
    const initialTimer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 4000);

    const interval = window.setInterval(() => {
      void checkForUpdates(false);
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkForUpdates]);

  return {
    status,
    checkForUpdates,
    reloadNow: () => window.location.reload(),
  };
}
