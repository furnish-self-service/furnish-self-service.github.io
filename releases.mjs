import { readFileSync } from 'node:fs';

export const repository = 'furnish-self-service/furnish';
const releaseTag = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function isStable(release) {
  return release.draft === false && release.prerelease === false && releaseTag.test(release.tag_name);
}

// Only GitHub's "latest" promotion selects the homepage. The release workflow
// publishes the assets before verifying the package channel and promoting them.
export function versionOf(release, expected) {
  if (!isStable(release)) throw new Error('Expected a published stable vX.Y.Z release');
  const version = release.tag_name.slice(1);
  if (expected && version !== expected) throw new Error(`Expected ${expected}, GitHub currently advertises ${version}`);
  return version;
}

const compare = new Intl.Collator('en', { numeric: true }).compare;

export function versionsFor(current, releases, pins) {
  const versions = new Map();
  for (const release of releases.filter(isStable)) {
    const name = versionOf(release);
    if (compare(name, current) <= 0) versions.set(name, { name, ref: release.tag_name });
  }
  versions.set(current, { name: current, ref: 'v' + current });
  // Editorial pins select a guide revision, never the promoted release or its assets.
  for (const pin of pins) {
    if (pin.name !== 'alpha' && compare(pin.name, current) <= 0) versions.set(pin.name, pin);
  }
  const ordered = [...versions.values()].sort((a, b) => compare(b.name, a.name));
  return [
    ...ordered.map(({ name, ref }) => ({ name, ref, label: name === current ? name + ' (stable)' : name })),
    ...pins.filter(pin => pin.name === 'alpha'),
  ];
}

async function github(path) {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const response = await fetch(`https://api.github.com/repos/${repository}/releases${path}`, { headers, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Reading releases${path} failed with HTTP ${response.status}`);
  return response.json();
}

export async function discover({ expected, isCurrent, request = github } = {}) {
  const stable = await request('/latest');
  const current = versionOf(stable, expected);
  if (isCurrent && await isCurrent(current)) return null;

  const history = [];
  for (let page = 1; ; page++) {
    const batch = await request(`?per_page=100&page=${page}`);
    history.push(...batch);
    if (batch.length < 100) break;
  }
  const pins = JSON.parse(readFileSync(new URL('versions.json', import.meta.url), 'utf8'));
  return { stable, versions: versionsFor(current, history, pins) };
}
