import { DEFAULT_SETTINGS } from '../domain/settings/settings';
import type { SettingsRepository } from '../domain/settings/settingsRepository';
import { SETTINGS_KEY, type Database } from './database';

export function createDexieSettingsRepository(
  database: Database,
): SettingsRepository {
  return {
    async load() {
      const record = await database.settings.get(SETTINGS_KEY);
      // Defaults first, so a setting added in a later version has a value.
      return { ...DEFAULT_SETTINGS, ...record?.settings };
    },
    async save(settings) {
      await database.settings.put({ id: SETTINGS_KEY, settings });
    },
  };
}
