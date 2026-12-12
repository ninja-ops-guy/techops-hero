import assert from 'node:assert/strict';
import vm from 'node:vm';
import test from 'node:test';
import {enterLocalHiddenBay, localHiddenBayExitSnapshot, openCoopTitle, moveLocalPlayer} from './good_dogs_coop_exit.mjs';

function world() {
  const root = {
    NM: {x:1440,vx:0,_gbWaldoTrailComplete:true,_v736:{m:1,active:'katrin',
      partner:{x:1410,vx:0},chars:{katrin:{hp:100},manchez:{hp:120}}}},
    S: {nightMode:true,inDialog:false,meta:{_v736:{m:1}}},
    TechOpsLevelRegistry: {goodDogsMission:()=>({target:1460})},
    TechOpsGoodDogsCoop: {mode:()=> 'local',complete:()=>true,blocked:()=>false}
  };
  const context=vm.createContext({window:root});
  const invoke=(fn,arg)=>{context.arg=arg;return vm.runInContext(`(${fn.toString()})(arg)`,context);};
  return {root,invoke,snapshot:(arg=false)=>invoke(localHiddenBayExitSnapshot,arg)};
}

// These are driver/VM tests, not a substitute for the full-page browser suites.
function driver(options={}) {
  const h=world(),events=[],waits=[],pressed=[],disposed=[];
  const handle=value=>({jsonValue:async()=>value,dispose:async()=>{disposed.push(value);}});
  const page={
    evaluate:async(fn,arg)=>h.invoke(fn,arg),
    keyboard:{press:async key=>{pressed.push(key);events.push('use');if(!options.noAdvance)h.root.S.meta._v736.m=2;}},
    waitForFunction:async(fn,arg,config)=>{
      waits.push({arg,config});events.push(arg===true?'ready':'advanced');
      if(arg===true&&options.beforeGate)options.beforeGate(h.root);
      const value=h.invoke(fn,arg);
      if(!value)throw Error('predicate timeout');
      return handle(value);
    }
  };
  const move=async(received,target,config)=>{
    assert.equal(received,page);events.push('move-'+config.player);
    assert.equal(config.tolerance,5);
    if(config.player===2)h.root.NM._v736.partner.x=target;
    else h.root.NM.x=target-(options.p1SettleBack||0);
  };
  return {...h,page,move,events,waits,pressed,disposed};
}

test('missing runtime state fails closed without inventing a dogs array',()=>{
  const c=vm.createContext({window:{}});
  const state=vm.runInContext(`(${localHiddenBayExitSnapshot.toString()})()`,c);
  assert.equal(state.ready,false);assert.equal(state.settled,false);
});
test('#846 final coordinates are not exit ready',()=>{
  const h=world();h.root.NM.x=1418.63;h.root.NM._v736.partner.x=1400.56;
  assert.equal(h.snapshot().ready,false);assert.equal(h.snapshot(true),false);
});
test('production threshold is inclusive at 1425, not below it',()=>{
  const h=world();h.root.NM.x=1424.999;assert.equal(h.snapshot().ready,false);
  h.root.NM.x=1425;assert.equal(h.snapshot().ready,true);
});
test('regroup tolerance is strictly below 180, not 100',()=>{
  const h=world();h.root.NM.x=1440;
  for(const distance of [100,150,179.999]){
    h.root.NM._v736.partner.x=1440-distance;assert.equal(h.snapshot().ready,true);
  }
  h.root.NM._v736.partner.x=1260;assert.equal(h.snapshot().ready,false);
});
test('exit threshold follows the level registry target',()=>{
  const h=world();h.root.TechOpsLevelRegistry.goodDogsMission=()=>({target:1560});
  assert.equal(h.snapshot().exitX,1525);assert.equal(h.snapshot().ready,false);
  h.root.NM.x=1525;assert.equal(h.snapshot().ready,true);
});
test('trail and pair-puzzle completion are both mandatory',()=>{
  const h=world();h.root.NM._gbWaldoTrailComplete=false;assert.equal(h.snapshot().ready,false);
  h.root.NM._gbWaldoTrailComplete=true;h.root.TechOpsGoodDogsCoop.complete=()=>false;
  assert.equal(h.snapshot().ready,false);
});
test('wrong mission, mode, dialog and transition ownership reject USE',()=>{
  const cases=[r=>r.NM._v736.m=2,r=>r.S.meta._v736.m=2,r=>r.S.nightMode=false,
    r=>r.TechOpsGoodDogsCoop.mode=()=> 'solo',r=>r.S.inDialog=true,
    r=>r.NM._v736.ending=true,r=>r.NM._v736.resolving=true,
    r=>r.TechOpsGoodDogsCoop.blocked=()=>true];
  for(const change of cases){const h=world();change(h.root);assert.equal(h.snapshot(true),false);}
});
test('downed/out/dead dogs cannot accidentally invoke revive instead of exit',()=>{
  for(const id of ['katrin','manchez'])for(const [field,value] of [['downed',true],['out',true],['hp',0]]){
    const h=world();h.root.NM._v736.chars[id][field]=value;assert.equal(h.snapshot().ready,false);
  }
});
test('invalid coordinates fail closed',()=>{
  for(const value of [NaN,Infinity,null,undefined,'1440']){
    const h=world();h.root.NM.x=value;assert.equal(h.snapshot().ready,false);
  }
});
test('a threshold crossing while drifting is not a settled readiness sample',()=>{
  const h=world();h.root.NM.vx=-1;
  assert.equal(h.snapshot().ready,true);assert.equal(h.snapshot().settled,false);assert.equal(h.snapshot(true),false);
  h.root.NM.vx=0;h.root.NM._v736.partner.vx=.1;assert.equal(h.snapshot(true),false);
  h.root.NM._v736.partner.vx=0;assert.equal(h.snapshot(true).ready,true);
});
test('snapshot has no gameplay or save-state writes',()=>{
  const h=world(),before=JSON.stringify({NM:h.root.NM,S:h.root.S});h.snapshot();h.snapshot(true);
  assert.equal(JSON.stringify({NM:h.root.NM,S:h.root.S}),before);
});
test('P2 moves first, P1 last, predicate precedes exactly one real USE',async()=>{
  const h=driver();const result=await enterLocalHiddenBay(h.page,h.move);
  assert.deepEqual(h.events,['move-2','move-1','ready','use','advanced']);
  assert.deepEqual(h.pressed,['KeyE']);assert.equal(result.before.ready,true);
  assert.equal(result.before.x,1455);assert.equal(result.before.partnerX,1410);
  assert.equal(result.after.metaMission,2);assert.equal(h.disposed.length,2);
  assert.deepEqual(h.waits,[{arg:true,config:{timeout:5000}},{arg:null,config:{timeout:5000}}]);
});
test('#888 settlement pullback remains safely inside the exit threshold',async()=>{
  const h=driver({p1SettleBack:17});
  const result=await enterLocalHiddenBay(h.page,h.move);
  assert.equal(result.before.x,1438);
  assert.equal(result.before.exitX,1425);
  assert.equal(result.before.ready,true);
  assert.deepEqual(h.pressed,['KeyE']);
});
test('drift below threshold before the gate never sends USE or retries',async()=>{
  const h=driver({beforeGate:r=>{r.NM.x=1418.63;r.NM._v736.partner.x=1400.56;}});
  await assert.rejects(enterLocalHiddenBay(h.page,h.move),e=>{
    assert.equal(e.exitEvidence.before,null);assert.equal(e.exitEvidence.observed.x,1418.63);return true;
  });
  assert.deepEqual(h.pressed,[]);assert.equal(h.root.S.meta._v736.m,1);
});
test('failed M2 confirmation preserves evidence and does not repeat the interaction',async()=>{
  const h=driver({noAdvance:true});
  await assert.rejects(enterLocalHiddenBay(h.page,h.move),e=>{
    assert.equal(e.exitEvidence.before.ready,true);assert.equal(e.exitEvidence.observed.metaMission,1);return true;
  });
  assert.deepEqual(h.pressed,['KeyE']);
});
test('movement targets also track a changed registry target',async()=>{
  const h=driver();h.root.TechOpsLevelRegistry.goodDogsMission=()=>({target:1560});
  const result=await enterLocalHiddenBay(h.page,h.move);
  assert.equal(result.before.x,1555);assert.equal(result.before.partnerX,1510);assert.equal(result.before.exitX,1525);
});

// The dynamically loaded title authority is *only* installed when the held
// response is released. An early authority wait recreates the circular gate.
function delayedTitle({acceptEarly = false, version = 16, deps = true, miss = false, fail = false} = {}) {
  const events = [], evidence = {};
  const win = {__productionTitleReadiness:{ready:false}};
  const button = {disabled:true,click(){
    events.push('early');
    if (acceptEarly) win.NM = {_v736:{}};
  }};
  const document = {querySelector(sel){
    if (sel === '#btn-v736') return button;
    if (sel.includes('production_wrapper_guard.js')) return {};
    return null;
  }};
  const run = fn => vm.runInNewContext('('+fn.toString()+')()', {window:win,document});
  const resume = () => {
    events.push('continued');
    win.TechOpsGoodBoysButtonHardFix = {VERSION:version, depsReady:()=>deps};
    button.disabled = false;
    win.__productionTitleReadiness.ready = true;
  };
  let route, pending;
  const page = {
    async route(pattern, fn){
      assert(pattern.test('http://test/production_wrapper_guard.js?v=1'));
      assert(pattern.test('http://test/production_wrapper_guard.js'));
      route=fn;
    },
    async goto(url, options){
      assert.equal(options.waitUntil,'domcontentloaded');
      assert(options.timeout>10000 && options.timeout<=60000);
      if (route && !miss) pending = route({continue:resume});
      if (!route) resume();
      if (fail) throw new Error('navigation failed');
    },
    async waitForFunction(fn, arg, options){
      assert.equal(options.timeout,20000);
      if (!run(fn)) throw new Error('predicate unsatisfied');
      events.push(button.disabled?'disabled':'ready');
      return {dispose:async()=>{}};
    },
    async evaluate(fn){return run(fn);},
    async waitForTimeout(){},
    async unroute(pattern, fn){
      assert.equal(route,fn);
      if (pending) assert.equal(events.at(-1),'continued','must drain the held request before unroute');
      events.push('cleanup');
    }
  };
  return {events,evidence,open:mode=>openCoopTitle(page,'http://test/',mode,evidence)};
}
test('title guard proves disabled input before waiting for ordered v16 authority',async()=>{
  const d=delayedTitle();await d.open('local');
  assert.deepEqual(d.events,['disabled','early','continued','cleanup','ready']);
  assert.deepEqual(d.evidence,{heldRequests:1,phase:'ready',earlyInputRejected:true});
});
test('failed navigation and early entry always release intercepted traffic',async()=>{
  for(const options of [{fail:true},{acceptEarly:true}]){
    const d=delayedTitle(options);
    await assert.rejects(d.open('local'),options.fail?/navigation failed/:/entered campaign/);
    assert.deepEqual(d.events.slice(-2),['continued','cleanup']);
  }
});
test('missing request hold or old authority cannot silently pass the launch check',async()=>{
  await assert.rejects(delayedTitle({miss:true}).open('local'),/never intercepted/);
  await assert.rejects(delayedTitle({version:15}).open('local'),/predicate unsatisfied/);
  await assert.rejects(delayedTitle({deps:false}).open('local'),/predicate unsatisfied/);
});
test('solo still requires a fully enabled title without a simulated hold',async()=>{
  const d=delayedTitle();await d.open('solo');
  assert.deepEqual(d.events,['continued','ready']);
  await assert.rejects(delayedTitle({version:15}).open('solo'),/predicate unsatisfied/);
});
test('one trusted edge checks displacement per player, always releasing held input',async()=>{
  for (const player of [1,2]) for (const stalled of [false,true]) {
    const h=world(),events=[];
    const origin=player===1?h.root.NM.x:h.root.NM._v736.partner.x;
    const key=player===1?'ArrowRight':'KeyD';
    const page={keyboard:{down:async k=>events.push('down '+k),up:async k=>events.push('up '+k)},
      async waitForFunction(fn,arg,config){
        assert.deepEqual(arg,{player,origin});assert.equal(config.timeout,1500);
        const n=h.root.NM,body=player===1?n:n._v736.partner;
        body.x=origin+24.99;
        assert.equal(h.invoke(fn,arg),false);
        if(stalled)throw Error('no displacement');
        body.x=origin+25;assert.equal(h.invoke(fn,arg),true);
        return {dispose:async()=>events.push('disposed')};
      }};
    if(stalled)await assert.rejects(moveLocalPlayer(page,player,origin),/no displacement/);
    else await moveLocalPlayer(page,player,origin);
    assert.deepEqual(events,['down '+key,...(stalled?[]:['disposed']),'up '+key]);
  }
});
