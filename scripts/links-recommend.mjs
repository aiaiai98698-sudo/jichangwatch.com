import fs from 'node:fs';
const nav = JSON.parse(fs.readFileSync('src/data/approved/navigation.json', 'utf8'));
const recs = nav.groups.flatMap((g) => g.items.map((it) => ({ from: it.href, recommendedTool: it.tool })));
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/LINK-RECOMMENDATIONS.json', JSON.stringify(recs, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'OK', count: recs.length }));
