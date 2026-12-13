'use strict';
const assert = require('node:assert/strict');
const life = require('./runtime_day_life.js');
const visuals = require('./campaign_world_visuals.js');

function shift() {
  const map=Array.from({length:32},(_,y)=>Array.from({length:44},(_,x)=>
    x===0||y===0||x===43||y===31||x===20&&y!==18?1:0));
  return {day:1,clock:510,px:21,py:17,npcs:[{x:13,y:15,ambient:true},{x:28,y:19,campaignAct1:true}],
    map,meta:{_v63Spots:[[2,15,17]],campaignAct1Native:{shipping:{x:10,y:25}}},
    _nightObjs:{ramps:[{x:15,y:22}]},coffeeMachines:[{x:11,y:16}]};
}
const s=shift();
const stations=[{id:'teams_room_account',x:23,y:3,available:true}];
const initial=JSON.stringify(s);
const floor=life.create(s,stations,0);
assert.equal(floor.people.length,5);
const route={path:[{x:20,y:19}]};
const actorPlan=()=>floor.people.map(p=>[p.x,p.y,p.leg]);
let before=actorPlan();
life.step(floor,s,stations,route,100,false,'idle');
assert.deepEqual(actorPlan(),before,'reduced motion freezes movement');
assert(floor.people.every(p=>!p.visible || !(p.x===20&&p.y===19)),'route has visual priority');
s.inDialog=true;
life.step(floor,s,stations,route,200,true,'reported');
assert.deepEqual(actorPlan(),before,'dialogue pauses ambient travel');
delete s.inDialog;
let count=0,time=200;
for(const [clock,period,status] of [[510,'arrival','idle'],[540,'meeting','reported'],
  [600,'work','restored'],[720,'lunch','complete'],[960,'handoff','complete']]) {
  s.clock=clock;
  for(let i=0;i<300;i++) {
    time+=100;
    life.step(floor,s,stations,route,time,true,status);
    assert.equal(period,floor.stage);
    assert.equal(floor.status,status);
    for(const [k,p] of floor.people.entries()){
      const dx=Math.abs(p.x-before[k][0]),dy=Math.abs(p.y-before[k][1]);
      if(dx+dy>0) count++;
      assert(dx*dy===0 && dx+dy<.23,'adjacent strides, no cutting across corners or jumping');
      const x=Math.round(p.x),y=Math.round(p.y);
      assert.equal(s.map[y][x],0,'each stride stays on the walkable map');
      assert(!floor.blocked.has(y*1024+x),'station and scenery ownership');
      if(p.visible) for(const b of floor.people) {
        if(b!==p && b.visible) assert(Math.abs(p.x-b.x)>=.81 || Math.abs(p.y-b.y)>=1.05);
      }
    }
    before=actorPlan();
  }
}
assert(count>900,'workers travel during the shift');
s.clock=510;
assert.equal(JSON.stringify(s),initial,'rendering cannot write campaign records or move an NPC');
const door=life.path(s.map,{x:19,y:15},[22,14],floor.blocked);
assert(door.some(p=>p.x===20&&p.y===18),'a connected doorway must be used');
assert.deepEqual(door.at(-1),{x:22,y:14});
assert.notEqual(life.talk.reported[2],life.talk.complete[2]);
function rackPixels(tm) {
  const marks=[];
  assert(visuals.paintDayTile((...p)=>marks.push(p),3,1,1,'office','west_rack',tm,[[0,0],[0,3]]));
  return marks;
}
assert.notDeepEqual(rackPixels(0),rackPixels(800),'link activity');
assert(rackPixels(0).some(m=>m[0]==='#69cab6'),'patch leads');
// On a phone, chatter must stay inside the screen, use the observed incident
// state and yield as soon as Mike is able to interact with a real device.
{
  const api=global.TechOpsDayLife, cv={width:390,height:844},messages=[];
  const context={save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},
    fill(){},drawImage(){},fillRect(){},measureText:t=>({width:t.length*7}),
    fillText(t,x,y){
      assert(x>0&&x<cv.width&&y>300&&y<cv.height-220);
      messages.push(t);
    }};
  const project=(x,y)=>({x:195+(x-21)*60,y:422+(y-17)*60,scale:60/32});
  const view=shift(); view.map[19][20]=0;
  const draw=(time,target=null)=>{
    api.render(context,view,stations,null,time,false);
    api.remark(context,view,cv,project,null,{target});
  };
  global.v713={crewAtlas:{naturalWidth:1024},variantCell:()=>({})};
  global.TechOpsDayLink={status:()=> 'reported'};
  draw(0);
  assert.equal(messages.at(-1),life.talk.reported[0]);
  global.TechOpsDayLink.status=()=> 'complete';
  draw(100);
  assert.equal(messages.at(-1),life.talk.complete[0]);
  draw(200,stations[0]);
  assert.equal(messages.length,2);
  delete global.v713;
  delete global.TechOpsDayLink;
}
console.log('Day workplace activity passed. Schedule, movement, scene ownership, reduced motion, progress isolation and rack art verified.');
