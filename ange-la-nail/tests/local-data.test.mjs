import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localDirectory } from '../server/local-data.mjs';

test('The Mac launcher and maintenance commands share one local data folder and fail closed if moved', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-location-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, 'original', '.studio-data');
  const copy = join(dir, 'Desktop copy');
  mkdirSync(source, { recursive: true });
  mkdirSync(copy);
  assert.equal(localDirectory(copy, ''), join(copy, '.studio-data'));
  writeFileSync(join(copy, '.studio-location'), '../original/.studio-data\n');
  assert.throws(() => localDirectory(copy, ''), /original studio database/);
  writeFileSync(join(source, 'studio.sqlite'), '');
  assert.equal(localDirectory(copy, ''), source);
  assert.equal(localDirectory(copy, dir), dir);
  writeFileSync(join(copy, '.studio-location'), '../original');
  assert.throws(() => localDirectory(copy, ''), /original studio database/);
});
