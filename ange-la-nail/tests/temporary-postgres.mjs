// A fresh, loopback-only instance with a generated password. Never reads DATABASE_URL.
import { spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';

async function freePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

export async function temporaryPostgres() {
  const port = await freePort();
  const folder = mkdtempDisposableSync(join(tmpdir(), 'studio-pg-'));
  const data = join(folder.path, 'data');
  const password = randomBytes(24).toString('hex');
  const passwordPath = join(folder.path, 'bootstrap');
  writeFileSync(passwordPath, password + '\n', { mode: 0o600 });
  function run(program, args) {
    const result = spawnSync(program, args, {
      encoding: 'utf8',
      timeout: 26000,
      env: { ...process.env, LC_ALL: 'C' },
    });
    if (result.error || result.status !== 0)
      throw new Error(
        program +
          ' failed. Check local PostgreSQL tools. ' +
          (result.stderr || result.error?.message || '').slice(0, 360),
      );
  }
  try {
    run('initdb', [
      '-D',
      data,
      '--no-locale',
      '--encoding=UTF8',
      '--username=studio_test',
      '--auth-local=trust',
      '--auth-host=scram-sha-256',
      '--pwfile=' + passwordPath,
    ]);
    run('pg_ctl', [
      '-D',
      data,
      '-l',
      join(folder.path, 'server.log'),
      '-o',
      `-h 127.0.0.1 -p ${port} -c unix_socket_directories=''`,
      '-t',
      '16',
      '-w',
      'start',
    ]);
  } catch (err) {
    folder.remove();
    throw err;
  }
  return {
    url: 'postgres://studio_test:' + password + '@127.0.0.1:' + port + '/postgres',
    directory: folder.path,
    stop() {
      run('pg_ctl', ['-D', data, '-w', '-m', 'fast', 'stop']);
      folder.remove();
    },
  };
}
