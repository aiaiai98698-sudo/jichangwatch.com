import fs from 'node:fs';
import readline from 'node:readline';

const stream = fs.createReadStream('private/reports/KEYWORD-MASTER.csv', 'utf8');
const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

let lineNum = 0;
let normIdx = -1;
const seen = new Set();
let dupes = 0;
let fakeVol = 0;

for await (const line of rl) {
  lineNum++;
  if (lineNum === 1) {
    const h = line.split(',');
    normIdx = h.indexOf('normalizedKeyword');
    continue;
  }
  if (!line.trim()) continue;
  const cols = line.split('","').map((s) => s.replace(/^"|"$/g, ''));
  const norm = cols[normIdx] || '';
  if (seen.has(norm)) dupes++;
  seen.add(norm);
  // Check trailing empty metrics
  if (/,[^,\s]/.test(line.split('",').slice(-1)[0] || '')) fakeVol++;
}

const layersCsv = fs.readFileSync('private/reports/KEYWORD-LAYER-COVERAGE.csv', 'utf8').trim().split('\n').slice(1);
const stratCsv = fs.readFileSync('private/reports/STRATEGIC-TERM-COVERAGE.csv', 'utf8').trim().split('\n').slice(1);
const failedLayers = layersCsv.filter((l) => !l.endsWith(',PASS'));
const failedStrat = stratCsv.filter((l) => !l.endsWith(',PASS'));

const ok = dupes === 0 && fakeVol === 0 && failedLayers.length === 0 && failedStrat.length === 0;
console.log(JSON.stringify({
  status: ok ? 'PASS' : 'FAIL',
  totalKeywords: lineNum - 1,
  duplicates: dupes,
  unverifiedMetricsNonNull: fakeVol,
  layersPassed: `${layersCsv.length - failedLayers.length}/${layersCsv.length}`,
  strategicTermsPassed: `${stratCsv.length - failedStrat.length}/${stratCsv.length}`,
}, null, 2));
if (!ok) process.exit(1);
