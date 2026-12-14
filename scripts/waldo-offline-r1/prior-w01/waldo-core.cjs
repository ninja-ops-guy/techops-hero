/* Deterministic Waldo combat state. No timers, RNG, rewards, or network authority. */
const WALDO=(()=>{
  const OPTIONS=Object.freeze(['good-dogs','g-and-j']);
  const COST=100,DURATION=30000;
  const valid=id=>OPTIONS.includes(id);
  const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
  function select(lab,id){if(!lab||lab.actor!=='waldo'||!valid(id)||lab.waldoSpecial)return false;lab.waldoSpecial=id;return true;}
  function chosen(n){return n?._combatLab?.actor==='waldo'&&valid(n._combatLab.waldoSpecial)?n._combatLab.waldoSpecial:null;}
  function active(c){return Number.isFinite(c.waldoUntil)&&c.time<c.waldoUntil;}
  function activate(c,id,focus){if(!valid(id)||!Number.isFinite(focus)||focus<COST||active(c))return false;if(id==='good-dogs'){c.waldoUntil=c.time+DURATION;c.waldoPending=null;}return true;}
  function clear(c){delete c.waldoUntil;delete c.waldoPending;delete c.waldoIntent;delete c.waldoDogs;}
  function position(c,a){if(!active(c)||a.action!=='kick')return false;const dogs=a.kind==='sweep'||a.kind==='air-slam'?['manchez','katrin']:a.kind==='rising-kick'?['manchez']:['katrin'];c.waldoIntent={attack:a.at,face:a.face,dogs,until:c.time+a.duration};return true;}
  function confirm(c,a,id){if(!active(c)||!a.connected||a.action!=='kick'||a.waldoConfirmed||c.waldoIntent?.attack!==a.at||!Number.isInteger(id))return false;a.waldoConfirmed=true;c.waldoPending={id,at:c.time+180,expires:c.time+700,dogs:[...c.waldoIntent.dogs],face:a.face};return true;}
  function update(c,n,dt,lookup){
    if(!active(c)){clear(c);return;}
    const x=n.x+n.w/2,feet=n.y+n.h,face=n.face||1;
    if(!c.waldoDogs)c.waldoDogs={manchez:{x:bound(x-face*32,12,1788),y:feet},katrin:{x:bound(x+face*32,12,1788),y:feet}};
    const distance=440*bound(Number.isFinite(dt)?dt:0,0,.05),pending=c.waldoPending,target=pending&&lookup(pending.id);
    for(const [i,name] of ['manchez','katrin'].entries()){
      const d=c.waldoDogs[name];let goal=x+(i?1:-1)*face*42;
      if(c.waldoIntent?.dogs.includes(name))goal=x+c.waldoIntent.face*(i?70:52);
      if(target?.alive&&pending.dogs.includes(name))goal=target.x+target.w/2-pending.face*(i?12:18);
      goal=bound(goal,12,1788);const proposed=d.x+bound(goal-d.x,-distance,distance);
      const left=Math.min(d.x,proposed),right=Math.max(d.x,proposed);
      if(!(n.platforms||[]).some(b=>d.y-8>=b.y&&d.y-8<=b.y+(b.h||12)&&b.x+b.w>left&&b.x<right))d.x=proposed;
      // This preview uses floor/platform-level dogs. No airborne teleport.
      if(n.onGround)d.y+=bound(feet-d.y,-distance,distance);
    }
  }
  function take(c,eligible=()=>true){if(!active(c)){clear(c);return null;}if(c.waldoIntent&&c.time>=c.waldoIntent.until)delete c.waldoIntent;const p=c.waldoPending;if(!p)return null;if(c.time>p.expires){delete c.waldoPending;return null;}if(c.time<p.at||!eligible(p))return null;delete c.waldoPending;return p;}
  function inReach(c,p,e){return !!e?.alive&&p.dogs.every(name=>{const d=c.waldoDogs?.[name];return d&&Math.abs(d.x-e.x-e.w/2)<=48&&Math.abs(d.y-e.y-e.h)<=55;});}
  return Object.freeze({OPTIONS,COST,DURATION,valid,select,chosen,active,activate,clear,position,confirm,update,take,inReach});
})();
if(typeof module!=='undefined')module.exports=WALDO;
