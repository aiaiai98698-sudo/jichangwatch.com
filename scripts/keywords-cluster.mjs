import fs from 'node:fs';
import readline from 'node:readline';

const stream = fs.createReadStream('private/reports/KEYWORD-MASTER.csv', 'utf8');
const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
let lineNum = 0;
const clusters = {};
for await (const line of rl) {
  lineNum++;
  if (lineNum === 1 || !line.trim()) continue;
  const m = line.match(/^"[^"]+","[^"]+","[^"]+","([^"]*)","([^"]*)","[^"]*","[^"]*","([^"]*)"/);
  if (!m) continue;
  const key = m[2] || m[1];
  if (!clusters[key]) clusters[key] = { clusterId: key, layer: m[1], primaryURL: m[3], count: 0 };
  clusters[key].count++;
}
fs.writeFileSync('private/reports/TOPIC-CLUSTERS.json', JSON.stringify(Object.values(clusters), null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'OK', clusterCount: Object.keys(clusters).length }));
