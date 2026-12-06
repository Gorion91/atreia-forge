import type { PersistedAppState } from '../domain/types';

/**
 * Persistence boundary for user profiles, presets, owned inventory, custom recipes,
 * recipe overrides, and market prices.
 *
 * Currently backed by LocalStorageAdapter for zero-dependency mini-PC Docker hosting.
 * To migrate to Firebase later, implement this interface with Firestore + Firebase Auth
 * (`FirestoreAdapter`) and swap the adapter instance in `src/storage/index.ts`.
 */
export interface StorageAdapter {
  readonly kind: 'localStorage' | 'firestore';
  load(): Promise<PersistedAppState | null>;
  save(state: PersistedAppState): Promise<void>;
  exportJson(state: PersistedAppState): string;
  importJson(rawJson: string): PersistedAppState;
}
