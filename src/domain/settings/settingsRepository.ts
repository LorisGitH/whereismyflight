import type { Settings } from './settings.ts';

/** Where the Settings are kept. Implemented by the storage layer. */
export interface SettingsRepository {
  /** The saved Settings, or DEFAULT_SETTINGS on a fresh installation. */
  load(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
}
