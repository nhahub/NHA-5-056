'use strict';
// Single entry point for the current automated release gates. Default is read-only plan.
// No real credentials, production data, or deployment are allowed here.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const args=process.argv.slice(2);
const gates=path.join(__dirname,'verification','run-release-gates.cjs');
console.log('Tabibi Go | Release acceptance — automated subset');
console.log('See docs/acceptance/T15-T45-RELEASE-GATES.md for required manual and live checks.');
const result=spawnSync(process.execPath,[gates,...(args.length?args:['--plan'])],{stdio:'inherit'});
process.exitCode=result.status??1;
