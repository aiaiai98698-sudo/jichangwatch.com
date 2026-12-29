import fs from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));

const brands = readJson('src/data/approved/brands.json');
const promo = readJson('src/data/approved/promo.json');
const plans = readJson('src/data/approved/plans.json');
const offers = readJson('src/data/approved/offers.json');
const conflicts = readJson('src/data/approved/conflicts.json');
const clients = readJson('src/data/approved/clients.json');
const events = readJson('src/data/approved/events.json');
const nav = readJson('src/data/approved/navigation.json');

const errors = [];
const assert = (cond, msg) => { if (!cond) errors.push(msg); };

assert(brands.length === 79, `Expected 79 brands, got ${brands.length}`);
assert(new Set(brands.map((b) => b.brandId)).size === 79, 'Duplicate brandId found');
assert(new Set(brands.map((b) => b.slug)).size === 79, 'Duplicate brand slug found');
assert(promo.length === 34, `Expected 34 promo entries, got ${promo.length}`);
assert(brands.filter((b) => b.nonPromotional).length === 45, 'Expected 45 non-promotional brands');

for (const pr of promo) {
  const num = parseInt(pr.brandId.split('-')[1], 10);
  assert(num >= 1 && num <= 34, `Promo leakage detected for ${pr.brandId}`);
  assert(typeof pr.promoUrl === 'string' && pr.promoUrl.startsWith('http'), `Invalid promoUrl for ${pr.brandId}`);
}

const brandIds = new Set(brands.map((b) => b.brandId));
const planIds = new Set(plans.map((p) => p.planId));
assert(plans.length === 560, `Expected 560 plans, got ${plans.length}`);
assert(planIds.size === 560, 'Duplicate planId found');
for (const p of plans) assert(brandIds.has(p.brandId), `Orphan plan ${p.planId}`);
assert(offers.length === 716, `Expected 716 offers, got ${offers.length}`);
for (const o of offers) assert(planIds.has(o.planId), `Orphan offer ${o.offerId}`);
assert(clients.length === 28, `Expected 28 clients, got ${clients.length}`);
assert(conflicts.some((c) => c.planId === 'JC-030-P11' && c.status === 'CONFLICT'), 'Missing JC-030-P11 conflict');
assert(events.length >= 1, 'Expected at least 1 event');
const navItems = nav.groups.flatMap((g) => g.items);
assert(navItems.length === 24, `Expected 24 nav items, got ${navItems.length}`);

if (errors.length > 0) {
  console.error('DATA VALIDATION FAILED:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(JSON.stringify({
  status: 'PASS',
  brands: brands.length,
  promo: promo.length,
  neutral: 45,
  plans: plans.length,
  offers: offers.length,
  conflicts: conflicts.length,
  clients: clients.length,
  events: events.length,
  navItems: navItems.length,
}, null, 2));
