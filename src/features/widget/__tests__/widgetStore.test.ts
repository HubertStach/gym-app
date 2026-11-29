import type { WidgetSnapshot } from '@/domain/widgetSnapshot';

import { readSnapshot, writeSnapshot } from '../widgetStore';

// in-memory stand-in for the document-directory file
const mockFiles = new Map<string, string>();
jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  File: class {
    path: string;
    constructor(dir: string, name: string) {
      this.path = `${dir}/${name}`;
    }
    get exists() {
      return mockFiles.has(this.path);
    }
    create() {
      mockFiles.set(this.path, '');
    }
    async write(text: string) {
      mockFiles.set(this.path, text);
    }
    async text() {
      return mockFiles.get(this.path) ?? '';
    }
  },
}));

const snap: WidgetSnapshot = {
  v: 1,
  generatedAt: 1,
  days: [{ date: '2026-12-02', plans: [] }],
  activeSession: null,
  week: { done: 0, planned: 0 },
  lastWorkout: null,
};

beforeEach(() => mockFiles.clear());

test('write then read round-trips', async () => {
  await writeSnapshot(snap);
  await writeSnapshot({ ...snap, generatedAt: 2 }); // overwrite
  expect(await readSnapshot()).toEqual({ ...snap, generatedAt: 2 });
});

test('missing, corrupt or foreign-version file → null (never throws)', async () => {
  expect(await readSnapshot()).toBeNull();
  mockFiles.set('doc/widget-snapshot.json', '{not json');
  expect(await readSnapshot()).toBeNull();
  mockFiles.set('doc/widget-snapshot.json', JSON.stringify({ v: 2, days: [] }));
  expect(await readSnapshot()).toBeNull();
});
