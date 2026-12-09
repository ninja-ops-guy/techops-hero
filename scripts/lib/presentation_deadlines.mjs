// Harness-only helpers. A host timeout does not cancel a browser RPC; the
// caller must abandon that fixture and close its isolated browser.
export async function within(label, ms, operation) {
 if (!(ms > 0)) throw Error(`${label}: deadline exhausted`);
 let timer;
 try {
  return await Promise.race([
   Promise.resolve().then(operation),
   new Promise((_, reject) => { timer=setTimeout(()=>reject(Error(`${label}: host deadline ${ms}ms exceeded`)),ms); })
  ]);
 } finally { clearTimeout(timer); }
}

// Serialized into the browser by Playwright; no external dependencies.
export function collectFrameIntervals({count, budgetMs}) {
 return new Promise(resolve => {
  const deltas=[]; let last=performance.now(), handle, timer, done=false;
  function finish(status) {
   if(done)return; done=true; clearTimeout(timer); cancelAnimationFrame(handle);
   resolve({status, deltas, visibility:document.visibilityState});
  }
  function frame(now) {
   if(done)return;
   deltas.push(now-last); last=now;
   if(deltas.length===count)finish('complete');
   else handle=requestAnimationFrame(frame);
  }
  timer=setTimeout(()=>finish('deadline'),budgetMs);
  handle=requestAnimationFrame(frame);
 });
}

export function frameMetrics(sample, count=120) {
 if(sample.status!=='complete'||sample.deltas.length!==count||
    sample.visibility!=='visible'||sample.deltas.some(v=>!Number.isFinite(v)||v<0))
  throw Error(`Incomplete/invalid frame sample: ${sample.status}, ${sample.deltas.length}/${count}, ${sample.visibility}`);
 const sorted=[...sample.deltas].sort((a,b)=>a-b);
 // Retain historical percentile indexing for comparable evidence.
 return {median:sorted[Math.floor(count/2)],p95:sorted[Math.floor(count*.95)],over50:sorted.filter(v=>v>50).length};
}

export function acceptedDifficultyLaunch(error, snapshot, previousSeq=0) {
 if(error?.name!=='TimeoutError'||snapshot?.ready!==true||snapshot?.inDialog!==true||
    snapshot?.standardVisible!==true||snapshot?.nightMode||snapshot?.bootstrapError||
    snapshot?.assets?.failureCount!==0)return false;
 const trace=(snapshot.nightTrace||[]).filter(e=>e.seq>previousSeq);
 const expected=['intent.capture','launch.begin','startRun.request','startRun.state-created','startRun.awaiting-difficulty'];
 let index=0;
 for(const event of trace) {
  if(event.desired==='nightcrawler'&&event.event===expected[index])index++;
 }
 return index===expected.length;
}
