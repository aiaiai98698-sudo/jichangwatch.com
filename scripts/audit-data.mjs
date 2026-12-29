import fs from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const billing = readJson('src/data/approved/billing-research.json');
const conflicts = readJson('src/data/approved/conflicts.json');
const manifest = fs.existsSync('private/imports/manifest.json') ? readJson('private/imports/manifest.json') : { files: [] };

const report = [
  '# DATA-AUDIT.md — 机场观察数据审计报告',
  '',
  `- 生成日期：${new Date().toISOString().slice(0, 10)}`,
  `- 主数据源：通用机场品牌数据库 V4.1.1 项目方核实通过版`,
  `- 建档品牌：${billing.sampleSummary.totalBrands} 家（推广资料组 ${billing.sampleSummary.promoBrands} 家 / 中立档案组 ${billing.sampleSummary.neutralBrands} 家）`,
  `- 去重套餐 ID：${billing.sampleSummary.totalPlans} 个（策划阶段曾提及 574 条原始记录，实测差异 ${billing.sampleSummary.planningBaselineDelta.difference} 条，与 14 条双值冲突行数量一致）`,
  `- 可解析报价分支：${billing.sampleSummary.totalOfferBranches} 个（覆盖 ${billing.sampleSummary.plansWithBranches} 个套餐；另 ${billing.sampleSummary.plansWithoutBranches} 个单列隔离）`,
  `- 多周期套餐：${billing.sampleSummary.multiPeriodPlanCount} / ${billing.sampleSummary.plansWithBranches}（${billing.sampleSummary.multiPeriodSharePct}%），涉及 ${billing.sampleSummary.multiPeriodBrandCount} 个品牌`,
  `- 隔离冲突与待确认项：${conflicts.length} 项（含 P0 环球梯 JC-030-P11: 650GB vs 1000GB）`,
  '',
  '## 付款周期数量分布复算',
  ...billing.distribution.map((d) => `- ${d.distinctPeriods} 种周期：${d.planCount} 个（${d.sharePct}%）`),
  '',
  '## 附件接收与缺失清单',
  ...manifest.files.map((f) => `- [${f.status}] ${f.description}${f.fileName ? `（${f.fileName}，${f.sizeBytes} 字节，SHA256 前缀 ${f.sha256?.slice(0, 12)}）` : ''}`),
  '',
  '## 数据缺口声明',
  '- 连续多期历史价格快照：MISSING（本轮仅有 2026-12-27 单期核实基线）',
  '- 独立实测性能样本：MISSING（未获授权探测外部网络，全站标注“未测试”）',
  '- 授权旧站正文：MISSING（CROSS_SITE_AUDIT = NOT_RUN）',
  '- 独立通用关键词引擎：MISSING（已实现本地导入/聚类/去重/基准测试程序）',
  '',
].join('\n');

fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/DATA-AUDIT.md', report, 'utf8');
console.log('Wrote private/reports/DATA-AUDIT.md');
