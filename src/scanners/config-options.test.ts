import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtemp, writeFile, mkdir, rm, utimes } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { DownloadsScanner } from './downloads.js';
import { LargeFilesScanner } from './large-files.js';
import * as paths from '../utils/paths.js';

const { config } = vi.hoisted(() => ({ config: {} as { downloadsDaysOld?: number; largeFilesMinSize?: number } }));
vi.mock('../utils/config.js', async (original) => ({
  ...await original<typeof import('../utils/config.js')>(),
  loadConfig: async () => config,
}));

describe('scanner settings from ~/.maccleanerrc', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await mkdtemp(join(tmpdir(), 'mac-cleaner-config-test-'));
    const downloads = join(testDir, 'Downloads');
    await mkdir(downloads);
    const file = join(downloads, 'old.zip');
    await writeFile(file, 'x'.repeat(1000));
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    await utimes(file, sixtyDaysAgo, sixtyDaysAgo);
    vi.spyOn(paths, 'PATHS', 'get').mockReturnValue({ ...paths.PATHS, downloads, documents: join(testDir, 'none') });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(testDir, { recursive: true, force: true });
  });

  it('honours downloadsDaysOld', async () => {
    config.downloadsDaysOld = 365;
    expect((await new DownloadsScanner().scan()).items).toHaveLength(0);
    config.downloadsDaysOld = 45;
    expect((await new DownloadsScanner().scan()).items).toHaveLength(1);
  });

  it('honours largeFilesMinSize', async () => {
    config.largeFilesMinSize = 2000;
    expect((await new LargeFilesScanner().scan()).items).toHaveLength(0);
    config.largeFilesMinSize = 500;
    expect((await new LargeFilesScanner().scan()).items).toHaveLength(1);
  });
});
