import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// A second checkout on this Mac can use the original database without copying private files into the repo.
export function localDirectory(
  root = fileURLToPath(new URL('../', import.meta.url)),
  override = process.env.DATA_DIR,
) {
  if (override) return resolve(override);
  const pointer = join(root, '.studio-location');
  if (!existsSync(pointer)) return join(root, '.studio-data');
  const folder = resolve(root, readFileSync(pointer, 'utf8').trim());
  if (basename(folder) !== '.studio-data' || !existsSync(join(folder, 'studio.sqlite'))) {
    throw new Error(
      'Cannot find the original studio database. Check .studio-location or restore the private data folder before starting.',
    );
  }
  return folder;
}
