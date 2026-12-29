import fs from 'node:fs';
const events = JSON.parse(fs.readFileSync('src/data/approved/events.json', 'utf8'));
const impact = events.map((e) => ({
  eventId: e.eventId,
  brandId: e.brandId,
  status: e.status,
  affectedPlansCount: e.affectedPlans.length,
  affectedAudience: e.affectedAudience,
  pagesToReview: [`/events/${e.slug}/`, `/status/`, `/tools/change-check/`],
}));
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/CHANGES-IMPACT.json', JSON.stringify(impact, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'OK', eventsAnalyzed: impact.length }));
