import { getDb } from '@/database/db';
import { DEFAULT_PLATFORM_SETTINGS } from '@/services/adminPermissions';
import { PlatformSettings } from '@/types';
import { safeJsonParse } from '@/utils/format';

export function loadPlatformSettings(db = getDb()): PlatformSettings {
  try {
    const row = db
      .prepare("SELECT setting_value FROM platform_settings WHERE id = 'main'")
      .get() as { setting_value: string } | undefined;
    if (!row) return DEFAULT_PLATFORM_SETTINGS;
    const parsed = safeJsonParse<Partial<PlatformSettings>>(row.setting_value, {});
    return { ...DEFAULT_PLATFORM_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}
