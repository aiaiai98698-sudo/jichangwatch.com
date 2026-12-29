import fs from 'node:fs';
const plans = JSON.parse(fs.readFileSync('src/data/approved/plans.json', 'utf8'));
const conflicts = JSON.parse(fs.readFileSync('src/data/approved/conflicts.json', 'utf8'));
const firstObs = plans.filter((p) => p.observationStatus === 'FIRST_OBSERVATION').length;
const conflictPlans = plans.filter((p) => p.observationStatus === 'CONFLICT').length;
const unknownPlans = plans.filter((p) => p.observationStatus === 'UNKNOWN').length;
const out = {
  asOf: '2026-12-27',
  comparisonBasis: 'single_period_baseline',
  multiPeriodDiffAvailable: false,
  counts: { FIRST_OBSERVATION: firstObs, CONFLICT: conflictPlans, UNKNOWN: unknownPlans, CHANGED: 0, UNCHANGED: 0 },
  documentedConflicts: conflicts.length,
  note: '当前仅具备单期核实基线，严禁输出零次变化或价格从未调整。',
};
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/CHANGES-DIFF-REPORT.json', JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(out, null, 2));
