import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { allowsStaff, canDelegateStaffPermission } from '../src/lib/staffPermissions.ts';
import { PERMISSION_AREAS } from '../src/types/enums.ts';
import { resolveAdminMessage } from '../src/features/services/adminMessages.ts';
const require=createRequire(import.meta.url);
const { allows,canGrant }=require('../../api/src/security/staffPermissions.js');
const { PERMISSIONS }=require('../../api/src/constants/roles.js');
const key='staff_create_admin';
test('canonical permission registry matches backend',()=>assert.deepEqual([...PERMISSION_AREAS].sort(),[...PERMISSIONS].sort()));
test('frontend authorization parity for every role, empty/single/all grants and unknown permission',()=>{
 let count=0;for(const role of ['owner','super-admin','admin','guest',null])for(const grants of [[],...PERMISSIONS.map(p=>[p]),PERMISSIONS,PERMISSIONS.filter(p=>p!==key)])for(const p of [...PERMISSIONS,'unknown']){assert.equal(allowsStaff(role,grants,p),allows({role,permissions:grants},p),`${role}/${grants}/${p}`);count++;} assert.equal(count,3120);
});
test('owner-only delegation is shown exclusively for super admin target',()=>{
 for(const role of ['owner','super-admin','admin','guest'])for(const target of ['super-admin','admin','owner'])for(const grants of [[],[key],PERMISSIONS])assert.equal(canDelegateStaffPermission(role,grants,target,key),canGrant({role,permissions:grants},key)&&target==='super-admin');
});
test('new creation label and denial messages are bilingual',()=>{for(const message of ['Create admin accounts','Owner authorization is required to create admin accounts','Only a Super Admin can receive the Create Admin Accounts permission','Only the Owner may change the Create Admin Accounts permission'])assert.notEqual(resolveAdminMessage(message,'ar'),message);});
