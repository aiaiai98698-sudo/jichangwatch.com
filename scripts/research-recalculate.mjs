import fs from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const offers = readJson('src/data/approved/offers.json');
const plans = readJson('src/data/approved/plans.json');

const byPlan = new Map();
for (const o of offers) {
  if (!byPlan.has(o.planId)) byPlan.set(o.planId, new Set());
  byPlan.get(o.planId).add(o.billingPeriod);
}
const dist = new Map();
let multiBrands = new Set();
let multiCount = 0;
for (const [pid, set] of byPlan.entries()) {
  const k = set.size;
  dist.set(k, (dist.get(k) || 0) + 1);
  if (k >= 2) {
    multiCount++;
    multiBrands.add(pid.split('-P')[0]);
  }
}
const sorted = [...dist.entries()].sort((a, b) => a[0] - b[0]);
console.log(JSON.stringify({
  status: 'OK',
  totalPlans: plans.length,
  plansWithBranches: byPlan.size,
  plansWithoutBranches: plans.length - byPlan.size,
  distribution: Object.fromEntries(sorted),
  multiPeriodPlans: multiCount,
  multiPeriodPct: Math.round((multiCount / byPlan.size) * 10000) / 100,
  multiPeriodBrands: multiBrands.size,
}, null, 2));
