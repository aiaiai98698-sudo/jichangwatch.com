import fs from 'node:fs';
const data = JSON.parse(fs.readFileSync('private/reports/SERP-SNAPSHOTS.json', 'utf8'));
console.log(JSON.stringify({
  status: 'OK',
  validMarketSnapshots: data.validMarketRankSnapshots,
  diffStatus: data.validMarketRankSnapshots < 2 ? 'NOT_ENOUGH_SNAPSHOTS' : 'READY',
  note: '缺少两期同市场/同设备/同语言完整快照，不计算虚假排名升降。',
}, null, 2));
