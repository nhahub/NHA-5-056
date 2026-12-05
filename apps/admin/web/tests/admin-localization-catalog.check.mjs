import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_MESSAGES, resolveAdminMessage } from '../src/features/services/adminMessages.ts';
test('every catalog key has a nonempty message and matching interpolation parameters',()=>{for(const [k,v] of Object.entries(ADMIN_MESSAGES)){assert.ok(k.trim());assert.ok(v.trim());const params=s=>[...new Set([...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]))].sort();assert.deepEqual(params(k),params(v),k)}});
test('English and Arabic resolve to correct dashboard labels',()=>{assert.equal(resolveAdminMessage('Dashboard','en'),'Dashboard');assert.equal(resolveAdminMessage('Dashboard','ar'),'لوحة التحكم');assert.equal(resolveAdminMessage('Approved','ar'),'معتمد')});
test('parameter interpolation preserves user-entered names and identifiers',()=>{const p={p0:'Alex محمد <42>'};assert.equal(resolveAdminMessage("Review {p0}'s application",'ar',p),'مراجعة طلب Alex محمد <42>');assert.equal(resolveAdminMessage("Review {p0}'s application",'en',p),"Review Alex محمد <42>'s application")});
test('unknown keys remain visible instead of inventing a translation',()=>{assert.equal(resolveAdminMessage('UNREGISTERED_STATUS','ar'),'UNREGISTERED_STATUS');assert.equal(resolveAdminMessage('constructor','ar'),'constructor')});
test('missing parameter remains detectable; zero is preserved',()=>{assert.equal(resolveAdminMessage('{count} identity-verified','ar',{count:0}),'0 تم التحقق من هويتهم');assert.match(resolveAdminMessage('{count} identity-verified','ar'),/\{count\}/)});
