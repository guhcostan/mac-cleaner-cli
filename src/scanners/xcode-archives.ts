import { readdir } from 'fs/promises';
import { join } from 'path';
import { BaseScanner } from './base-scanner.js';
import { CATEGORIES, type CleanableItem, type ScanResult, type ScannerOptions } from '../types.js';
import { PATHS, exists, getDirectoryItems } from '../utils/index.js';

/**
 * Archives are not cache: they hold the exact builds sent to users and the dSYMs
 * needed to symbolicate their crashes, and cannot be regenerated. They live in
 * their own risky category so no bulk or unattended clean can take them.
 */
export class XcodeArchivesScanner extends BaseScanner {
  category = CATEGORIES['xcode-archives'];

  async scan(_options?: ScannerOptions): Promise<ScanResult> {
    const items: CleanableItem[] = [];

    if (await exists(PATHS.xcodeArchives)) {
      const isArchive = (item: CleanableItem) => item.name.endsWith('.xcarchive');
      items.push(...(await getDirectoryItems(PATHS.xcodeArchives)).filter(isArchive));

      // Xcode groups archives in one folder per day (Archives/2026-01-31/App.xcarchive)
      const entries = await readdir(PATHS.xcodeArchives, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.endsWith('.xcarchive')) continue;
        const archives = (await getDirectoryItems(join(PATHS.xcodeArchives, entry.name))).filter(isArchive);
        items.push(...archives.map((item) => ({ ...item, name: `${entry.name}/${item.name}` })));
      }
    }

    return this.createResult(items);
  }
}
