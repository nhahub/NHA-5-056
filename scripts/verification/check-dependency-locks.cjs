'use strict';
// Read-only structural check. npm ci is still required to validate the actual dependency tree.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const apps = ['apps/client/api', 'apps/admin/api', 'apps/client/web', 'apps/admin/web'];
const sections = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
function inspect(manifest, lock) {
  const errors = [];
  if (lock.lockfileVersion !== 3) errors.push('Expected lockfileVersion 3');
  const packages = lock.packages;
  if (!packages || typeof packages !== 'object' || !packages['']) {
    errors.push('Missing lockfile root package');
    return errors;
  }
  for (const field of ['name', 'version']) {
    if (manifest[field] !== packages[''][field] || manifest[field] !== lock[field]) errors.push(`Root ${field} mismatch`);
  }
  for (const section of sections) {
    const declared = manifest[section] || {};
    const locked = packages[''][section] || {};
    for (const name of new Set([...Object.keys(declared), ...Object.keys(locked)])) {
      if (declared[name] !== locked[name]) errors.push(`${section}: declaration mismatch for ${name}`);
      if (Object.hasOwn(declared, name) && !packages[`node_modules/${name}`] && section !== 'optionalDependencies' && !(section === 'peerDependencies' && manifest.peerDependenciesMeta?.[name]?.optional)) {
        errors.push(`${section}: missing package record for ${name}`);
      }
    }
  }
  for (const [location, item] of Object.entries(packages)) {
    if (!location || item.inBundle || item.link) continue;
    if (!item.version) errors.push(`Missing version: ${location}`);
    if (!item.resolved || !item.integrity) errors.push(`Missing resolution/integrity: ${location}`);
  }
  return errors;
}
function checkAll(projectRoot = root) {
  return apps.map(app => {
    try {
      const read = name => JSON.parse(fs.readFileSync(path.join(projectRoot, app, name), 'utf8'));
      const manifest = read('package.json'), lock = read('package-lock.json');
      return { app, records: Object.keys(lock.packages || {}).filter(Boolean).length, errors: inspect(manifest, lock) };
    } catch (err) { return { app, records: 0, errors: [`Cannot read/parse dependency files (${err.code || err.name})`] }; }
  });
}
if (require.main === module) {
  if (process.argv.length > 2) { console.error('Usage: node scripts/verification/check-dependency-locks.cjs'); process.exitCode = 2; }
  else {
    const results = checkAll();
    for (const result of results) {
      console.log(`${result.errors.length ? 'BLOCKED' : 'PASS (structure only)'} ${result.app}: ${result.records} package records`);
      for (const error of result.errors) console.error(`  - ${error}`);
    }
    console.log('This does not install dependencies, verify package bytes, resolve semver/peers, or audit vulnerabilities.');
    process.exitCode = results.some(r => r.errors.length) ? 1 : 0;
  }
}
module.exports = { inspect, checkAll };
