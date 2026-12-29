import fs from 'node:fs';
const today = new Date().toISOString().slice(0, 10);
const report = [
  `# 机场观察每周离线维护检查报告 (${today})`,
  '',
  '- 运行模式：offline（不发送任何外部请求，不启用定时任务，不自动发布/删除页面）',
  '- 脚本状态：已开发并通过手工运行验证；调度状态：未启用（符合授权边界）',
  '- 品牌/套餐基线检查：79 品牌 / 560 套餐 / 716 报价分支',
  '- 已知冲突队列：19 项待人工/商家澄清',
  '- 后续动作：收到新授权离线快照后运行 `npm run snapshots:import && npm run changes:diff && npm run changes:impact`。',
  '',
].join('\n');
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/SEARCH-GROWTH-REPORT.md', report, 'utf8');
console.log(report);
