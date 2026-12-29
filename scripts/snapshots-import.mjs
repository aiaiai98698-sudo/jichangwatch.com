import fs from 'node:fs';
import path from 'node:path';

const snapsPath = path.resolve('private/snapshots/snapshots.json');
fs.mkdirSync(path.dirname(snapsPath), { recursive: true });
const existing = fs.existsSync(snapsPath) ? JSON.parse(fs.readFileSync(snapsPath, 'utf8')) : [];
const offers = JSON.parse(fs.readFileSync(path.resolve('src/data/approved/offers.json'), 'utf8'));
const seen = new Set(existing.map((s) => s.snapshotId));
let added = 0;
for (const o of offers) {
  const sid = `SNP-20261227-${o.offerId}`;
  if (seen.has(sid)) continue;
  seen.add(sid);
  existing.push({ snapshotId: sid, offerId: o.offerId, planId: o.planId, brandId: o.brandId, observedAt: '2026-12-27', currency: o.currency, amount: o.amount, billingPeriod: o.billingPeriod });
  added++;
}
fs.writeFileSync(snapsPath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'OK', totalSnapshots: existing.length, added, idempotentSkipped: offers.length - added }));
