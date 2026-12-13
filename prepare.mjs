import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { discover } from './releases.mjs';
import { verifyLive } from './verify.mjs';

const plan = await discover({
  expected: process.env.EXPECTED_VERSION,
  isCurrent: process.argv.includes('--poll') ? verifyLive : undefined,
});
if (plan) {
  mkdirSync('furnish', { recursive: true });
  writeFileSync('furnish/site.json', JSON.stringify(plan));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${plan.versions[0].name}\n`);
  console.log('Preparing', plan.versions.map(v => v.name).join(', '));
}
