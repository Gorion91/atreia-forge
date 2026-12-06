/// <reference types="vite/client" />

export interface AppBuildInfo {
  buildId: string;
  commitSha: string;
  builtAt: string;
  dataVersion: string;
  dataSyncedAt: string;
  recipeCount: number;
  githubRepo: string;
}

declare global {
  const __APP_BUILD_INFO__: AppBuildInfo;
}
