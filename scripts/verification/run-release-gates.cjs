'use strict';
// Draft local acceptance runner. This is not a deployment or a production certificate.
// Run only in a separate clean test copy. No app starts, seed scripts, migration, or real cloud access.
const { existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { isolatedBuildEnv } = require('./isolated-build-env.cjs');
const root = path.resolve(__dirname, '../..');
const apps = ['apps/client/api','apps/admin/api','apps/client/web','apps/admin/web'];
const argv = process.argv.slice(2);
const flags = new Set(argv);
const supported = ['--plan','--run','--install','--local-services'];
const stages = ['Dependency and runtime preflight','Available regression suites (four apps + AI HTTP)','Client/Admin Web lint and production builds','Admin Web component tests','Disposable loopback MongoDB and Redis integration (explicit opt-in)','Read-only evidence inventory/reconciliation plan; actual isolated storage run remains separate'];
function stop(message) { console.error(message); process.exit(2); }
if (argv.some(arg => !supported.includes(arg))) stop('Unknown option. Use --plan for the current gate list.');
if (!flags.has('--run') || flags.has('--plan')) {
  console.log(stages.map((stage,i)=>`${i+1}. ${stage}`).join('\n'));
  console.log('This is only the automated subset; real AI, R2, ClamAV, physical mobile, app browser E2E, migration and load/security acceptance remain separate gates.');
  process.exit(0);
}
if (process.env.NODE_ENV === 'production') stop('Refusing production mode.');
for (const dir of ['.',...apps,'apps/ai/verification']) {
  for (const name of ['.env','.env.local','.env.production','.env.production.local','.env.development','.env.development.local','.env.test','.env.test.local']) {
    if (existsSync(path.join(root,dir,name))) stop(`Use a clean test copy without ${dir}/${name}.`);
  }
}
const [major,minor,patch] = process.versions.node.split('.').map(Number);
if (major !== 22 || minor < 22 || (minor === 22 && patch < 2)) stop('Node 22.22.2 or a compatible newer 22.x release required.');
const py = process.env.TABIBI_TEST_PYTHON || 'python';
// Keep toolchain paths but remove externally configured application credentials and hooks.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/(?:MONGO|REDIS|R2_|AWS_|JWT_|SMTP|SECRET|TOKEN|PASSWORD|GOOGLE_CLIENT|CLAMD|VERIFICATION_AI_URL|NODE_OPTIONS|CLIENT_API_URL|ADMIN_API_URL|PROXY_TARGET|NEXT_PUBLIC_|VITE_|TABIBI_LOCAL_|TABIBI_LIVE_|TABIBI_TEST_)/i.test(key)));
Object.assign(env,{NODE_ENV:'test',PYTHONDONTWRITEBYTECODE:'1',NEXT_TELEMETRY_DISABLED:'1',TABIBI_TEST_PYTHON:py});
const result = [];
function run(name, cmd, args, dir='.', options={}) {
  console.log(`\n=== ${name} ===`);
  const output = spawnSync(cmd,args,{cwd:path.join(root,dir),env:{...env,...options.env},stdio:'inherit',timeout:options.timeout||300000,...(options.shell ? {shell:true}: {})});
  const pass = output.status === 0;
  result.push({name,status:pass?'PASS':'FAIL / BLOCKED',exit:output.status ?? output.error?.code ?? output.signal});
  return pass;
}
const npm = process.platform==='win32'?'npm.cmd':'npm';
const npmRun = (name,args,dir) => run(name,npm,args,dir,{shell:process.platform==='win32',timeout:900000, ...(args[0]==='run' && args[1]==='build' ? {env:isolatedBuildEnv(dir)} : {})});
run('Evidence inventory plan',process.execPath,['apps/client/api/scripts/audit-verification-evidence.cjs','--plan']);
run('Evidence reconciliation plan',process.execPath,['apps/client/api/scripts/reconcile-verification-evidence.cjs','--plan']);
let installed=run('Dependency lock structure',process.execPath,['scripts/verification/check-dependency-locks.cjs']);
if (!installed) {
  console.error('Repair and review dependency lockfiles before install/build gates. See docs/acceptance/DEPENDENCIES-11.6.md.');
} else if (flags.has('--install')) {
  for (const app of apps) installed=npmRun(`${app} npm ci`,['ci','--no-audit','--no-fund'],app)&&installed;
} else {
  for (const app of apps) if (!existsSync(path.join(root,app,'node_modules'))) {result.push({name:`${app} dependencies`,status:'BLOCKED',exit:'missing'});installed=false;}
}
if (installed) {
  run('Python AI exact dependency pins',py,['scripts/verification/check-python-dependencies.py']);
  run('Regression',process.execPath,['scripts/verification/run-regression.cjs'],'.',{timeout:1200000});
  run('Browser safety guards',py,['scripts/verification/live-guards.test.py']);
  for (const app of apps.slice(2)) {
    npmRun(`${app} lint`,['run','lint'],app);
    npmRun(`${app} build`,['run','build'],app);
  }
  npmRun('Admin Web component tests',['test'],'apps/admin/web');
  if (flags.has('--local-services')) {
    function port(key) {
      const val=process.env[key];
      if(!/^[0-9]{1,5}$/.test(val||'')||Number(val)<1||Number(val)>65535)stop(`Specify a disposable loopback port in ${key}.`);
      return val;
    }
    const mongoPort=port('TABIBI_TEST_MONGO_PORT'), redisPort=port('TABIBI_TEST_REDIS_PORT');
    const replica=process.env.TABIBI_TEST_REPLICA_SET||'rs0';
    if(!/^[A-Za-z0-9_-]{1,40}$/.test(replica))stop('Invalid replica set name.');
    run('Disposable Mongo transaction integration',process.execPath,['--test','scripts/verification/patient-mongo.integration.cjs'],'.',{env:{TABIBI_LOCAL_VERIFICATION_TEST:'1',TABIBI_TEST_MONGO_PORT:mongoPort,TABIBI_TEST_REPLICA_SET:replica}});
    run('Disposable password reset and auth rate integration',process.execPath,['--test','scripts/verification/security-mongo.integration.cjs'],'.',{env:{TABIBI_LOCAL_SECURITY_TEST:'1',TABIBI_TEST_MONGO_PORT:mongoPort,TABIBI_TEST_REPLICA_SET:replica,JWT_ACCESS_SECRET:require('node:crypto').randomBytes(32).toString('hex')}});
    run('Disposable Admin rate limit integration',process.execPath,['--test','scripts/verification/admin-rate-mongo.integration.cjs'],'.',{env:{TABIBI_LOCAL_ADMIN_RATE_TEST:'1',TABIBI_TEST_MONGO_PORT:mongoPort,TABIBI_TEST_REPLICA_SET:replica}});
    run('Disposable multi-replica Mongo integration',process.execPath,['--test','scripts/verification/multi-replica-mongo.integration.cjs'],'.',{env:{TABIBI_LOCAL_MULTI_REPLICA_TEST:'1',TABIBI_TEST_MONGO_PORT:mongoPort,TABIBI_TEST_REPLICA_SET:replica}});
    run('Disposable Redis integration',process.execPath,['--test','scripts/verification/redis-queue.integration.cjs'],'.',{env:{TABIBI_LOCAL_REDIS_TEST:'1',TABIBI_TEST_REDIS_PORT:redisPort}});
  } else result.push({name:'Real loopback Mongo/Redis',status:'NOT RUN',exit:'explicit opt-in required'});
}
console.table(result);
console.log('Final acceptance remains BLOCKED until the separate live model, storage, camera/browser, migration, privacy, performance and security gates pass.');
// Do not advertise a green release based on only a subset.
// 0 is deliberately reserved for a later full acceptance runner.
process.exitCode = result.some(row=>row.status==='FAIL / BLOCKED'||row.status==='BLOCKED')?1:2;
