import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkLinks, movedSections, rewriteFileLinks } from './links.mjs';
import { repository } from './releases.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'furnish-links-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'docs'));
  writeFileSync(join(dir, 'docs/index.html'), '<h2 id="start">Start</h2>');
  return dir;
}

test('check local files, fragments, version switches and images relative to the source page', t => {
  const dir = fixture(t);
  function check(link) {
    writeFileSync(join(dir, 'index.html'), link);
    checkLinks(dir, ['index.html', 'docs/index.html']);
  }
  check('<a href="/docs/#start">Docs</a><a href="https://example.org/">External</a>');
  assert.throws(() => check('<a href="docs/index.html#old">'), /missing section/);
  assert.throws(() => check('<option value="docs/old.html">'), /missing file/);
  assert.throws(() => check('<img src="logo.png">'), /missing file/);
});

test('relative links in included documents point to that release and preserve fragments', t => {
  const dir = fixture(t);
  writeFileSync(join(dir, 'docs/Caddyfile'), '');
  const rewrite = body => rewriteFileLinks(body, dir, 'v0.1.0', 'docs/README.md');
  const base = `https://github.com/${repository}/blob/v0.1.0/docs`;
  assert.equal(rewrite('[Config](Caddyfile)'), `[Config](${base}/Caddyfile)`);
  assert.equal(rewrite('[Guide](../docs/index.html#start)'), `[Guide](${base}/index.html#start)`);
  for (const link of ['[Web](https://example.org/)', '[Other](missing.md)', '[Section](#anchor)']) {
    assert.equal(rewrite(link), link);
  }
});

test('split guides forward both previous section IDs and current headings', () => {
  const child = { previous: 'admins', slug: 'policies', body: '<a id="rules"></a>\n\n## Device policy\n\n### Configure `autoInstall`' };
  assert.deepEqual(movedSections([child], 'admins'), {
    rules: 'policies.html#rules',
    'device-policy': 'policies.html#device-policy',
    'configure-autoinstall': 'policies.html#configure-autoinstall',
  });
  assert.deepEqual(movedSections([child], 'users'), {});
});
