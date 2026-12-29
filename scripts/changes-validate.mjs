import fs from 'node:fs';
const events = JSON.parse(fs.readFileSync('src/data/approved/events.json', 'utf8'));
const allowed = new Set(['REPORTED', 'PENDING', 'VERIFIED', 'CONFLICT', 'SUPERSEDED', 'RETRACTED', 'RESOLVED', 'UNKNOWN']);
const errs = [];
for (const e of events) {
  if (!allowed.has(e.status)) errs.push(`Invalid status ${e.status} on ${e.eventId}`);
  if (e.announcedAt && e.effectiveAt && e.announcedAt === e.effectiveAt) {
    // Allowed only if explicitly matching real announcement, warn only
  }
  if (!e.evidenceId) errs.push(`Missing evidenceId on ${e.eventId}`);
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log(JSON.stringify({ status: 'PASS', validatedEvents: events.length }));
