import test from 'node:test';
import assert from 'node:assert/strict';
import { discover, versionOf, versionsFor, repository } from './releases.mjs';
import { verifyPages } from './verify.mjs';

const release = (tag_name, fields = {}) => ({ tag_name, draft: false, prerelease: false, ...fields });

test('only a promoted, stable vX.Y.Z tag can become the default', () => {
  for (const invalid of [
    release('v1.0.0', { draft: true }), release('v1.0.0', { prerelease: true }),
    release('v1.0.0-alpha.5'), release('main'), release('v1.0.0/../main'), release('v01.0.0'),
  ]) assert.throws(() => versionOf(invalid));
  assert.throws(() => versionOf(release('v0.4.0'), '0.5.0'), /Expected 0.5.0/);
});

test('promotion preserves the full archive and pins, ignoring higher staged releases', () => {
  const versions = versionsFor('0.12.0', [
    release('v0.9.0'), release('v0.10.0'), release('v0.9.0'), release('v0.13.0'),
    release('v0.11.0', { draft: true }), release('v0.11.1', { prerelease: true }),
    release('v0.12.0-alpha.1'), release('v0.2.0'),
  ], [{ name: '0.2.0', ref: 'editorial' }, { name: 'alpha', ref: 'main' }]);
  assert.deepEqual(versions.map(v => v.name), ['0.12.0', '0.10.0', '0.9.0', '0.2.0', 'alpha']);
  assert.equal(versions[0].label, '0.12.0 (stable)');
  assert.equal(versions[0].ref, 'v0.12.0');
  assert.equal(versions[3].ref, 'editorial');
});

test('a current site skips history, a stale site reads every page', async () => {
  const calls = [];
  const request = async path => {
    calls.push(path);
    if (path === '/latest') return release('v0.5.0');
    if (path.endsWith('page=1')) return Array(100).fill(release('v0.5.0-alpha.1'));
    return [release('v0.4.0')];
  };
  assert.equal(await discover({ request, isCurrent: v => v === '0.5.0' }), null);
  assert.deepEqual(calls, ['/latest']);
  const plan = await discover({ request, isCurrent: () => false });
  assert.equal(plan.versions[1].name, '0.4.0');
  assert.equal(calls.at(-1), '?per_page=100&page=2');
  await assert.rejects(discover({ request: async () => { throw new Error('API unavailable'); } }), /API unavailable/);
});

test('verification detects a stale badge, installer, redirect or selected guide', () => {
  const base = `https://github.com/${repository}/releases`;
  const pages = [
    `<a href="${base}/tag/v0.5.0">Version 0.5.0</a><a href="${base}/download/v0.5.0/example.zip">`,
    '<meta content="0; url=0.5.0/index.html">',
    '<option selected>0.5.0 (stable)</option>',
  ];
  verifyPages('0.5.0', ...pages);
  for (const [i, text] of [[0, 'Version 0.5.0'], [0, 'download/v0.5.0'], [1, '0.5.0'], [2, '0.5.0']]) {
    const stale = [...pages];
    stale[i] = stale[i].replace(text, 'old');
    assert.throws(() => verifyPages('0.5.0', ...stale));
  }
});

test('a documentation revision can update the current guides without pinning the next release', () => {
  const pins = [{ name: '0.4.0', ref: 'reviewed-commit' }];
  const current = versionsFor('0.4.0', [], pins);
  assert.deepEqual(current[0], { name: '0.4.0', ref: 'reviewed-commit', label: '0.4.0 (stable)' });
  const next = versionsFor('0.5.0', [], pins);
  assert.deepEqual(next[0], { name: '0.5.0', ref: 'v0.5.0', label: '0.5.0 (stable)' });
  assert.equal(next[1].ref, 'reviewed-commit');
});
