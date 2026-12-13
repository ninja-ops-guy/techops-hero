// Diagnostic bookkeeping only: no retries, cancellation, delays or gameplay writes.
// Native signal/stack evidence remains in night_lifecycle_diagnostics.mjs.
export function createNightLifecycleObserver(record,{now=()=>new Date().toISOString()}={}){
 record.browserEvents??=[];record.phaseHistory??=[];
 return {
  phase(name){
   record.phase=name;
   if(record.phaseHistory.length<32)record.phaseHistory.push({phase:name,at:now()});
  },
  event(type){
   const event={type,phase:record.phase,at:now()};
   if(record.browserEvents.length<20)record.browserEvents.push(event);
   // Retain the first observed renderer crash even after the event ring is full.
   // A crash is an observation; it does not identify its native trigger.
   if(type==='page-crash'&&!record.pageCrash){
    record.pageCrash={...event};
    if(record.status==='failed'&&event.phase!=='test cleanup')record.failureKind='renderer-crash-observed';
   }
  },
  failure(error){
   record.status='failed';record.failurePhase=record.phase;record.failureAt=now();
   record.failure=String(error?.stack||error);
   record.failureKind=record.pageCrash&&record.pageCrash.phase!=='test cleanup'?'renderer-crash-observed':
    error?.name==='TimeoutError'?'automation-timeout':error?.code==='ERR_ASSERTION'?'test-assertion':'automation-error';
  }
 };
}
