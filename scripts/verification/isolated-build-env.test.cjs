'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {isolatedBuildEnv}=require('./isolated-build-env.cjs');
test('Client acceptance build satisfies actual production API and site URL contracts',async()=>{
 const {resolveApiConfig,resolveSiteUrl}=await import('../../apps/client/web/src/lib/api/config.mjs');
 assert.throws(()=>resolveApiConfig({NODE_ENV:'production'}));
 assert.throws(()=>resolveSiteUrl(undefined,undefined,'production'));
 const env=isolatedBuildEnv('apps/client/web');
 assert.deepEqual(resolveApiConfig(env),{baseUrl:'http://127.0.0.1:5000/api',origin:'http://127.0.0.1:5000'});
 assert.equal(resolveSiteUrl(env.NEXT_PUBLIC_SITE_URL,undefined,env.NODE_ENV),'http://127.0.0.1:3000');
});
test('Admin acceptance uses first-party API path and a loopback target',()=>{
 assert.deepEqual(isolatedBuildEnv('apps/admin/web'),{NODE_ENV:'production',VITE_API_BASE_URL:'/api/v1',VITE_PROXY_TARGET:'http://127.0.0.1:5001'});
});
test('invalid build target is refused and settings are independent',()=>{
 assert.throws(()=>isolatedBuildEnv('apps/client/api'));
 const env=isolatedBuildEnv('apps/client/web');env.CLIENT_API_URL='https://example.invalid/api';
 assert.equal(isolatedBuildEnv('apps/client/web').CLIENT_API_URL,'http://127.0.0.1:5000/api');
});
