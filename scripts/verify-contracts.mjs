import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { getBookingStatusLabel, getBookingSourceLabel, getCancelledByLabel } from '../apps/admin/web/src/features/bookings/types/index.ts';
import { BOOKING_STATUSES as webStatuses, BOOKING_STATUS_LABELS, BOOKING_SOURCES, CANCELLED_BY } from '../apps/admin/web/src/types/enums.ts';
import { resolveAdminMessage } from '../apps/admin/web/src/features/services/adminMessages.ts';
const require = createRequire(import.meta.url);
const schema = require('../apps/admin/api/src/constants/schema.js');
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const clientStatusSource = read('apps/client/api/src/models/Booking.js').match(/const BOOKING_STATUSES = \[([\s\S]*?)\];/)[1];
const clientStatuses = [...clientStatusSource.matchAll(/"([a-z_]+)"/g)].map(m=>m[1]);
test('every Client booking status can be filtered and labeled by Admin; historic rated still readable',()=>{
 for(const status of clientStatuses){assert.ok(schema.BOOKING_STATUSES.includes(status),status);assert.ok(webStatuses.includes(status),status);assert.notEqual(getBookingStatusLabel(status),status);assert.ok(BOOKING_STATUS_LABELS[status]);}
 assert.ok(schema.BOOKING_STATUSES.includes('rated'));assert.ok(webStatuses.includes('rated'));
});
test('Admin journey statuses and direct booking/administrative cancellation have both languages',()=>{
 for(const [status,ar] of [['provider_on_the_way','مقدم الخدمة في الطريق'],['arrived','وصل مقدم الخدمة']]){const en=getBookingStatusLabel(status);assert.equal(resolveAdminMessage(en,'ar'),ar);assert.equal(resolveAdminMessage(en,'en'),en);}
 assert.deepEqual([...BOOKING_SOURCES],schema.BOOKING_SOURCES);assert.deepEqual([...CANCELLED_BY],schema.CANCELLED_BY);assert.equal(getBookingSourceLabel('direct'),'Direct');assert.equal(getCancelledByLabel('admin'),'Admin');
});
test('both backend templates use same explicit development database',()=>{
 const values=['apps/client/api/.env.example','apps/admin/api/.env.example'].map(p=>read(p).match(/^MONGO_DB_NAME=(.+)$/m)[1].trim());assert.equal(values[0],values[1]);assert.equal(values[0],'tabibi_go_dev');
});
test('private SEO directives and official logo assets remain in both applications',()=>{
 const robots=read('apps/client/web/src/app/robots.js');assert.match(robots,/\/patient\//);assert.match(robots,/\/en\/patient\//);assert.match(read('apps/admin/web/index.html'),/name="robots" content="noindex, nofollow"/);
 for(const p of ['images/brand/wordmark.png','images/brand/icon.png','favicon.ico','favicon.svg','favicon-16x16.png','favicon-32x32.png','favicon-48x48.png','apple-touch-icon.png']){const a=readFileSync(new URL('../apps/client/web/public/'+p,import.meta.url));const b=readFileSync(new URL('../apps/admin/web/public/'+p,import.meta.url));assert.deepEqual(a,b,p);}
});
