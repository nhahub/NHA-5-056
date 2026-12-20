'use strict';
// Run from project root: node scripts/validate-community.cjs --sync-lock
// Copies the four apps to a disposable directory. No server, seed, reset or migration is started.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname,'..');
const syncLock=process.argv.includes('--sync-lock');
const apps = ['apps/client/api','apps/admin/api','apps/client/web','apps/admin/web'];
const omit = new Set(['node_modules','.git','.next','dist','build','coverage','storage','uploads','.turbo','.cache','logs']);
const keepEnv = new Set(['.env.example','.env.sample','.env.template']);
function allowed(src) {
  const name = path.basename(src);
  if (omit.has(name) || (name.startsWith('.env') && !keepEnv.has(name)) || /\.(pem|key|pfx|p12)$/i.test(name)) return false;
  return !fs.lstatSync(src).isSymbolicLink();
}
for (const app of apps) {
  if (!fs.existsSync(path.join(root,app,'package-lock.json'))) {
    console.error('Missing package-lock.json:',app,'Project root:',root); process.exit(2);
  }
}
const scratch = fs.mkdtempSync(path.join(os.tmpdir(),'tabibi-community-check-'));
const output = fs.mkdtempSync(path.join(os.tmpdir(),'tabibi-community-results-'));
const results=[];
const env = {};
const allow = /^(path|pathext|systemroot|windir|comspec|home|userprofile|appdata|localappdata|temp|tmp|tmpdir|systemdrive|programfiles(?:\(x86\))?|programdata|number_of_processors|processor_architecture|lang|lc_all|http_proxy|https_proxy|no_proxy)$/i;
for (const [key,value] of Object.entries(process.env)) if (allow.test(key)) env[key]=value;
Object.assign(env,{
  NODE_ENV:'test',
  CI:'true',
  NEXT_TELEMETRY_DISABLED:'1',
  CLIENT_API_URL:'http://127.0.0.1:1/api',
  NEXT_PUBLIC_SITE_URL:'http://localhost:3000',
  VITE_PROXY_TARGET:'http://127.0.0.1:1',
  MONGO_URI:'mongodb://127.0.0.1:1/tabibi_validation_no_live_db',
  COMMUNITY_MONGODB_URI:'mongodb://127.0.0.1:1/tabibi_validation_no_live_db',
  NEXT_PUBLIC_COMMUNITY_ENABLED:'false',VITE_COMMUNITY_ENABLED:'false',COMMUNITY_ENABLED:'false',
  npm_config_fetch_retries:'1',npm_config_fetch_timeout:'60000',
});
function run(app,label,cmd,args,extra={}) {
  const log=path.join(output,`${app.replaceAll('/','-')}-${label}.log`);
  const fd=fs.openSync(log,'w');
  const windowsNpm=process.platform==='win32'&&cmd==='npm';
  const r=spawnSync(windowsNpm?'npm.cmd':cmd,args,{
    cwd:path.join(scratch,app),env:{...env,...extra},stdio:['ignore',fd,fd],
    shell:windowsNpm,timeout:900000,windowsHide:true,
  });
  fs.closeSync(fd);
  const result={app,check:label,status:r.status===0?'pass':'fail',exitCode:r.status,error:r.error?.code||null,log:path.basename(log)};
  results.push(result);console.log(`${app} ${label}: ${result.status}`);return r.status===0;
}
function blocked(app,check,reason) { results.push({app,check,status:'blocked',reason}); }
try {
  for (const app of apps) fs.cpSync(path.join(root,app),path.join(scratch,app),{recursive:true,filter:allowed});
  const ready=new Map();
  for (const app of apps) {
    const command=app==='apps/client/api'&&syncLock?'install':'ci';
    ready.set(app,run(app,'install','npm',[command,'--include=dev','--no-audit','--no-fund'],{NODE_ENV:'development'}));
    if(ready.get(app)&&app==='apps/client/api'&&syncLock){
      fs.copyFileSync(path.join(scratch,app,'package-lock.json'),path.join(root,app,'package-lock.json'));
      console.log('Client API lockfile synchronized from successful clean install.');
    }
  }
  for(const app of apps){
    if(!ready.get(app)){blocked(app,'tests','dependency installation failed');if(app.endsWith('/web'))blocked(app,'build','dependency installation failed');blocked(app,'dependency-audit','dependency installation failed');continue;}
    const cwd=path.join(scratch,app);
    if(app==='apps/admin/web')run(app,'tests','npm',['test']);
    else {
      const files=fs.readdirSync(path.join(cwd,'tests')).filter(f=>/\.test\.(cjs|mjs|js)$/.test(f)).sort().map(f=>path.join('tests',f));
      // Explicit test filenames only: no *.integration.cjs, browser smoke, seed or reset scripts.
      run(app,'tests',process.execPath,['--test',...files]);
    }
    if(app==='apps/client/web') run(app,'localization',process.execPath,['scripts/check-localization.cjs']);
    if(app.endsWith('/web')) run(app,'build','npm',['run','build'],{NODE_ENV:'production',NEXT_PUBLIC_COMMUNITY_ENABLED:'true',VITE_COMMUNITY_ENABLED:'true'});
    run(app,'dependency-audit','npm',['audit','--audit-level=high','--json']);
  }
  // Next build may need a reachable isolated fixture API and original public assets. A failed build remains a failed gate.
  const summary={node:process.version,apps,results,notes:['Tests are isolated from the existing environment and data.','No live integration or load test executed.','Builds use an intentionally unavailable upstream; if a Next build requires data, use an isolated test API later.','No source files in the project were overwritten, except the Client API lockfile when explicitly requested using --sync-lock.']};
  fs.writeFileSync(path.join(output,'summary.json'),JSON.stringify(summary,null,2));
  console.log('\nResults directory:',output);
  process.exitCode=results.some(r=>r.status!=='pass')?1:0;
} finally {
  // Delete only the scratch directory created above, never the source tree or logs.
  fs.rmSync(scratch,{recursive:true,force:true,maxRetries:3});
}
