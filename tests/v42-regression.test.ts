import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const readCsv = (p: string) => {
  const lines = fs.readFileSync(path.resolve(p), 'utf8').trim().split('\n');
  const headers = lines[0]!.split(',');
  return lines.slice(1).map((line) => {
    const cols = (line.match(/("([^"]|"")*"|[^,]*)/g) || [])
      .filter((_, i) => i % 2 === 0)
      .map((s) => s.replace(/^"|"$/g, '').replace(/""/g, '"'));
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = cols[i] ?? ''; });
    return obj;
  });
};

describe('V4.2 upgrade invariants & regression guards', () => {
  it('assigns every single baseline pageId a primary decision (unassigned === 0)', () => {
    const audit = readCsv('private/reports/PAGE-AUDIT.csv');
    const decisions = readCsv('private/reports/PAGE-DECISIONS.csv');
    expect(audit.length).toBeGreaterThanOrEqual(170);
    expect(decisions.length).toBe(audit.length);
    const unassigned = decisions.filter((d) => !d.primaryAction);
    expect(unassigned.length).toBe(0);
  });

  it('never treats missing GSC/Bing data as zero value (uses LX conservative protection)', () => {
    const prot = readCsv('private/reports/PROTECTION-LEVELS.csv');
    expect(prot.every((r) => r.protectionLevel === 'L0' || r.protectionLevel === 'LX')).toBe(true);
  });

  it('runs cleanly without any external keyword file and keeps unverified metrics empty', () => {
    const queries = readCsv('private/reports/PAGE-QUERIES.csv');
    expect(queries.length).toBeGreaterThanOrEqual(170);
    expect(queries.every((q) => q.searchVolume === '' && q.clicks === '')).toBe(true);
  });

  it('keeps all 24 nav topics at click depth <= 1 from homepage and zero unreachable pages', () => {
    const report = JSON.parse(fs.readFileSync('private/reports/PILLAR-LINK-REPORT.json', 'utf8'));
    expect(report.navClickDepthMax).toBeLessThanOrEqual(1);
    expect(report.unreachablePages.length).toBe(0);
    expect(report.pillarHan).toBeGreaterThanOrEqual(12000);
  });

  it('detects accidental cross-domain canonical or wrong noindex injection', () => {
    const seo = JSON.parse(fs.readFileSync('private/reports/SEO-AUDIT.json', 'utf8'));
    expect(seo.status).toBe('PASS');
    expect(seo.errorCount).toBe(0);
  });

  it('blocks private draft sentinels from production HTML and Pagefind index', () => {
    const priv = JSON.parse(fs.readFileSync('private/reports/PRIVACY-AUDIT.json', 'utf8'));
    expect(priv.status).toBe('PASS');
    expect(priv.errorCount).toBe(0);
  });
});
