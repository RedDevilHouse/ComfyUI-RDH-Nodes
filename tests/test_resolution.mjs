import {calculateResolution} from '../web/resolution.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const fixtures=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
for (const [args,expected] of fixtures) {
 const {w,h}=calculateResolution(...args); assert.deepEqual([w,h],expected);
}
assert.throws(()=>calculateResolution(0,'1:1',1,1,'8'));
assert.deepEqual(calculateResolution(4096,'1:1',1,1,'8'),{w:64,h:64,pixels:4096,delta:0});
assert.deepEqual(calculateResolution(16777216,'1:1',1,1,'64'),{w:4096,h:4096,pixels:16777216,delta:0});
assert.deepEqual([calculateResolution(4096,'Custom',81,64,'16').w,calculateResolution(4096,'Custom',81,64,'16').h],[80,64]);
assert.throws(()=>calculateResolution(4095,'1:1',1,1,'8'));
assert.throws(()=>calculateResolution(16777217,'1:1',1,1,'8'));
assert.throws(()=>calculateResolution(1048576,'1:1',1,1,'24'));
assert.throws(()=>calculateResolution(16777216,'Custom',1000,1,'8'));
console.log(`${fixtures.length} parity cases passed; budget boundaries, tie rounding, and invalid inputs checked.`);

// Connected IMAGE uses the proportional fit and minimal symmetric padding.
const {calculateImageGeometry}=await import('../web/resolution.js');
assert.deepEqual(calculateImageGeometry(500000,1536,1024,32),{w:864,h:576,cw:864,ch:576,padding:[0,0,0,0]});
assert.deepEqual(calculateImageGeometry(985088,1014,1448,16),{w:832,h:1184,cw:829,ch:1184,padding:[1,2,0,0]});
for(const [width,height] of [[1000,700],[700,1000],[6000,100],[100,6000]])for(const m of [8,16,32,64]){
  const {w,h,cw,ch,padding}=calculateImageGeometry(500000,width,height,m);
  assert.equal(w%m,0); assert.equal(h%m,0);
  assert.ok(w-cw<m&&h-ch<m);
  assert.ok(Math.abs(padding[0]-padding[1])<=1&&Math.abs(padding[2]-padding[3])<=1);
}
