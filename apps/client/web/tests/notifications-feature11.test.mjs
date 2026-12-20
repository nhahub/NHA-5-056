import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationDestination as dest} from '../src/features/notifications/services/destination.mjs';
const id='a'.repeat(24);
test('booking and chat navigation use only the current authenticated workspace',()=>{assert.equal(dest({referenceType:'booking',referenceId:id},'patient'),`/patient/bookings/${id}`);assert.equal(dest({referenceType:'booking',referenceId:id},'provider'),`/provider/visits/${id}`);assert.equal(dest({referenceType:'booking',referenceId:id,type:'chat_message'},'provider'),`/provider/messages/booking/${id}`);});
test('registration, service applications, and report destinations map to existing routes',()=>{assert.equal(dest({referenceType:'application',referenceId:id,type:'application_decision'},'provider'),'/provider/setup');assert.equal(dest({referenceType:'service_access',referenceId:id},'provider'),`/provider/applications/${id}`);assert.equal(dest({referenceType:'report',referenceId:id},'patient'),`/patient/reports/${id}`);});
test('untrusted ids and external navigation references cannot escape the workspace',()=>{assert.equal(dest({referenceType:'booking',referenceId:'../../admin'},'patient'),null);assert.equal(dest({referenceType:'unknown',link:'https://example.invalid'},'provider'),null);assert.equal(dest({referenceType:'booking',referenceId:id},'admin'),null);});

test('review moderation destinations remain in both authorized role workspaces',()=>{assert.equal(dest({referenceType:'review',referenceId:id},'patient'),'/patient/reviews');assert.equal(dest({referenceType:'review',referenceId:id},'provider'),'/provider/reviews');assert.equal(dest({referenceType:'review',referenceId:id},'admin'),null);});
