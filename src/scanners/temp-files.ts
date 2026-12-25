import { BaseScanner } from './base-scanner.js';
import { CATEGORIES, type CleanableItem, type ScanResult, type ScannerOptions } from '../types.js';
import { PATHS, exists, getDirectoryItems, debugError } from '../utils/index.js';
import { lstat, readdir } from 'fs/promises';
import { join } from 'path';

const DEFAULT_MIN_AGE_HOURS = 24;

/**
 * True when the path, or anything inside it, changed after `cutoff`. A folder's
 * own mtime ignores writes to files deeper down, so the contents are checked too.
 * Whatever cannot be inspected counts as in use.
 */
async function changedSince(path: string, cutoff: number): Promise<boolean> {
  try {
    const stats = await lstat(path);
    if (stats.mtime.getTime() > cutoff) return true;
    if (!stats.isDirectory()) return false;
    for (const entry of await readdir(path)) {
      if (await changedSince(join(path, entry), cutoff)) return true;
    }
    return false;
  } catch (error) {
    debugError(`temp-files age (${path})`, error);
    return true;
  }
}

export class TempFilesScanner extends BaseScanner {
  category = CATEGORIES['temp-files'];

  async scan(options?: ScannerOptions): Promise<ScanResult> {
    const items: CleanableItem[] = [];

    if (await exists(PATHS.tmp)) {
      const tmpItems = await getDirectoryItems(PATHS.tmp);
      items.push(...tmpItems);
    }

    if (await exists(PATHS.varFolders)) {
      try {
        const varFolderItems = await this.scanVarFolders();
        items.push(...varFolderItems);
      } catch (error) {
        // May not have permission
        debugError('temp-files var folders', error);
      }
    }

    const minAgeHours = options?.tempFilesMinAgeHours ?? DEFAULT_MIN_AGE_HOURS;
    if (minAgeHours <= 0) return this.createResult(items);

    const cutoff = Date.now() - minAgeHours * 60 * 60 * 1000;
    const stale: CleanableItem[] = [];
    for (const item of items) {
      if (!(await changedSince(item.path, cutoff))) stale.push(item);
    }
    return this.createResult(stale);
  }

  private async scanVarFolders() {
    const items = [];

    try {
      const level1 = await readdir(PATHS.varFolders);
      for (const dir1 of level1) {
        const path1 = join(PATHS.varFolders, dir1);
        try {
          const level2 = await readdir(path1);
          for (const dir2 of level2) {
            const tempPath = join(path1, dir2, 'T');
            if (await exists(tempPath)) {
              const tempItems = await getDirectoryItems(tempPath);
              items.push(...tempItems);
            }
          }
        } catch (error) {
          debugError(`temp-files (${dir1})`, error);
          continue;
        }
      }
    } catch (error) {
      debugError('temp-files scan', error);
    }

    return items;
  }
}







