// Runs every migration in an in-memory Postgres (PGlite) with small stand-ins for
// what Supabase provides (auth.users, auth.uid(), roles, default grants), then
// walks the money and safety flows as real signed-in users.
// Run: cd supabase/tests && npm install && npm test
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; grant usage on schema auth to authenticated, anon;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant execute on function auth.uid() to authenticated, anon;
  create publication supabase_realtime;
  grant usage on schema public to authenticated, anon;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
const migrations = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
for (const f of readdirSync(migrations).filter((n) => n.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(join(migrations, f), 'utf8'));
}

const q = async (s, p) => (await db.query(s, p)).rows;
// run as a signed-in app user: role authenticated + their JWT subject
const as = async (uid, s, p) => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${uid}'`);
  try { return await q(s, p); } finally { await db.exec(`reset role; reset request.jwt.claim.sub`); }
};
const fails = async (uid, s, p, code) => {
  try { await as(uid, s, p); assert.fail(`expected ${code}`); } catch (e) { assert.match(e.message, new RegExp(code)); }
};

const [streamer] = await q(`insert into auth.users (email) values ('s@x.pl') returning id`);
const [viewer] = await q(`insert into auth.users (email) values ('v@x.pl') returning id`);
const [friend] = await q(`insert into auth.users (email) values ('f@x.pl') returning id`);

// sign-up bonus
assert.equal((await as(viewer.id, `select * from my_balances()`))[0].credits, 10);

// can't stream before verification
await fails(streamer.id, `select start_stream('x','poznan','city',30, array['browser'])`, [], 'identity_not_verified');
// profile columns a user must not set themselves
await fails(streamer.id, `update profiles set identity_status = 'verified' where id = auth.uid()`, [], 'permission denied');

await q(`update profiles set identity_status = 'verified' where id = $1`, [streamer.id]); // what the Stripe webhook does
await as(streamer.id, `select accept_rules()`);
await fails(streamer.id, `select start_stream('x','poznan','city',30, array['chat'])`, [], 'allowed_apps|check');
const [{ start_stream: streamId }] = await as(streamer.id, `select start_stream('Gram w szachy','poznan','city',30, array['browser','games','messages'])`);
assert.deepEqual((await q(`select allowed_apps from streams where id = $1`, [streamId]))[0].allowed_apps, ['browser', 'games', 'messages']);

// city still locked → empty feed
assert.equal((await as(viewer.id, `select * from live_feed()`)).length, 0);
await q(`update cities set unlocked_at = now() where id = 'poznan'`);
const feed = await as(viewer.id, `select * from live_feed()`);
assert.equal(feed.length, 1);
assert.equal(feed[0].place, 'Poznań');
assert.equal(feed[0].country_code, 'PL');
assert.ok(!('streamer_id' in feed[0]));
assert.equal((await as(streamer.id, `select * from live_feed()`)).length, 0, 'streamer does not see own stream');

// viewer must confirm 18+
await fails(viewer.id, `select start_view($1)`, [streamId], 'not_adult_confirmed');
await as(viewer.id, `update profiles set is_adult_confirmed = true where id = auth.uid()`);
const [{ start_view: session }] = await as(viewer.id, `select start_view($1)`, [streamId]);

let [t] = await as(viewer.id, `select * from watch_tick($1)`, [session]);
assert.deepEqual(t, { balance: 9, minutes_billed: 1 });
[t] = await as(viewer.id, `select * from watch_tick($1)`, [session]);
assert.deepEqual(t, { balance: 9, minutes_billed: 1 }, 'no double charge inside a minute');
// another user cannot tick someone else's session
await fails(friend.id, `select * from watch_tick($1)`, [session], 'session_not_active');

const sb = (await as(streamer.id, `select * from my_balances()`))[0];
assert.equal(sb.earnings_minor, 4);

// paused streams are not charged
await q(`update view_sessions set last_tick_at = now() - interval '2 minutes' where id = $1`, [session]);
await as(streamer.id, `select set_stream_status($1, 'paused')`, [streamId]);
[t] = await as(viewer.id, `select * from watch_tick($1)`, [session]);
assert.equal(t.balance, 9);
await as(streamer.id, `select set_stream_status($1, 'live')`, [streamId]);

// reactions + stats
await as(viewer.id, `select react($1, 'heart')`, [streamId]);
await fails(friend.id, `select react($1, 'heart')`, [streamId], 'not_watching');
const [stats] = await as(streamer.id, `select * from stream_stats($1)`, [streamId]);
assert.equal(stats.hearts, 1);
assert.equal(stats.viewers, 1);
await fails(viewer.id, `select * from stream_stats($1)`, [streamId], '.');

// RLS: no peeking at other users' money
assert.equal((await as(friend.id, `select * from credit_ledger`)).filter((r) => r.user_id !== friend.id).length, 0);
assert.equal((await as(friend.id, `select * from earnings_ledger`)).length, 0);
assert.equal((await as(friend.id, `select * from view_sessions`)).length, 0);

// referrals
const [{ referral_code: code }] = await q(`select referral_code from profiles where id = $1`, [streamer.id]);
const [{ redeem_referral: r1 }] = await as(friend.id, `select redeem_referral($1)`, [code]);
const [{ redeem_referral: r2 }] = await as(friend.id, `select redeem_referral($1)`, [code]);
assert.equal(r2, 'already_redeemed');
console.log('referral result:', r1, '| friend credits:', (await as(friend.id, `select * from my_balances()`))[0].credits);

// a nudity report cuts the stream at once and closes sessions
await as(viewer.id, `select report_stream($1, 'nudity')`, [streamId]);
const [s] = await q(`select status, removed_reason from streams where id = $1`, [streamId]);
assert.equal(s.status, 'removed');
await fails(viewer.id, `select * from watch_tick($1)`, [session], 'session_not_active');

// account deletion cascades cleanly
await q(`delete from auth.users where id = $1`, [streamer.id]);
assert.equal((await q(`select count(*)::int n from streams`))[0].n, 0);
console.log('ALL DATABASE CHECKS PASSED');
