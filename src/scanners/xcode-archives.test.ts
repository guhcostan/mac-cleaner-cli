import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtemp, writeFile, mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { XcodeArchivesScanner } from './xcode-archives.js';
import * as paths from '../utils/paths.js';

describe('XcodeArchivesScanner', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await mkdtemp(join(tmpdir(), 'mac-cleaner-archives-test-'));
    vi.spyOn(paths, 'PATHS', 'get').mockReturnValue({ ...paths.PATHS, xcodeArchives: join(testDir, 'Archives') });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(testDir, { recursive: true, force: true });
  });

  it('is risky and requires reviewing each archive', () => {
    const { category } = new XcodeArchivesScanner();
    expect(category.safetyLevel).toBe('risky');
    expect(category.supportsFileSelection).toBe(true);
  });

  it('lists one item per archive, ignoring anything else', async () => {
    const root = join(testDir, 'Archives');
    for (const archive of ['2026-01-31/App.xcarchive', '2026-01-31/Other.xcarchive', 'Loose.xcarchive']) {
      await mkdir(join(root, archive), { recursive: true });
      await writeFile(join(root, archive, 'Info.plist'), 'data');
    }
    await writeFile(join(root, '2026-01-31', 'notes.txt'), 'keep');

    const result = await new XcodeArchivesScanner().scan();

    expect(result.items.map((i) => i.name).sort()).toEqual([
      '2026-01-31/App.xcarchive', '2026-01-31/Other.xcarchive', 'Loose.xcarchive',
    ]);
    expect(result.totalSize).toBe(12);
  });

  it('returns nothing without an Archives folder', async () => {
    expect((await new XcodeArchivesScanner().scan()).items).toEqual([]);
  });
});
