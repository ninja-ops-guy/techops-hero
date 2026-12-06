'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const O=require('./campaign_low_quarter_operation.js'),C=require('./campaign_act1.js');
const sandbox={};vm.runInNewContext(fs.readFileSync('campaign_low_quarter_safehouse.js','utf8'),sandbox);
const H=sandbox.TechOpsLowQuarterSafehouse;
for(const ending of ['shutdown','control','open_network']){
 const seed=C.createInitialState();seed.story={ending,facts:{campaign_complete:true}};
 const s=O.begin(seed,ending,'cylinder_'+ending),o=s.lowQuarterOperation;
 assert(!H.canEnter(s),'No remote entry from Approaches');
 o.room='services';o.x=640;assert(H.canEnter(s));
 for(const [key,value] of [['x',700],['y',1],['work',{id:'radio'}],['travel',{to:'shelters'}],['halted',true],['checkpoint',true],['hp',0]]){
  const old=o[key];o[key]=value;assert(!H.canEnter(s),'Entry blocked by '+key);o[key]=old;
 }
 const before=JSON.stringify(s);H.canEnter(s);assert.equal(JSON.stringify(s),before);
 assert.equal(O.validate(s).valid,true);assert.equal(s.lowQuarter.events.length,0);assert.equal(s.lowQuarter.siege.events.length,0);
}
assert(!H.canEnter(null));assert(!H.canEnter(C.createInitialState()));
console.log('PASS The Cylinder: nearby grounded entry only, busy/dead/end-state guards, all endings, no mission mutations.');

const arms=require('./safehouse_arms.js');
const seed=C.createInitialState();
seed.story={ending:'shutdown',facts:{campaign_complete:true}};
const s=O.begin(seed,'shutdown','cylinder_stock'),o=s.lowQuarterOperation;
o.shopper={budget:250,meta:{}};
const save=()=>O.validate(s).valid;
assert(arms.beginVisit(o.shopper,'cylinder',save));
const offers=arms.offers(o.shopper,'cylinder'),item=offers.find(w=>w.family==='bow');
assert.equal(offers.length,6);
assert(arms.purchase(o.shopper,'cylinder',arms.visit(o.shopper).number,item.id,save));
assert.equal(o.shopper.budget,250-item.price);
o.room='departure';o.x=400;o.facing=1;
o.enemies=[{id:'review_enemy',x:520,y:0,hp:60,alive:true}];o.spawned=1;
assert(O.attack(s));assert.equal(o.enemies[0].hp,60-item.damage);
assert.equal(O.attack(s),false);
o.tick+=item.cooldown/1000+.01;o.facing=-1;
assert(O.attack(s));assert.equal(o.enemies[0].hp,60-item.damage);
const reload=JSON.parse(JSON.stringify(s));
assert.deepEqual(arms.offers(reload.lowQuarterOperation.shopper,'cylinder'),offers);
assert(arms.endVisit(o.shopper,'cylinder',save));assert(arms.beginVisit(o.shopper,'cylinder',save));
assert(arms.offers(o.shopper,'cylinder').every((w,i)=>w.id!==offers[i].id));
assert.equal(arms.equipped(o.shopper).id,item.id);
assert.deepEqual(s.lowQuarter.events,[]);
console.log('PASS The Cylinder rotating counter, wallet, carried loadout, directional combat and visit persistence.');
