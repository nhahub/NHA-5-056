import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionCoordinator } from '../src/lib/auth/session-coordinator.mjs';
import { isMeaningfulActivity, remainingMs, snapshotSession, sessionLoginUrl } from '../src/lib/auth/session-clock.mjs';
import { checkSession } from '../src/lib/api/session.mjs';
import { browserSessionHeaders, setCurrentSessionId, observeSessionSuccess, subscribeSessionEvents, SESSION_SIGNAL_KEY } from '../src/lib/auth/session-events.mjs';

const IDLE = 30 * 60_000;
const base = Date.parse('2026-01-01T00:00:00Z');
const metadata = (id, now, deadline, credential = base + 7*86400_000) => ({ id, serverNow: new Date(now).toISOString(), idleExpiresAt: new Date(deadline).toISOString(), credentialExpiresAt: new Date(credential).toISOString(), idleTimeoutMs: IDLE });
const settle = async () => { for (let i=0;i<12;i++) await Promise.resolve(); };
function harness(shared) {
  const server = shared || { time: 0, deadline: IDLE, id: 'session-a', revoked: false };
  let wallOffset = 0, shown = true, offline = false;
  let nextTimer = 0;
  const timers = new Map(), reads = [], renewals = [], endings = [], blocks = [], changes = [];
  let accountChanges = 0;
  const now = () => server.time;
  const coordinator = createSessionCoordinator({
    now, wallNow: () => base + now() + wallOffset, visible: () => shown,
    schedule(fn, delay) { const id = ++nextTimer; timers.set(id, { fn, at: now()+delay }); return id; },
    cancel(id) { timers.delete(id); },
    read: async () => {
      reads.push(now());
      if (offline) throw Object.assign(new Error('offline'), { status: 0 });
      if (server.revoked || now() >= server.deadline) return { session: null, reason: 'expired' };
      return { session: metadata(server.id, base+now(), base+server.deadline) };
    },
    renew: async id => {
      renewals.push(now());
      if (offline) throw Object.assign(new Error('offline'), { status: 0 });
      if (server.revoked || now() >= server.deadline || id !== server.id) throw Object.assign(new Error('denied'), { status: 401 });
      server.deadline = Math.max(server.deadline, now()+IDLE);
      return { session: metadata(id, base+now(), base+server.deadline) };
    },
    onEnd: (reason, hadSession) => endings.push({ reason, hadSession }),
    onChange: snapshot => changes.push(snapshot), onBlocked: value => blocks.push(value), onAccountChange: () => accountChanges++,
  });
  async function advance(target) {
    let iterations=0;
    while (true) {
      const next = [...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
      if (!next || next[1].at>target) break;
      if (++iterations>10000) throw new Error('timer loop');
      server.time = Math.max(server.time,next[1].at); timers.delete(next[0]); next[1].fn(); await settle();
    }
    server.time = target; await settle();
  }
  return { server, coordinator, reads, renewals, endings, blocks, changes, advance, setVisible(value){shown=value;}, setOffline(value){offline=value;}, setWallOffset(value){wallOffset=value;}, accountChanges:()=>accountChanges };
}

test('server-owned idle and credential deadlines; clock changes only prompt a check', () => {
  const s = snapshotSession(metadata('a',base,base+IDLE),1000,base);
  assert.equal(remainingMs(s,1000,base),IDLE);
  assert.equal(remainingMs(s,2000,base-10000),IDLE-1000);
  assert.equal(remainingMs(s,2000,base+IDLE),0);
  assert.equal(remainingMs(snapshotSession(metadata('a',base,base+IDLE,base+1000),0),1000),0);
  assert.throws(()=>snapshotSession({},0));
});
test('only trusted discrete user events count; polling, visibility and repeated keys do not', () => {
  for (const type of ['pointerdown','keydown','input','wheel','touchstart']) assert.equal(isMeaningfulActivity({type,isTrusted:true}),true);
  for (const type of ['focus','visibilitychange','mousemove','timer','load']) assert.equal(isMeaningfulActivity({type,isTrusted:true}),false);
  assert.equal(isMeaningfulActivity({type:'input',isTrusted:false}),false);
  assert.equal(isMeaningfulActivity({type:'keydown',isTrusted:true,repeat:true}),false);
});
test('read-only status polling never slides idle; expires at 30 minutes simulated', async () => {
  const h=harness();h.coordinator.start();await settle();await h.advance(IDLE-1);
  assert.equal(h.endings.length,0);assert.equal(h.renewals.length,0);assert.ok(h.reads.length>1);
  await h.advance(IDLE);assert.deepEqual(h.endings,[{reason:'expired',hadSession:true}]);
  const count=h.reads.length;await h.advance(IDLE+60_000);assert.equal(h.reads.length,count);h.coordinator.stop();
});
test('active user slides beyond 30 min; trailing event is coalesced, then expires', async () => {
  const h=harness();h.coordinator.start();await settle();
  for (let at=60_000;at<=36*60_000;at+=60_000){await h.advance(at);h.coordinator.activity();await settle();}
  assert.equal(h.endings.length,0);assert.equal(h.server.deadline,36*60_000+IDLE);
  await h.advance(36*60_000+1000);h.coordinator.activity();await settle();assert.equal(h.renewals.at(-1),36*60_000);
  await h.advance(36*60_000+5000);assert.equal(h.renewals.at(-1),36*60_000+5000);
  await h.advance(h.server.deadline);assert.equal(h.endings.length,1);h.coordinator.stop();
});
test('refresh/reopen reads original deadline and does not reset it', async () => {
  const h=harness();h.coordinator.start();await settle();await h.advance(IDLE/2);h.coordinator.stop();
  const restored=harness(h.server);restored.coordinator.start();await settle();assert.equal(restored.renewals.length,0);assert.equal(restored.server.deadline,IDLE);await restored.advance(IDLE);assert.equal(restored.endings.length,1);restored.coordinator.stop();
});
test('suspended tab drops queued interaction, resume asks backend and rejects expired session', async () => {
  const h=harness();h.coordinator.start();await settle();h.coordinator.activity();await settle();
  await h.advance(1000);h.coordinator.activity();h.setVisible(false);h.coordinator.hidden();await h.advance(IDLE+10_000);
  h.setVisible(true);h.coordinator.revalidate({discardActivity:true,fresh:true,confirm:true});await settle();assert.equal(h.renewals.length,1);assert.equal(h.endings.length,1);h.coordinator.stop();
});
test('two tabs observe shared sliding deadline and revocation without resetting it', async () => {
  const a=harness();const b=harness(a.server);a.coordinator.start();b.coordinator.start();await settle();
  await a.advance(IDLE-1000);a.coordinator.activity();await settle();assert.ok(a.server.deadline>IDLE);
  b.coordinator.revalidate({fresh:true});await settle();assert.equal(b.endings.length,0);assert.equal(b.renewals.length,0);
  a.server.revoked=true;b.coordinator.revalidate({fresh:true});a.coordinator.revalidate({fresh:true});await settle();assert.equal(a.endings.length,1);assert.equal(b.endings.length,1);a.coordinator.stop();b.coordinator.stop();
});
test('offline at deadline fails closed; later server rejection ends session', async () => {
  const h=harness();h.coordinator.start();await settle();h.setOffline(true);await h.advance(IDLE);assert.ok(h.blocks.includes(true));assert.equal(h.endings.length,0);
  h.setOffline(false);h.coordinator.revalidate({fresh:true});await settle();assert.equal(h.endings.length,1);h.coordinator.stop();
});
test('wall clock jump cannot itself log user out; server confirms original deadline', async () => {
  const h=harness();h.coordinator.start();await settle();h.setWallOffset(IDLE*2);h.coordinator.revalidate({confirm:true});await settle();assert.equal(h.endings.length,0);assert.equal(h.server.deadline,IDLE);assert.equal(h.renewals.length,0);h.coordinator.stop();
});
test('session identity change signals reload, not a stale user action', async () => {
  const h=harness();h.coordinator.start();await settle();h.server.id='session-b';h.coordinator.revalidate({fresh:true});await settle();assert.equal(h.accountChanges(),1);assert.equal(h.renewals.length,0);h.coordinator.stop();
});
test('failed renewal does not loop or renew offline; guest after backend rejection', async () => {
  const h=harness();h.coordinator.start();await settle();h.setOffline(true);h.coordinator.activity();await settle();assert.equal(h.renewals.length,1);await h.advance(4_999);assert.equal(h.renewals.length,1);
  h.setOffline(false);h.server.revoked=true;await h.advance(5000);assert.equal(h.endings.length,1);assert.equal(h.renewals.length,1);h.coordinator.stop();
});
test('logout cancels tracking and ordinary guest does not poll indefinitely', async () => {
  const h=harness();h.coordinator.start();await settle();h.coordinator.logout();h.coordinator.activity();await h.advance(IDLE);assert.equal(h.renewals.length,0);assert.equal(h.reads.length,1);h.coordinator.stop();
});
test('localized login destinations, provider intent, no auth redirect loop', () => {
  const en=new URL(sessionLoginUrl('/en/provider/bookings','?page=2'),'https://test.invalid');assert.equal(en.pathname,'/en/auth/login');assert.equal(en.searchParams.get('intent'),'provider');assert.equal(en.searchParams.get('returnTo'),'/provider/bookings?page=2');
  const ar=new URL(sessionLoginUrl('/patient/profile'),'https://test.invalid');assert.equal(ar.pathname,'/auth/login');assert.equal(ar.searchParams.get('session'),'expired');assert.equal(sessionLoginUrl('/en/auth/login'),null);
});
test('server guard distinguishes verified expiration from transient failure',async()=>{
  assert.deepEqual(await checkSession({cookieHeader:'jwt=test',readUser:async()=>{throw {status:401,code:'SESSION_EXPIRED'};}}),{state:'expired',user:null});
});
test('cross-tab signal has no credentials, expected-session header protects stale writes',()=>{
  const stored=[];globalThis.window={localStorage:{setItem:(key,value)=>stored.push({key,value})}};
  const events=[];const unsubscribe=subscribeSessionEvents(event=>events.push(event));
  try {observeSessionSuccess('/auth/login',{data:{session:{id:'test-session'},tokens:{refreshToken:'DO-NOT-PERSIST'}}});assert.equal(browserSessionHeaders('/bookings').get('x-tabibi-session-id'),'test-session');assert.equal(browserSessionHeaders('/auth/login').has('x-tabibi-session-id'),false);assert.equal(stored[0].key,SESSION_SIGNAL_KEY);assert.doesNotMatch(stored[0].value,/test-session|DO-NOT-PERSIST/);observeSessionSuccess('/auth/logout',{});assert.equal(browserSessionHeaders('/bookings').has('x-tabibi-session-id'),false);assert.equal(events.length,2);}
  finally {unsubscribe();setCurrentSessionId(null);delete globalThis.window;}
});
test('cross-tab logout signal revalidates a hidden tab if JS can run, never renews', async () => {
  const h=harness();h.coordinator.start();await settle();h.setVisible(false);h.coordinator.hidden();h.server.revoked=true;h.coordinator.revalidate({fresh:true,allowHidden:true,discardActivity:true});await settle();assert.equal(h.endings.length,1);assert.equal(h.renewals.length,0);h.coordinator.stop();
});
