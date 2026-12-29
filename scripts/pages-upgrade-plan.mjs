import fs from 'node:fs';
const queue = [
  ['P0', '/research/change-impact/', '待接入连续多期授权快照后计算变化趋势比例', 'BLOCKED_WAITING_SNAPSHOTS'],
  ['P0', '/speedtest/', '待取得授权测速环境后采集晚高峰与白天实测样本', 'BLOCKED_NO_AUTH_PROBING'],
  ['P1', '/brands/huanqiuti/', '待复核 JC-030-P11 650GB vs 1000GB 冲突', 'WAITING_SOURCE_CLARIFICATION'],
  ['P1', '/brands/ermaoyun/', '待核实运营起始年 2022 vs 2023', 'WAITING_SOURCE_CLARIFICATION'],
  ['P2', '/changes/plans/', '已达万字支柱要求，后续随多期快照追加真实变更案例', 'MONITORING'],
];
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/PAGE-UPGRADE-QUEUE.csv', ['priority,url,action,status', ...queue.map((r) => r.map((x) => `"${x}"`).join(','))].join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ status: 'OK', queuedItems: queue.length }));
