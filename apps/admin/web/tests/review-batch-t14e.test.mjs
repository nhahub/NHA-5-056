import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approveReviewedSequentially} from '../src/features/verification/lib/reviewBatch.ts';

test('human-marked files are approved sequentially, duplicates removed',async()=>{
 const calls=[];const result=await approveReviewedSequentially(['a','a','b'],async id=>{calls.push(id);return true;});
 assert.deepEqual(calls,['a','b']);assert.deepEqual(result,{approved:['a','b'],failed:null});
});
test('first failed decision stops batch and preserves only confirmed outcomes',async()=>{
 const calls=[];const result=await approveReviewedSequentially(['a','b','c'],async id=>{calls.push(id);return id!=='b';});
 assert.deepEqual(calls,['a','b']);assert.deepEqual(result,{approved:['a'],failed:'b'});
});
test('ambiguous rejection is not retried automatically; empty batch is a no-op',async()=>{
 let calls=0;assert.deepEqual(await approveReviewedSequentially(['a','b'],async()=>{calls++;throw Error('network');}),{approved:[],failed:'a'});assert.equal(calls,1);
 assert.deepEqual(await approveReviewedSequentially([],async()=>{throw Error('should not call');}),{approved:[],failed:null});
});
