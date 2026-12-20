const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fromCairoLocal, cairoParts } = require('../src/utils/cairoTime');
const { pageOf, isObjectId } = require('../src/utils/httpError');
const { toGovernorateKey } = require('../src/utils/governorates');
test('Cairo local appointment round-trips in winter and summer', () => {
  for (const date of ['2026-12-15','2026-07-15']) {
    const instant = fromCairoLocal(date,'14:30');
    assert.ok(instant instanceof Date);
    assert.equal(cairoParts(instant).date,date);
    assert.equal(cairoParts(instant).hhmm,'14:30');
  }
});
test('Impossible appointment dates and times are rejected', () => {
  assert.equal(fromCairoLocal('2026-02-30','14:30'),null);
  assert.equal(fromCairoLocal('2026-12-15','25:00'),null);
});
test('Pagination is bounded; invalid IDs rejected', () => {
  assert.deepEqual(pageOf({page:'-3',limit:'999'}),{page:1,limit:50,skip:0});
  assert.deepEqual(pageOf({page:'bad',limit:'bad'}),{page:1,limit:20,skip:0});
  assert.equal(isObjectId('invalid'),false);
  assert.equal(isObjectId('0123456789abcdef01234567'),true);
});
test('Coverage uses canonical governorate keys', () => {
  assert.equal(toGovernorateKey('السويس'),'suez');
  assert.equal(toGovernorateKey('Suez'),'suez');
  assert.equal(toGovernorateKey('unknown'),null);
});
