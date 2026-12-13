'use strict';
const assert = require('node:assert/strict');
require('./runtime_day_patchbay.js');
const {html,bind}=globalThis.TechOpsPatchBay;

function mount(state) {
  const source=html(Object.freeze(state));
  const note={}, actions=[];
  const buttons=[...source.matchAll(/<button [^>]*?data-patch-(trace|inspect|seat)(?:="(\d+)")?/g)].map(([,kind,value])=>{
    const key='patch'+kind[0].toUpperCase()+kind.slice(1);
    return {dataset:{[key]:value||''},setAttribute(){},click(){this.onclick();}};
  });
  const wire={dataset:{jack:'07'},ownerSVGElement:{getBoundingClientRect:()=>({top:20,height:224})}};
  const bay={
    matches:q=>q==='.pb',dataset:{highlight:state.traced?'07':''},querySelector:()=>note,
    querySelectorAll:q=>q==='button'?buttons:[wire]
  };
  bind(bay,state,a=>actions.push(a));
  const press=(k,v='')=>buttons.find(b=>b.dataset[k]===v).click();
  return {bay,note,wire,actions,source,buttons,press};
}

const initial=mount({});
assert.equal(initial.buttons.length,8);
assert.doesNotMatch(initial.source,/pb-zoom|data-patch-seat|contacts|NaN|undefined/);
for(const jack of ['03','08','12']){
  initial.press('patchTrace',jack);
  assert.match(initial.note.textContent,/Leave it connected/);
}
for(const port of ['05','06','07','08'])initial.press('patchInspect',port);
assert.deepEqual(initial.actions,[]);
initial.wire.onclick({clientY:65});
initial.press('patchTrace','07');
assert.deepEqual(initial.actions,['trace'],'one transition per render');
const traced=mount({traced:true});
traced.press('patchInspect','06');
assert.deepEqual(traced.actions,[]);
traced.wire.onclick({clientY:201});
assert.deepEqual(traced.actions,['inspect']);
const inspected=mount({traced:true,inspected:true});
assert.match(inspected.source,/partially seated/);
assert.doesNotMatch(inspected.source,/data-patch-seat/);
const auth={traced:true,inspected:true,authorized:true};
const work=mount(auth);
work.press('patchTrace','08');
work.press('patchSeat');
assert.deepEqual(work.actions,[],'cannot seat a different lead');
work.press('patchInspect','07');
work.press('patchSeat');
work.press('patchSeat');
assert.deepEqual(work.actions,['seat']);
const stale=mount(auth);
stale.bay.isConnected=false;
stale.press('patchSeat');
assert.deepEqual(stale.actions,[]);
const end=mount({...auth,fixed:true});
assert.match(end.source,/4 links up/);
assert.doesNotMatch(end.source,/data-patch-seat|partially seated/);
for(const b of end.buttons)b.click();
assert.deepEqual(end.actions,[]);
for(const invalid of [{authorized:true},{...auth,traced:false},{...auth,authorized:'true'},{...auth,inspected:false}]){
  assert.doesNotMatch(html(invalid),/data-patch-seat/);
}
console.log('West Wing patch bay passed trace, inspection, safe selection, authority and replay checks.');
