'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let reduced=false,blocked=false,balance=0,commands=[];
const root={Math,S:{},document:{hidden:false},matchMedia:()=>({matches:reduced}),TechOpsGoodDogsCoop:{blocked:()=>blocked}};
root.globalThis=root;vm.createContext(root);vm.runInContext(fs.readFileSync('runtime_world_depth.js','utf8'),root);
const api=root.TechOpsWorldDepth,ctx=new Proxy({canvas:{width:960,height:540},save(){balance++;},restore(){balance--;}},{get:(o,k)=>k in o?o[k]:(...a)=>commands.push([k,...a]),set(o,k,v){o[k]=v;commands.push([k,v]);return true;}});
function draw(n){commands=[];assert.ok(api.drawBack(ctx,n));assert.ok(api.drawFront(ctx,n));assert.equal(balance,0);assert.ok(commands.length<2000,'bounded scenery cost');return JSON.stringify(commands);}
const cases=[...Object.entries({1:'garden',2:'foundry',3:'orbit',4:'detention',5:'core',6:'surveillance'}).map(([m,p])=>[{_v736:{m:Number(m)},cam:0},p]),...Object.entries({home:'garden',suburbs:'garden',suburb_rift:'garden',waldo:'garden',industrial:'foundry',downtown:'city',longwharf:'wharf',wooster:'square',airport:'airfield',orbital:'orbit',sector04:'city',noc:'core',orpheus_eye:'core'}).map(([district,p])=>[{district,cam:0},p])];
for(const [n,p] of cases){
 assert.equal(api.profile(n),p);api.update(n,.05);const unchanged=JSON.stringify(n),a=draw(n);api.update(n,.05);assert.notEqual(draw(n),a,p+' animates');assert.equal(JSON.stringify(n),unchanged);
 root.S.paused=true;const paused=draw(n);api.update(n,.05);assert.equal(draw(n),paused);root.S.paused=false;
 reduced=true;const calm=draw(n);api.update(n,.05);assert.equal(draw(n),calm);n.cam=220;assert.notEqual(draw(n),calm,'camera parallax still works');reduced=false;
 ctx.canvas={width:844,height:390};draw(n);ctx.canvas={width:320,height:540};draw(n);ctx.canvas={width:960,height:540};
}
for(const n of [null,{district:'unknown'},{_v736:{m:7}},{_v736:{m:8}},{district:'downtown',drive:{}}]){assert.equal(api.profile(n),null);assert.equal(api.drawBack(ctx,n),false);assert.equal(api.drawFront(ctx,n),false);}
const n={_v736:{m:4}};api.update(n,.05);blocked=true;const time=api.clock();api.update(n,.05);assert.equal(api.clock(),time);blocked=false;
root.document.hidden=true;api.update(n,.05);assert.equal(api.clock(),time);root.document.hidden=false;
n._v736.m=6;api.update(n,0);assert.equal(api.clock(),0,'mission changes reset atmospheric time');
console.log('World depth: 19 map profiles, animation, parallax, state isolation, pause, reduced motion and viewport bounds PASS');
