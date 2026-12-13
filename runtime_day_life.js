/* The passers-by belong to the floor renderer. They never occupy an interaction
   tile, consume a random roll, affect routing, or write to a campaign save. */
(function(root) {
  'use strict';
  const staff = [
    {role:'Coordinator',look:[3,1,4,1],start:[20,19],desk:[25,5],work:[24,11],meeting:[23,3]},
    {role:'Buyer',look:[5,2,1,5],start:[26,19],desk:[15,5],work:[7,10],meeting:[24,4]},
    {role:'Receiving',look:[4,0,2,3],start:[15,22],desk:[5,26],work:[18,20],meeting:[13,22]},
    {role:'Print desk',look:[4,3,0,4],start:[28,20],desk:[29,26],work:[15,21],meeting:[15,22]},
    {role:'Assistant',look:[3,3,1,2],start:[36,18],desk:[36,15],work:[25,15],meeting:[22,4]}
  ];
  const talk = {
    arrival:['Coffee first?','I saved you a seat.','Got the manifests?','I brought the labels.','Nine o’clock, right?'],
    meeting:['Can you share that?','I’ll take notes.','Two trucks by ten.','Can we trade shifts?','Is everyone here?'],
    lunch:['You want my chips?','I’ll cover the desk.','Half an hour. Go.','Left my lunch at home.','Here, take half.'],
    handoff:['See you tomorrow.','Who’s on first shift?','One last delivery.','Saving the last run.','Notes are on the desk.'],
    work:['I booked the room.','Do you have the PO?','Truck’s at the dock.','One more copy?','I’ll drop that off.'],
    reported:['The room dropped out.','West wing too?','Scans won’t post.','No new labels here.','I’ll bring paper copies.'],
    carrier:['Is it stable?','Wait for the test.','Holding the batch.','Still on hold.','The light’s back on.'],
    restored:['Can they hear us?','Try your work again.','Check for duplicates.','Ready when you are.','Did the call reconnect?'],
    complete:['They can hear us.','We’re caught up.','Scans are posting.','Labels are moving.','I’ll tell the next shift.']
  };
  const key=(x,y)=>y*1024+x;
  const face=(x,y)=>({x,y});
  function period(clock) {
    if (clock<540) return 'arrival';
    if ((clock>=540 && clock<575) || (clock>=850 && clock<875)) return 'meeting';
    if (clock>=720 && clock<765) return 'lunch';
    return clock>=960?'handoff':'work';
  }
  function landmarks(s,stations) {
    const blocked=new Set();
    const reserve=p=>{ if (p) blocked.add(key(p.x,p.y)); };
    for (const list of [s.devices,s.portals,s.coffeeMachines,s.loreSpots,s._nightObjs?.ramps,
      s._nightObjs?.shortcuts,typeof COWORKERS!=='undefined'?COWORKERS:[]]) {
      for (const p of list||[]) reserve(p);
    }
    if (typeof MAYA!=='undefined') reserve(MAYA);
    reserve(s._nightObjs?.door);
    for (const [,x,y] of s.meta?._v63Spots||[]) blocked.add(key(x,y));
    for (const pos of Object.values(s.meta?.campaignAct1Native||{})) reserve(pos);
    for (const p of stations) if(p.available) reserve(p);
    return blocked;
  }
  function free(map,x,y,blocked) {
    return map[y]?.[x]===0 && !blocked.has(key(x,y));
  }
  // Walk only through cardinally connected floor tiles. The desk itself is
  // typically solid, so settle on the closest reachable tile to its edge.
  function path(map,start,[tx,ty],blocked) {
    const seen=new Set([key(start.x,start.y)]);
    const q=[{x:start.x,y:start.y,previous:null}];
    let nearest=q[0],score=Infinity;
    for (let i=0;i<q.length;i++) {
      const p=q[i],d=(tx-p.x)**2+(ty-p.y)**2;
      if (d<score) {nearest=p;score=d;}
      if (!score) break;
      for (const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]) {
        const x=p.x+dx,y=p.y+dy,k=key(x,y);
        if (!seen.has(k) && free(map,x,y,blocked)) {
          seen.add(k);q.push({x,y,previous:p});
        }
      }
    }
    const steps=[];
    for(let p=nearest;p.previous;p=p.previous) steps.push(face(p.x,p.y));
    return steps.reverse();
  }
  function target(person,stage,s,stations) {
    const {spec,i}=person, returning=person.trip%2;
    if(stage==='lunch') {
      // The west break room has a sofa, and nearby coffee machines vary by day.
      if (!returning || !s.coffeeMachines?.length) return [10-(i%3),21-(i%2)];
      const dispenser = s.coffeeMachines[i%s.coffeeMachines.length];
      return [dispenser.x,dispenser.y];
    }
    if(stage==='meeting') {
      const station=stations.find(x=>x.id==='teams_room_account'&&x.available);
      return station && i!==2 && i!==3 ? [station.x+i%2,station.y+1] : spec.meeting;
    }
    if(stage==='handoff') return returning?[21,18]:spec.desk;
    if(stage==='arrival') {
      if (!person.trip && i<2) return i===0?[22,19]:[23,19];
      return returning?spec.desk:spec.work;
    }
    return returning?spec.work:spec.desk;
  }
  function create(s,stations,tm) {
    const blocked=landmarks(s,stations),people=[];
    for (const n of s.npcs||[]) blocked.add(key(n.x,n.y));
    blocked.add(key(s.px,s.py));
    staff.forEach((spec,i)=>{
      let chosen=null,best=Infinity;
      const [sx,sy]=spec.start;
      for (let y=sy-3;y<=sy+3;y++) for(let x=sx-3;x<=sx+3;x++) {
        const dist=Math.abs(x-sx)+Math.abs(y-sy);
        if (dist<best && free(s.map,x,y,blocked)) {chosen=face(x,y);best=dist;}
      }
      if(!chosen) return;
      blocked.add(key(chosen.x,chosen.y));
      people.push({spec,i,at:chosen,x:chosen.x,y:chosen.y,trip:0,steps:[],leg:0,wait:i*290,visible:true,flip:false});
    });
    return {map:s.map,day:s.day,people,last:tm,elapsed:0,stationCount:stations.length,
      blocked:landmarks(s,stations),stage:period(s.clock),line:null,status:'idle',talkStart:1250};
  }
  function step(f,s,stations,route,tm,motion,status) {
    const elapsed=!s.inDialog&&!s.inBattle&&!s.twin?Math.max(0,Math.min(100,tm-f.last)):0;
    const dt=motion?elapsed:0;
    f.last=tm; f.elapsed+=elapsed;
    const stage=period(s.clock),changed=stage!==f.stage;
    if (changed || f.status!==status) {f.line=null;f.talkStart=f.elapsed;}
    f.stage=stage; f.status=status;
    const actors=[...(s.npcs||[]),face(s.px,s.py)];
    if (Number.isFinite(s.rx) && Number.isFinite(s.ry)) actors.push(face(s.rx,s.ry));
    const claim=new Set(f.blocked);
    for (const tile of route?.path?.slice(0,3)||[]) claim.add(key(tile.x,tile.y));
    for (const n of actors) claim.add(key(Math.round(n.x),Math.round(n.y)));
    for (const p of f.people) {
      claim.add(key(p.at.x,p.at.y));
      if(p.leg&&p.steps.length) claim.add(key(p.steps[0].x,p.steps[0].y));
    }
    for(const p of f.people) {
      if(changed) {
        p.trip=0; p.wait=230*p.i;
        // Finish the current stride before turning toward a new assignment.
        if(p.leg) p.steps.length=1; else p.steps=[];
      }
      if(dt>0 && p.wait>0) p.wait-=dt;
      if(dt>0 && p.wait<=0) {
        if (!p.leg && (!p.steps.length || claim.has(key(p.steps[0].x,p.steps[0].y)))) {
          p.steps=path(f.map,p.at,target(p,stage,s,stations),claim);
          if(!p.steps.length) {p.trip++;p.wait=3100+p.i*200;}
        }
        const next=p.steps[0];
        if(next) {
          claim.add(key(next.x,next.y));
          if(next.x!==p.at.x) p.flip=next.x<p.at.x;
          p.leg=Math.min(1,p.leg+dt/(460+p.i*23));
          p.x=p.at.x+(next.x-p.at.x)*p.leg;
          p.y=p.at.y+(next.y-p.at.y)*p.leg;
          if(p.leg===1) {
            p.at=p.steps.shift();p.leg=0;
            if(!p.steps.length) {
              p.trip++;
              p.wait= (stage==='meeting'?26000:stage==='lunch'?16500:6900)+p.i*675;
            }
          }
        }
      }
      // Existing actors and the player's breadcrumbs have absolute priority.
      p.visible=!actors.some(n=>Math.abs(n.x-p.x)<.81 && Math.abs(n.y-p.y)<1.05) &&
        !(route?.path||[]).some(n=>Math.abs(n.x-p.x)<.54 && Math.abs(n.y-p.y)<.68);
      if(p.visible) actors.push(p);
    }
  }
  function drawPerson(c,p,f) {
    const img=root.v713.variantCell(...p.spec.look);
    const x=Math.round(p.x*32+16),y=Math.round(p.y*32+30);
    const lift=p.leg>0?Math.sin(p.leg*Math.PI):0;
    c.save();
    c.translate(x,y); if(p.flip) c.scale(-1,1);
    c.fillStyle='#06132170';c.beginPath();c.ellipse(0,0,10-lift,3,0,0,Math.PI*2);c.fill();
    c.translate(0,-Math.round(2*lift));
    c.drawImage(img,-20,-35,40,40);
    // The hands carry a lunch box, a docket or a tablet, depending on the job.
    if(f.stage==='arrival' && p.i<2){
      c.fillStyle='#173348';c.fillRect(3,-16,7,9);
      c.fillStyle='#f1edda';c.fillRect(4,-14,5,6);c.fillRect(2,-16,9,2);
      c.fillStyle='#b57b4e';c.fillRect(4,-13,5,3);
    } else if(f.stage==='lunch'){
      c.fillStyle='#21313b';c.fillRect(3,-12,11,8);c.fillRect(6,-15,5,3);
      c.fillStyle='#f8b75e';c.fillRect(4,-11,9,5);c.fillRect(7,-14,3,2);
      c.fillStyle='#9d512c';c.fillRect(4,-9,9,1);
    } else if (p.i===2 || p.i===4) {
      c.fillStyle='#654220';c.fillRect(3,-17,9,11);c.fillStyle='#f5e6bd';c.fillRect(4,-16,7,9);
      c.fillStyle='#66767e';c.fillRect(6,-17,3,2);c.fillRect(5,-13,4,1);c.fillRect(5,-11,3,1);
    } else {
      c.fillStyle='#112635';c.fillRect(2,-16,10,8);c.fillStyle='#8dd7e4';c.fillRect(3,-15,8,6);
      c.fillStyle='#15607b';c.fillRect(4,-14,4,1);c.fillRect(4,-12,6,1);
    }
    c.restore();
  }
  let floor;
  function render(c,s,stations,route,tm,motion) {
    if(!root.v713?.crewAtlas?.naturalWidth || !root.v713.variantCell) return;
    if(!floor || floor.map!==s.map || floor.day!==s.day || floor.stationCount!==stations.length) floor=create(s,stations,tm);
    step(floor,s,stations,route,tm,motion,root.TechOpsDayLink?.status?.(s)||'idle');
    c.save();c.imageSmoothingEnabled=false;
    for (const p of floor.people) if(p.visible) drawPerson(c,p,floor);
    c.restore();
  }
  // Only one nearby remark at a time. A bubble may never obscure a character,
  // an interaction label, a HUD button, or a junction on a marked route.
  function remark(c,s,cv,project,route,resolution) {
    const f=floor;
    if(!f || f.map!==s.map || s.twin || resolution?.target || resolution?.choose || cv.height<460) return;
    const elapsed=f.elapsed-(f.talkStart||0), slot=Math.floor(elapsed/8400);
    if(elapsed<0 || elapsed%8400>3700) {f.line=null;return;}
    const actors=[...f.people.filter(p=>p.visible),...s.npcs,face(s.px,s.py)];
    if(typeof COWORKERS!=='undefined') actors.push(...COWORKERS);
    if(typeof MAYA!=='undefined') actors.push(MAYA);
    const obstacles=actors.concat(route?.path||[]).map(p=>project(p.x,p.y));
    const list=f.people.filter(p=>p.visible);
    const start=slot%Math.max(1,list.length);
    const ordered=list.slice(start).concat(list.slice(0,start));
    c.save();
    try {
      c.font='600 13px Arial,sans-serif'; c.textBaseline='middle';c.textAlign='center';
      for(const p of ordered) {
        if(f.line && f.line.i!==p.i) continue;
        const lines=slot%2 || (f.status==='complete' && slot>0)?talk[f.stage]:talk[f.status]||talk[f.stage];
        const checked=['meeting',null,'scan','print',null][p.i];
        const verified=lines===talk.restored && checked && s.meta?.workplace?.west?.includes?.(checked);
        const a=project(p.x,p.y),txt=(verified?talk.complete:lines)[p.i];
        if(a.x<14||a.x>cv.width-14) continue;
        const w=Math.ceil(c.measureText(txt).width)+22,h=29;
        const sign=project(21,18);
        const boxes=[
          [a.x-w/2,a.y-26*a.scale-h,0],
          [a.x-19*a.scale-w,a.y-h/2,-1],
          [a.x+19*a.scale,a.y-h/2,1]
        ];
        const box=boxes.find(([x,y])=>{
          if(x<7||x+w>cv.width-7||y<(cv.width<721?306:x<350?250:117)||y+h>cv.height-(cv.width<721?220:140)) return false;
          if(Math.abs(x+w/2-sign.x)<65*a.scale+w/2 && Math.abs(y+h/2-sign.y)<10*a.scale+h/2) return false;
          return !obstacles.some(q=>q.x+16*q.scale>x&&q.x-16*q.scale<x+w&&q.y+18*q.scale>y&&q.y-24*q.scale<y+h);
        });
        if(!box) continue;
        const [x,y,side]=box.map(Math.round);
        f.line={i:p.i,text:txt};
        c.fillStyle='#061e2aed';c.fillRect(x,y,w,h);
        if(side) c.fillRect(side<0?x+w:x-5,y+11,5,6);
        else c.fillRect(x+(w>>1)-4,y+h,8,3);
        c.fillStyle='#85dde0';c.fillRect(x,y,3,h);
        if(side) c.fillRect(side<0?x+w+5:x-7,y+13,2,2);
        else c.fillRect(x+(w>>1)-2,y+h+3,4,2);
        c.fillStyle='#e4f8f8';c.fillText(txt,x+Math.round(w/2),y+15);break;
      }
    } finally {c.restore();}
  }
  function snapshot(){
    return floor&&{stage:floor.stage,status:floor.status,line:floor.line?.text,people:floor.people.map(p=>({
      role:p.spec.role,x:p.x,y:p.y,walking:p.leg>0,visible:p.visible
    }))};
  }
  root.TechOpsDayLife={render,remark,snapshot};
  if(typeof module==='object' && module.exports) module.exports={create,step,period,path,talk};
})(globalThis);
