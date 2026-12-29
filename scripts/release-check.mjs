import { execSync } from 'node:child_process';

const steps = [
  'npm run data:validate',
  'npm run data:audit',
  'npm run changes:validate',
  'npm run changes:diff',
  'npm run research:recalculate',
  'npm run content:count',
  'npm run content:audit',
  'npm run links:audit',
  'npm run seo:audit',
  'npm run privacy:audit',
];

for (const cmd of steps) {
  console.log(`\n>>> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}
console.log('\nALL RELEASE CHECKS PASSED.');
