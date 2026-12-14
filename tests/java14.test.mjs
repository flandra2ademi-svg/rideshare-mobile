import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const route = readFileSync('app/api/udhetimet/[id]/kerkesa/route.ts', 'utf8');
const sqlFn = readFileSync('migrations/012-secure-accept.sql', 'utf8');
const prova = readFileSync('scripts/java12-prova.mjs', 'utf8');

// Rruga e plotë provohet kundër Neon me `npm run test:integration`; këtu kontrollohet kontrata pa databazë.
test('1 · kërkesë e suksesshme: krijimi 201, pranimi 200 me vendet nga serveri', () => {
  assert.match(route, /\{ request: created \}, \{ status: 201/);
  assert.match(route, /\{ accepted: await pranoKerkesen\(requestId, userId, id\) \}/);
  assert.match(sqlFn, /RETURN QUERY SELECT k\.id, u\.id, u\.vende - 1, 'accepted'::TEXT/);
  assert.match(prova, /assert\.equal\(p1\.status, 200\); assert\.equal\(p1\.json\.accepted\.vende, 1\)/);
});

test('2 · pa vende të lira: 409 dhe asnjë shkrim', () => {
  const check = sqlFn.indexOf("IF u.vende <= 0 THEN");
  assert.ok(check > 0 && check < sqlFn.indexOf('UPDATE kerkesa_udhetimeve'));
  assert.match(route, /"NUK_KA_VENDE"\) return gabim\([^)]*, 409\)/);
  assert.match(prova, /assert\.deepEqual\(\[a\.status, b\.status\]\.sort\(\), \[200, 409\]\)/);
  assert.match(prova, /assert\.equal\(perseri\.status, 409\)/);
});

test('3 · veprim pa leje: 401 pa sesion, 403 për jo-pronarin dhe për pronarin që kërkon vend', () => {
  assert.match(route, /if \(!userId\) return gabim\("Duhet të jesh i kyçur\.", 401\)/);
  assert.match(sqlFn, /IF u\.shofer_id IS DISTINCT FROM p_shofer_id THEN\s+RAISE EXCEPTION 'NUK_JE_PRONAR'/);
  assert.match(route, /"NUK_JE_PRONAR"\) return gabim\([^)]*, 403\)/);
  assert.match(route, /"PRONARI_NUK_KERKON"\) return gabim\([^)]*, 403\)/);
  for (const label of ['Pa sesion', 'Arta (udhëtare) pranon kërkesën e Lirës', 'Shoferi pronar kërkon vend']) assert.ok(prova.includes(label), label);
});

test('CI, README dhe .env.example pa sekrete', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  for (const step of ['npm ci', 'npm run lint', 'npm test', 'npm run build']) assert.ok(ci.includes(step), step);
  assert.doesNotMatch(ci, /secrets\./);
  const readme = readFileSync('README.md', 'utf8');
  assert.doesNotMatch(readme, /create-next-app/);
  assert.match(readme, /\.env\.example/);
  const example = readFileSync('.env.example', 'utf8');
  for (const line of example.split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l))) assert.match(line, /^[A-Z_]+=$/, `bosh: ${line}`);
  assert.match(readFileSync('.gitignore', 'utf8'), /^\.env\*$/m);
  assert.ok(existsSync('java-14.md'));
});
