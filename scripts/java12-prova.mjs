// Java 12: prova reale kundër Neon dhe rrugës HTTP lokale (`npm run start`).
// Të dhëna fiktive: profilet 99000000120x dhe udhëtimet 1201/1202; fshihen në fund.
// Sesionet nënshkruhen lokalisht me AUTH_SECRET (jo hyrje reale GitHub); asnjë cookie/sekret nuk printohet.
// Përdorimi: node scripts/java12-prova.mjs [--migrate]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { encode } from 'next-auth/jwt';

process.loadEnvFile('.env.local');
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3100';
const sql = neon(process.env.DATABASE_URL);
const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET;
const SHOFER = '990000001201', ARTA = '990000001202', LIRA = '990000001203';

if (process.argv.includes('--migrate')) {
  const file = readFileSync('migrations/012-secure-accept.sql', 'utf8');
  const doBlock = file.match(/DO \$\$[\s\S]*?\$\$;/)[0];
  const fn = file.match(/CREATE OR REPLACE FUNCTION[\s\S]*?\$\$;/)[0];
  await sql.transaction([sql.query(doBlock), sql.query(fn)]);
  console.log('MIGRIMI 012 u aplikua:', (await sql`SELECT oid::regprocedure::text AS f FROM pg_proc WHERE proname = 'prano_kerkese' ORDER BY 1`).map(r => r.f).join(', '));
}

const cookie = async id => `next-auth.session-token=${await encode({ token: { sub: id, githubId: id, name: `Test ${id.slice(-2)}` }, secret })}`;
const jar = { shofer: await cookie(SHOFER), arta: await cookie(ARTA), lira: await cookie(LIRA), asnje: '' };

async function thirr(kush, rideId, body, { raw, type = 'application/json' } = {}) {
  const t0 = performance.now();
  const r = await fetch(`${base}/api/udhetimet/${rideId}/kerkesa`, {
    method: 'POST', headers: { 'content-type': type, cookie: jar[kush] }, body: raw ?? JSON.stringify(body),
  });
  const json = await r.json();
  return { status: r.status, json, t0: Math.round(t0), t1: Math.round(performance.now()) };
}
const gjendja = async rideId => ({
  vende: (await sql`SELECT vende FROM udhetimet WHERE id = ${rideId}`)[0].vende,
  kerkesat: (await sql`SELECT id::text, udhetari_id, status FROM kerkesa_udhetimeve WHERE udhetimi_id = ${rideId} ORDER BY id`),
  njoftime: Number((await sql`SELECT COUNT(*)::int AS n FROM njoftimet n JOIN kerkesa_udhetimeve k ON k.id = n.kerkesa_id WHERE k.udhetimi_id = ${rideId}`)[0].n),
});
const log = (label, v) => console.log(`${label}: ${JSON.stringify(v)}`);

async function pastro() {
  await sql`DELETE FROM udhetimet WHERE id IN ('1201', '1202')`;
  await sql`DELETE FROM profilet WHERE id IN (${SHOFER}, ${ARTA}, ${LIRA})`;
}

async function pergatit(vendeRide2 = 1) {
  await pastro();
  await sql`INSERT INTO profilet (id, github_id, emri, roli) VALUES
    (${SHOFER}, ${SHOFER}, 'Dritoni (test J12)', 'shofer'),
    (${ARTA}, ${ARTA}, 'Arta (test J12)', 'udhetar'),
    (${LIRA}, ${LIRA}, 'Lira (test J12)', 'udhetar')`;
  await sql`INSERT INTO udhetimet (id, nisja, destinacioni, ora, vendtakimi, vende, shofer_id) VALUES
    ('1201', 'Ferizaj', 'AAB', '08:15', 'Test J12 · stacioni', 2, ${SHOFER}),
    ('1202', 'Gjilan', 'AAB', '08:00', 'Test J12 · qendra', ${vendeRide2}, ${SHOFER})`;
}

try {
  await pergatit();
  console.log('\n=== Rasti 1 · Pranimi i vlefshëm (udhëtimi 1201, 2 vende) ===');
  const k1 = await thirr('arta', '1201', { action: 'create' });
  log('Arta krijon kërkesë', { status: k1.status, ...k1.json });
  assert.equal(k1.status, 201);
  const reqId = k1.json.request.id;
  log('Para pranimit', await gjendja('1201'));
  const p1 = await thirr('shofer', '1201', { action: 'accept', requestId: reqId });
  log('Shoferi pranon', { status: p1.status, ...p1.json });
  assert.equal(p1.status, 200); assert.equal(p1.json.accepted.vende, 1);
  const p1b = await thirr('shofer', '1201', { action: 'accept', requestId: reqId });
  log('Përsëritja e së njëjtës ID', { status: p1b.status, ...p1b.json });
  assert.equal(p1b.json.accepted.vende, 1);
  const pas1 = await gjendja('1201');
  log('Pas pranimit + përsëritjes (DB)', pas1);
  assert.equal(pas1.vende, 1); assert.equal(pas1.njoftime, 1);
  const lex = await fetch(`${base}/api/udhetimet/1201/kerkesa`, { headers: { cookie: jar.arta } }).then(r => r.json());
  log('Arta rilexon (GET)', { vende: lex.udhetim.vende, kerkesaIme: lex.kerkesaIme });

  console.log('\n=== Rasti 2 · Serveri refuzon veprimin e palejuar ===');
  const k2 = await thirr('lira', '1201', { action: 'create' });
  log('Lira krijon kërkesë', { status: k2.status, ...k2.json });
  const raste = [
    ['Arta (udhëtare) pranon kërkesën e Lirës', thirr('arta', '1201', { action: 'accept', requestId: k2.json.request.id }), 403],
    ['Arta dërgon edhe role/ownerId/vende false', thirr('arta', '1201', { action: 'accept', requestId: k2.json.request.id, role: 'shofer', ownerId: SHOFER, vende: 99 }), 403],
    ['Pa sesion', thirr('asnje', '1201', { action: 'accept', requestId: k2.json.request.id }), 401],
    ['ID me format të gabuar "abc"', thirr('shofer', '1201', { action: 'accept', requestId: 'abc' }), 400],
    ['ID numër (jo tekst)', thirr('shofer', '1201', { action: 'accept', requestId: 5 }), 400],
    ['ID 20 shifra (jashtë BIGINT)', thirr('shofer', '1201', { action: 'accept', requestId: '99999999999999999999' }), 400],
    ['ID e udhëtimit të gabuar në URL', thirr('shofer', '1202', { action: 'accept', requestId: k2.json.request.id }), 404],
    ['Veprim i panjohur', thirr('shofer', '1201', { action: 'delete' }), 400],
    ['JSON i prishur', thirr('shofer', '1201', null, { raw: '{"action":' }), 400],
    ['Trup > 1 KB', thirr('shofer', '1201', { action: 'accept', requestId: '1', x: 'a'.repeat(2000) }), 413],
    ['Content-Type jo JSON', thirr('shofer', '1201', null, { raw: 'action=accept', type: 'text/plain' }), 415],
    ['Shoferi pronar kërkon vend në udhëtimin e vet', thirr('shofer', '1201', { action: 'create' }), 403],
  ];
  for (const [label, promise, expected] of raste) {
    const r = await promise;
    log(label, { status: r.status, error: r.json.error });
    assert.equal(r.status, expected, label);
  }
  const pas2 = await gjendja('1201');
  log('DB pas rastit 2', pas2);
  assert.equal(pas2.vende, 1);
  assert.equal(pas2.kerkesat.find(k => k.id === k2.json.request.id).status, 'pending');

  for (const rendi of [['arta', 'lira'], ['lira', 'arta']]) {
    console.log(`\n=== Rasti 3 · Vendi i fundit (udhëtimi 1202, 1 vend), rendi i nisjes: ${rendi.join(' → ')} ===`);
    await pergatit(1);
    const ids = {};
    for (const who of rendi) ids[who] = (await thirr(who, '1202', { action: 'create' })).json.request.id;
    log('Kërkesat në pritje', ids);
    const [a, b] = await Promise.all(rendi.map(who => thirr('shofer', '1202', { action: 'accept', requestId: ids[who] })));
    const mbivendosje = a.t0 < b.t1 && b.t0 < a.t1;
    log(`Pranim ${rendi[0]} (K-${ids[rendi[0]]})`, { status: a.status, body: a.json, ms: [a.t0, a.t1] });
    log(`Pranim ${rendi[1]} (K-${ids[rendi[1]]})`, { status: b.status, body: b.json, ms: [b.t0, b.t1] });
    log('Thirrjet u mbivendosën në kohë', mbivendosje);
    const g = await gjendja('1202');
    log('DB pas garës', g);
    assert.ok(mbivendosje);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    assert.equal(g.vende, 0);
    assert.equal(g.kerkesat.filter(k => k.status === 'accepted').length, 1);
    assert.equal(g.njoftime, 1);
    for (const who of rendi) {
      const s = await fetch(`${base}/api/udhetimet/1202/kerkesa`, { headers: { cookie: jar[who] } }).then(r => r.json());
      log(`${who} rilexon`, { vende: s.udhetim.vende, kerkesaIme: s.kerkesaIme });
    }
    const humbesi = a.status === 200 ? ids[rendi[1]] : ids[rendi[0]];
    const perseri = await thirr('shofer', '1202', { action: 'accept', requestId: humbesi });
    log('Riprovim i humbësit me 0 vende', { status: perseri.status, error: perseri.json.error });
    assert.equal(perseri.status, 409);
  }
  console.log('\nTË GJITHA PROVAT KALUAN');
} finally {
  await pastro();
  console.log('Të dhënat fiktive 1201/1202 dhe profilet e testit u fshinë.');
}
