import { BaseScanner } from './base-scanner.js';
import { CATEGORIES, type ScanResult, type ScannerOptions } from '../types.js';
import { PATHS, exists, getDirectoryItems } from '../utils/index.js';

export class SystemLogsScanner extends BaseScanner {
  category = CATEGORIES['system-logs'];

  async scan(_options?: ScannerOptions): Promise<ScanResult> {
    const items = [];

    if (await exists(PATHS.userLogs)) {
      const userLogItems = await getDirectoryItems(PATHS.userLogs);
      items.push(...userLogItems);
    }

    // /var/log is a protected path: listing it promised space no clean could free
    return this.createResult(items);
  }
}







