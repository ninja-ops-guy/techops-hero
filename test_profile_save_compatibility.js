// Focused #70 regression: ordinary profile save, not background lifecycle.
// Uses the checked-out game.js canonical functions and isolated synthetic storage.
const fs = require("fs"), vm = require("vm"), assert = require("assert/strict"), path = require("path");
const game = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
const block = game.match(/const PROFILE_SAVE_SCHEMA_VERSION = \d+;\nconst save = \(\) => \{[\s\S]*?\n(?=function loadDayCheckpoint)/);
assert.ok(block, "canonical profile save and load functions must be directly testable");
const source = block[0];
const PRIMARY = "techops_save", BACKUP = "techops_save_bak", QUARANTINE = "techops_save_corrupt_v1", DAY = "techops_day_checkpoint_v1";
const current = JSON.stringify({_profileSchemaVersion:1,day:3,clock:540,xp:40,budget:100,meta:{marker:"compatible-backup"}});
const legacy = JSON.stringify({day:2,clock:510,xp:12,budget:20,meta:{marker:"legacy",note:"untouched"},certs:["ccna"]});
const future = JSON.stringify({_profileSchemaVersion:99,day:9,meta:{marker:"incompatible-future",unique:"only-future-copy"}});
const malformed = "{truncated", oldDay = "prior checkpoint bytes";
function fixture(primary, quota) {
  const data = new Map([[PRIMARY,primary],[BACKUP,current],[DAY,oldDay]]);
  const state = {quota}, notices=[];
  const ctx = {
    console, JSON, Number, Array, String, Date:{now:()=>1000},
    localStorage:{
      getItem(key){return data.has(key)?data.get(key):null;},
      setItem(key,value){if(key===QUARANTINE&&state.quota)throw Error("QuotaExceededError: quarantine unavailable");data.set(key,String(value));}
    },
    window:{TechOpsStateValidator:{assertBeforeSave(){return true;}}},
    toast(message){notices.push(message);},
    DAY_CHECKPOINT_KEY:DAY, NIGHT_CRAWLER_SAVE_KEY:"night", GOOD_DOGS_SAVE_KEY:"dogs", S:null
  };
  vm.createContext(ctx);
  vm.runInContext(source+"\nthis.saveShift=save;this.loadProfile=load;",ctx,{filename:"game-profile-compatibility-extract.js"});
  return {ctx,data,state,notices};
}
const results=[];
function check(name, fn){
  try { fn(); results.push({name, pass:true}); console.log("PASS "+name); return true; }
  catch(error){results.push({name,pass:false,error:error.message});console.error("FAIL "+name+" — "+error.message);return false;}
}
const a=fixture(future,true);
a.ctx.S=a.ctx.loadProfile();
assert.equal(a.ctx.window.__techopsSaveRecovery,"backup-memory-only");
assert.equal(a.ctx.S.day,3);
assert.equal(a.data.get(PRIMARY),future);
assert.equal(a.data.get(BACKUP),current);
const migration=JSON.stringify(a.ctx.window.__techopsSaveMigration);
a.ctx.S.xp=41;
let blocked=true;
for(let i=1;i<=2;i++){
  const outcome=a.ctx.saveShift();
  const pass=check("unsupported schema with unavailable quarantine: attempt "+i+" fails closed",()=>{
    assert.equal(outcome,false);
    assert.equal(a.data.get(PRIMARY),future);
    assert.equal(a.data.get(BACKUP),current);
    assert.equal(a.data.get(DAY),oldDay);
    assert.equal(a.data.has(QUARANTINE),false);
    assert.match(a.ctx.window.__techopsSaveError,/quarantine unavailable/);
    assert.equal(JSON.stringify(a.ctx.window.__techopsSaveMigration),migration);
    assert.ok(a.notices.some(x=>/Save unavailable/.test(x)));
  });
  blocked=blocked&&pass;
}
if(blocked){
  a.state.quota=false;
  check("writable quarantine retry preserves unsupported bytes and compatible rollback",()=>{
    assert.equal(a.ctx.saveShift(),true);
    assert.equal(a.data.get(QUARANTINE),future);
    assert.equal(a.data.get(BACKUP),current);
    assert.equal(JSON.parse(a.data.get(PRIMARY)).xp,41);
    assert.equal(a.data.get(DAY),oldDay);
    assert.equal(JSON.stringify(a.ctx.window.__techopsSaveMigration),migration);
  });
  check("cold load after recovery returns expected current profile",()=>{
    const d=a.ctx.loadProfile();
    assert.equal(d.day,3);assert.equal(d.xp,41);assert.equal(d._profileSchemaVersion,1);
    assert.equal(a.data.get(QUARANTINE),future);
    assert.equal(a.ctx.window.__techopsSaveLoadError,null);
  });
}else{
  console.log("SKIP retry and cold-load dependent checks: earlier fail-closed prerequisite failed");
}
const b=fixture(malformed,true);b.ctx.S=b.ctx.loadProfile();
check("malformed JSON with unavailable quarantine preserves original slots",()=>{
  assert.equal(b.ctx.saveShift(),false);
  assert.equal(b.data.get(PRIMARY),malformed);assert.equal(b.data.get(BACKUP),current);
  assert.equal(b.data.get(DAY),oldDay);assert.equal(b.data.has(QUARANTINE),false);
});
const c=fixture(future,false);c.ctx.S=c.ctx.loadProfile();
check("unsupported schema with writable quarantine retains original bytes",()=>{
  assert.equal(c.ctx.window.__techopsSaveRecovery,"backup-restored");
  assert.equal(c.data.get(QUARANTINE),future);assert.equal(c.data.get(PRIMARY),current);
  assert.equal(c.ctx.saveShift(),true);assert.equal(c.data.get(QUARANTINE),future);assert.equal(c.data.get(BACKUP),current);
});
for(const [label,raw,from] of [["legacy",legacy,0],["current",current,1]]){
  const d=fixture(raw,false);d.ctx.S=d.ctx.loadProfile();
  check("valid "+label+" save keeps exact backup and migration diagnostics",()=>{
    const m=JSON.stringify(d.ctx.window.__techopsSaveMigration);
    assert.equal(JSON.parse(m).from,from);assert.equal(d.ctx.S._profileSchemaVersion,1);
    assert.equal(d.ctx.saveShift(),true);assert.equal(d.data.get(BACKUP),raw);
    assert.equal(d.data.has(QUARANTINE),false);
    assert.equal(JSON.stringify(d.ctx.window.__techopsSaveMigration),m);
    assert.equal(JSON.parse(d.data.get(PRIMARY))._profileSchemaVersion,1);
    assert.equal(JSON.parse(d.data.get(PRIMARY)).meta.marker,JSON.parse(raw).meta.marker);
    assert.equal(d.data.get(DAY),oldDay);
  });
}
const failed=results.filter(x=>!x.pass).length;
console.log(JSON.stringify({passed:results.length-failed,failed,skipped:blocked?0:2}));
if(failed) process.exitCode=1;
