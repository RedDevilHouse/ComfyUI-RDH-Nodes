import assert from 'node:assert/strict';
import {RDH_NAMES, normalizeDefaultTitle,isRDHLabel} from '../web/branding.js';
for(const [kind,base] of Object.entries(RDH_NAMES)){
  for(const title of ['',base,'🔴 '+base+' · v0.6.1',base+' · v0.6.1']){
    assert.equal(normalizeDefaultTitle(title,kind,'0.7.0'),base+' · v0.7.0');
  }
  assert.ok(isRDHLabel(base+' · v0.7.0'));
  assert.equal(normalizeDefaultTitle('My own title',kind,'0.7.0'),'My own title');
  assert.equal(normalizeDefaultTitle('🔴 My own title',kind,'0.7.0'),'🔴 My own title');
}
assert.ok(isRDHLabel('Red Devil House'));
assert.ok(isRDHLabel('Red Devil House ›'));
assert.ok(!isRDHLabel('RED DEVIL HOUSE'));
assert.ok(!isRDHLabel('RDH Prompt notes'));
assert.ok(!isRDHLabel('🔴 RDH Prompt · v0.6.1'));
assert.equal(normalizeDefaultTitle('🔴 RDH Prompt · v0.6.1','Other','0.7.0'),'🔴 RDH Prompt · v0.6.1');
console.log('Branding regressions passed');
