// Java 13: lexon raportet Lighthouse në docs/performance dhe nxjerr tabelën para/pas me medianat.
import { readFileSync, existsSync } from 'node:fs';

const median = xs => [...xs].sort((a, b) => a - b)[1];
for (const v of ['para', 'pas']) {
  const runs = [1, 2, 3].map(i => `docs/performance/${v}-${i}.report.json`).filter(existsSync).map(f => JSON.parse(readFileSync(f, 'utf8')));
  if (runs.length !== 3) { console.log(`${v}: ${runs.length}/3 raporte`); continue; }
  const row = (label, f) => { const xs = runs.map(f); console.log(`${v} | ${label} | ${xs.join(' | ')} | ${median(xs)}`); };
  row('Accessibility (pikë /100)', r => Math.round(r.categories.accessibility.score * 100));
  row('color-contrast: elemente që dështojnë', r => r.audits['color-contrast'].details?.items?.length ?? 0);
  row('Performance (pikë /100)', r => Math.round(r.categories.performance.score * 100));
  row('LCP (s)', r => +(r.audits['largest-contentful-paint'].numericValue / 1000).toFixed(2));
  row('CLS', r => +r.audits['cumulative-layout-shift'].numericValue.toFixed(3));
  row('TBT (ms)', r => Math.round(r.audits['total-blocking-time'].numericValue));
  console.log(`${v} | Lighthouse ${runs[0].lighthouseVersion} · ${runs[0].configSettings.formFactor} · ${runs[0].configSettings.screenEmulation.width}px · ${runs[0].environment.hostUserAgent.match(/Chrome\/[\d.]+/)[0]}`);
}
