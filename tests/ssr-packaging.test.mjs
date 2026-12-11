import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import minimatch from 'minimatch';

async function filesIn(path) {
  const files = [];
  for (const entry of await fs.readdir(path, { withFileTypes: true })) {
    const name = `${path}/${entry.name}`;
    files.push(...entry.isDirectory() ? await filesIn(name) : [name]);
  }
  return files;
}

test('SSR deployment explicitly includes every runtime package used by the built renderer', async () => {
  const config = JSON.parse(await fs.readFile('vercel.json', 'utf8'));
  const includes = config.functions['api/ssr.ts'].includeFiles;
  assert.ok(includes.length <= 256, 'Vercel includeFiles pattern exceeds its schema limit');
  for (const file of await filesIn('dist/server')) {
    if (!file.endsWith('.js')) continue;
    const code = await fs.readFile(file, 'utf8');
    for (const match of code.matchAll(/(?:from\s*|import\s*\(\s*)["']([^"']+)["']/g)) {
      const spec = match[1];
      if (spec.startsWith('.') || spec.startsWith('node:')) continue;
      // Built SSR chunks can contain escaped source examples inside ordinary
      // strings. Only treat syntactically plausible bare specifiers as imports.
      if (!/^(?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(spec)) continue;
      const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
      assert.ok(minimatch(`node_modules/${name}/package.json`, includes), `Missing runtime package: ${name}`);
    }
  }
});

test('server and catalogue builds do not duplicate public images or video in functions', async () => {
  for (const dir of ['dist/server', 'dist/catalog']) {
    const files = await filesIn(dir);
    assert.equal(files.some(file => /\.(?:mp4|jpg|jpeg|png|webp|ico)$/i.test(file)), false, dir);
    let bytes = 0;
    for (const file of files) bytes += (await fs.stat(file)).size;
    assert.ok(bytes < 5_000_000, `${dir} unexpectedly exceeds 5 MB`);
  }
});
