import { repository } from './releases.mjs';

export function verifyPages(version, home, redirect, guide) {
  const release = `https://github.com/${repository}/releases`;
  const badge = `href="${release}/tag/v${version}">Version ${version}</a>`;
  if (!home.includes(badge)) throw new Error(`Missing stable badge for ${version}`);
  const downloads = [...home.matchAll(/href="([^"]+\/releases\/download\/[^"]+)"/g)].map(match => match[1]);
  if (!downloads.length || downloads.some(url => !url.startsWith(`${release}/download/v${version}/`))) {
    throw new Error(`Missing or inconsistent downloads for ${version}`);
  }
  if (!redirect.includes(`url=${version}/index.html`) || !guide.includes(`selected>${version} (stable)</option>`)) {
    throw new Error(`Default documentation does not select ${version}`);
  }
}

async function read(path) {
  const response = await fetch('https://furnish-self-service.github.io/' + path, {
    signal: AbortSignal.timeout(15000), cache: 'no-store',
  });
  if (!response.ok) throw new Error(`/${path} returned HTTP ${response.status}`);
  return response.text();
}

export async function verifyLive(version, attempts = 1) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const pages = await Promise.all(['', 'docs/', `docs/${version}/index.html`].map(read));
      verifyPages(version, ...pages);
      console.log(`Verified the homepage, downloads and default docs for ${version}`);
      return true;
    } catch (error) {
      console.warn(error.message);
      if (i < attempts) await new Promise(resolve => setTimeout(resolve, 15000));
    }
  }
  return false;
}
