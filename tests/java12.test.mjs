import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const migration = readFileSync('migrations/012-secure-accept.sql', 'utf8');
const lib = readFileSync('lib/kerkesa.ts', 'utf8');
const route = readFileSync('app/api/udhetimet/[id]/kerkesa/route.ts', 'utf8');

// Rregulli i validimit lexohet nga burimi, që testi të mos ndryshojë nga kodi.
const idRegex = new RegExp(lib.match(/validoKerkeseId[\s\S]*?\/(\^[^/]+\$)\/\.test/)[1]);
const valid = v => typeof v === 'string' && idRegex.test(v);

test('ID validation accepts only positive BIGINT-safe digit strings', () => {
  for (const ok of ['1', '42', '123456789012345678']) assert.ok(valid(ok), ok);
  for (const bad of ['', '0', '007', 'abc', '1; DROP', '-1', '1.5', '99999999999999999999', 5, null, undefined, {}]) assert.ok(!valid(bad), String(bad));
});

test('accept locks request then ride, checks ride membership, owner, repeat and seats in one function', () => {
  assert.match(migration, /p_udhetimi_id TEXT/);
  assert.match(migration, /kr\.id = p_kerkesa_id AND kr\.udhetimi_id = p_udhetimi_id\s+FOR UPDATE/);
  assert.match(migration, /FROM udhetimet AS ur\s+WHERE ur\.id = k\.udhetimi_id\s+FOR UPDATE/);
  const owner = migration.indexOf("'NUK_JE_PRONAR'");
  const repeat = migration.indexOf("IF k.status = 'accepted'");
  const seats = migration.indexOf("'NUK_KA_VENDE'");
  const update = migration.indexOf('UPDATE kerkesa_udhetimeve');
  assert.ok(owner > 0 && owner < repeat && repeat < seats && seats < update, 'owner → repeat → seats → write');
  assert.match(migration, /SET vende = ud\.vende - 1/);
  assert.match(migration, /CHECK \(vende >= 0\)/);
  assert.doesNotMatch(migration, /DROP FUNCTION/);
});

test('route takes the user from the session and ignores client authority fields', () => {
  assert.match(route, /identiteti\(await auth\(\)\)/);
  assert.match(route, /const \{ action, requestId \} = body/);
  assert.doesNotMatch(route, /body.*(role|ownerId|vende|shofer)/i);
  assert.match(lib, /prano_kerkese\(\$\{kerkesaId\}::BIGINT, \$\{shoferId\}, \$\{udhetimiId\}\)/);
  assert.match(route, /pranoKerkesen\(requestId, userId, id\)/);
});

test('route rejects bad input before touching the database', () => {
  const post = route.slice(route.indexOf('export async function POST'));
  const dbCall = post.indexOf('pranoKerkesen(');
  for (const guard of ['401)', '415)', '413)', 'JSON i vlefshëm', 'duhet të jetë objekt']) {
    const at = post.indexOf(guard);
    assert.ok(at > 0 && at < dbCall, guard);
  }
});

test('error codes map to clear Albanian messages and never to success', () => {
  assert.match(route, /"PRONARI_NUK_KERKON"\) return gabim\([^)]*, 403\)/);
  assert.match(route, /"NUK_JE_PRONAR"\) return gabim\([^)]*, 403\)/);
  assert.match(route, /"NUK_KA_VENDE"\) return gabim\([^)]*, 409\)/);
  assert.match(route, /"KERKESA_NUK_EKZISTON"\) return gabim\([^)]*, 404\)/);
  assert.match(route, /return gabim\("Veprimi nuk u krye[^"]*", 500\)/);
  assert.match(lib, /throw new Error\("PRONARI_NUK_KERKON"\)/);
});

test('real-database proof script and report exist', () => {
  assert.ok(existsSync('scripts/java12-prova.mjs'));
  const report = readFileSync('java-12.md', 'utf8');
  for (const h of ['## Çfarë ndërtova', '## Përgatitja', '## Provat që bëra', '### Rasti 1', '### Rasti 2', '### Rasti 3', '## Ku gjendet puna', '## Prova me kolegun', '## Kufizimi dhe përmirësimi', '## Ndihma nga AI', '## Pas dorëzimit të parë']) assert.ok(report.includes(h), h);
});
