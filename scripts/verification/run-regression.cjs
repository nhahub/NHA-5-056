'use strict';
// Run offline/static suites and the synthetic loopback AI HTTP integration.
// Deliberately excludes the old live/seed entry points and never starts the project.
// Run in a clean extracted test copy without production .env files.
const {readdirSync,existsSync}=require('node:fs');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const apps=['apps/client/api','apps/admin/api','apps/client/web','apps/admin/web','apps/ai/verification'];
for(const dir of apps){for(const name of ['.env','.env.local','.env.production','.env.production.local','.env.test','.env.test.local']){if(existsSync(path.join(root,dir,name))){console.error(`Use a clean test copy: ${dir}/${name} exists.`);process.exit(2);}}}
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/(?:MONGO|REDIS|R2_|AWS_|JWT_|SMTP|SECRET|TOKEN|PASSWORD|GOOGLE_CLIENT|CLAMD|VERIFICATION_AI_URL)/i.test(key)));
const node=process.execPath,py=process.env.TABIBI_TEST_PYTHON||'python';
const files=(dir,re)=>readdirSync(path.join(root,dir,'tests')).filter(f=>re.test(f)).sort().map(f=>'tests/'+f);
const suites=[
 ['Client API',apps[0],node,['--test',...files(apps[0],/\.test\.(cjs|js)$/)]],
 ['Admin API',apps[1],node,['--test',...files(apps[1],/\.test\.js$/)]],
 ['Client Web',apps[2],node,['--test',...files(apps[2],/\.test\.mjs$/)]],
 ['Admin Web',apps[3],node,['--experimental-strip-types','--test',...files(apps[3],/\.(test|check)\.mjs$/)]],
 ['Python AI',apps[4],py,['-m','unittest','discover','-s','tests','-v']],
 ['Loopback HTTP integration','.',node,['--test','scripts/verification/ai-http.integration.cjs']],
 ['Identity fixture acceptance runner','.',py,['scripts/verification/identity-model-acceptance.test.py']],
 ['Identity cohort metrics','.',py,['scripts/verification/identity-cohort-acceptance.test.py']],
 ['Offline movement pilot','.',py,['scripts/verification/active-liveness-pilot.test.py']],
 ['Isolated build configuration regression','.',node,['--test','scripts/verification/isolated-build-env.test.cjs']],
 ['Operational health regression','.',node,['--test','scripts/verification/operational-health.test.cjs']],
 ['Dependency lock guard regression','.',node,['--test','scripts/verification/dependency-locks.test.cjs']],
 ['Finance and database regression','.',node,['--test','scripts/verification/finance-database-regression.test.cjs']],
 ['Security regression','.',node,['--test','scripts/verification/security-regression.test.cjs']],
 ['Upload protection regression','.',node,['--test','scripts/verification/upload-protection.test.cjs']],
 ['Multi-replica regression','.',node,['--test','scripts/verification/multi-replica-regression.test.cjs']],
 ['Admin distributed rate limit regression','.',node,['--test','scripts/verification/admin-distributed-rate-limit.test.cjs']],
];
let failed=false;
for(const [name,dir,cmd,args] of suites){console.log(`\n=== ${name} ===`);const r=spawnSync(cmd,args,{cwd:path.join(root,dir),env:{...env,PYTHONDONTWRITEBYTECODE:'1'},stdio:'inherit',timeout:180000});if(r.status!==0){failed=true;console.error(`${name}: failed or blocked (${r.status ?? r.error?.code ?? r.signal})`);}}
if(failed)process.exitCode=1;
