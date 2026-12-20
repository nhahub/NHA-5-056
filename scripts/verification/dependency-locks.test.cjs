'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inspect, checkAll } = require('./check-dependency-locks.cjs');
function fixture() {
  const manifest = { name: 'synthetic', version: '1.0.0', dependencies: { demo: '^1.0.0' } };
  const lock = { name: 'synthetic', version: '1.0.0', lockfileVersion: 3, packages: { '': structuredClone(manifest), 'node_modules/demo': {version: '1.1.0', resolved: 'https://example.invalid/demo.tgz', integrity: 'sha512-fixture'} } };
  return { manifest, lock };
}
test('accepts a matching synthetic manifest and lock structure', () => {const {manifest,lock}=fixture(); assert.deepEqual(inspect(manifest,lock),[]);});
test('detects missing root declaration', () => {const {manifest,lock}=fixture(); delete lock.packages[''].dependencies.demo; assert.match(inspect(manifest,lock).join(),/declaration mismatch/);});
test('detects missing package even when root declaration matches', () => {const {manifest,lock}=fixture(); delete lock.packages['node_modules/demo']; assert.match(inspect(manifest,lock).join(),/missing package record/);});
test('detects changed range and extra stale declaration', () => {const {manifest,lock}=fixture(); lock.packages[''].dependencies={demo:'^2.0.0',old:'^1.0.0'}; assert.equal(inspect(manifest,lock).filter(e=>e.includes('declaration mismatch')).length,2);});
test('detects missing integrity metadata', () => {const {manifest,lock}=fixture(); delete lock.packages['node_modules/demo'].integrity; assert.match(inspect(manifest,lock).join(),/Missing resolution\/integrity/);});
test('allows bundled dependencies without separate tarball integrity', () => {const {manifest,lock}=fixture(); lock.packages['node_modules/demo/node_modules/child']={version:'1.0.0',inBundle:true}; assert.deepEqual(inspect(manifest,lock),[]);});
test('detects root name/version drift', () => {const {manifest,lock}=fixture(); lock.version='2.0.0'; assert.match(inspect(manifest,lock).join(),/Root version mismatch/);});
test('rejects absent root metadata and unsupported format', () => {const {manifest}=fixture(); assert.equal(inspect(manifest,{lockfileVersion:2}).length,2);});
test('reports all four app lockfiles from the candidate', () => {const results=checkAll(); assert.equal(results.length,4); assert.ok(results.every(r=>r.records>0));});
