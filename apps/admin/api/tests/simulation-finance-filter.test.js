'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {simulationFinanceFilter:f}=require('../src/utils/simulationFinanceFilter');const id='12345678901234567890abcd';
test('finance filters use validated IDs and exact kinds',()=>assert.deepEqual(f({bookingId:id,kind:'refund',result:'success',providerId:''},x=>'id:'+x),{bookingId:'id:'+id,kind:'refund',result:'success'}));
test('invalid finance filters never broaden query',()=>{for(const input of [{bookingId:'abc'},{kind:'all'},{result:['success']},{providerId:{$ne:null}},{_id:null}])assert.throws(()=>f(input,x=>x),e=>e.statusCode===400);});
