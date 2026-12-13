/* West Wing patch bay. The owner persists and validates evidence and change
   authority. A cable highlight is a local inspection, never an equipment change. */
(function (root) {
  'use strict';
  const ink = '#061320', shade = '#132639', steel = '#426177';
  const edge = '#829eaf', chrome = '#c1d6dd', green = '#73f2b2', amber = '#ffca76';
  const leads = [
    { jack:'03', port:'05', color:'#4fa8de', d:'M104 42V76L84 96V122L104 142V178' },
    { jack:'07', port:'07', color:'#ef9f47', d:'M248 42V66L274 92H354L392 130V178' },
    { jack:'08', port:'06', color:'#a588db', d:'M392 42V58L344 106H274L248 132V178' },
    { jack:'12', port:'08', color:'#48c5b3', d:'M536 42V70L562 96V120L536 146V178' }
  ];
  const ports = leads.slice().sort((a,b)=>Number(a.port)-Number(b.port));
  const rect = (x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
  const line = (d,c,w,attr='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" '+attr+'/>';
  const group = (x,y,s)=>'<g transform="translate('+x+' '+y+')">'+s+'</g>';
  const repeat = (n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  function plate(y,front) {
    return group(0,y,rect(0,0,640,58,ink)+rect(4,2,632,50,front)+rect(4,2,632,4,edge)+
      rect(6,44,628,6,shade)+repeat(2,i=>group(i*598+10,10,rect(0,0,22,30,shade)+rect(3,5,16,16,ink)+
        rect(5,7,12,12,edge)+rect(6,12,10,3,shade)))+
      repeat(3,i=>group(154+i*144,14,repeat(5,k=>rect(k*10,0,5,24,shade)+rect(k*10,24,5,2,edge)))));
  }
  function socket(x, y, led) {
    return group(x,y,rect(-37,-19,74,40,shade)+rect(-36,-18,72,32,edge)+rect(-34,-16,68,30,ink)+
      rect(-32,-14,64,3,shade)+repeat(8,i=>rect(-23+6*i,-12,4,8,amber))+
      (led===null?'':rect(-32,18,64,8,ink)+rect(-28,20,56,4,led?green:steel)+
      (led?rect(-24,20,24,2,'#e9fff6')+rect(-30,16,60,12,'#58fec626'):'')));
  }
  function plug(x,y,color,mirror) {
    return group(x,y,'<g transform="scale(1 '+(mirror?-1:1)+')">'+
      rect(-22,-12,44,24,ink)+rect(-19,-10,38,20,chrome)+rect(-17,-7,34,18,edge)+
      rect(-13,-4,26,20,ink)+rect(-10,-1,20,22,color)+rect(-8,1,4,19,'#ffffff66')+
      repeat(3,i=>rect(-13,3+5*i,26,2,'#071323a8'))+rect(-9,-8,18,5,chrome)+'</g>');
  }
  function cable(lead, i) {
    const x=104+144*i, end=104+144*ports.indexOf(lead);
    return '<g class="pb-wire" data-jack="'+lead.jack+'">'+
      group(3,6,line(lead.d,'#0008',22))+line(lead.d,ink,22)+line(lead.d,lead.color,14)+
      group(-3,0,line(lead.d,'#ffffff45',3))+
      line(lead.d,'#fff8cf',5,'class="pb-tracer" stroke-dasharray="10 12"')+
      plug(x,30,lead.color,false)+plug(end,186,lead.color,true)+'</g>';
  }
  function rack(fixed) {
    const body = rect(0,0,640,224,ink)+rect(26,48,588,126,shade)+
      repeat(2,i=>group(4+i*602,50,rect(0,0,30,113,steel)+repeat(5,j=>rect(8,6+21*j,14,10,ink))))+
      repeat(3,i=>rect(36,66+37*i,568,2,'#7ca5c12d'))+
      plate(0,'#536b80')+plate(162,'#355269')+
      repeat(4,i=>socket(104+i*144,28,null)+socket(104+i*144,188,ports[i].port!=='07'||fixed))+
      leads.map(cable).join('');
    return '<svg class="pb-rack" viewBox="0 0 640 224" aria-hidden="true" shape-rendering="crispEdges">'+body+'</svg>';
  }
  // Side view of the retaining clip under the socket lip. Before seating, the
  // plug nose stops short of the spring contacts and the retaining clip is out.
  function closeup(fixed) {
    const nose=group(fixed?0:-25,0,
      rect(0,44,112,18,'#975129')+rect(0,44,112,12,'#ed9340')+rect(0,46,112,3,amber)+
      rect(62,35,58,36,ink)+rect(66,38,52,28,'#e98c3e')+rect(66,38,52,5,amber)+
      repeat(4,i=>rect(71+i*8,38,3,28,'#925125'))+rect(108,34,62,34,chrome)+
      rect(111,38,59,25,edge)+rect(112,42,49,16,shade)+repeat(4,i=>rect(112,42+i*4,48,2,[amber,green,'#67cdfc','#faf3dc'][i]))+
      rect(150,57,20,6,'#ffb44f')+line('M148 35L136 24H116L94 16',chrome,5));
    const art = rect(0,0,212,92,ink)+repeat(9,i=>rect(10+22*i,0,1,92,shade))+
      rect(120,4,88,78,steel)+rect(120,16,64,56,ink)+rect(120,6,9,24,chrome)+rect(120,4,88,4,edge)+
      rect(120,70,88,4,edge)+rect(188,25,14,21,ink)+rect(191,28,8,15,fixed?green:shade)+
      line('M182 65L164 58L154 67','#d49645',4)+nose+
      (fixed?'':line('M151 44H174M167 37L174 44L167 51',amber,4))+
      rect(120,82,88,3,shade);
    return '<svg class="pb-zoom" viewBox="0 0 212 92" role="img" aria-label="Side view of '+(fixed?'latched':'partially seated')+' plug" shape-rendering="crispEdges">'+art+'</svg>';
  }
  function read(state) {
    const traced=state.traced===true, inspected=traced&&state.inspected===true;
    const authorized=inspected&&state.authorized===true, fixed=authorized&&state.fixed===true;
    return {traced,inspected,authorized,fixed};
  }
  function html(state) {
    const {traced,inspected,authorized,fixed}=read(state);
    const hint = !traced?'Start at W-07. Trace the West Wing lead to its switch port.':
      !inspected?'Follow the highlighted lead. Select its port on SW-2 to inspect the plug.':
      fixed?'Link light on. Verify the connection and check with the affected teams.':
      authorized?'Change approved. Seat only the traced plug.':'Keep the lead in place until the change is approved.';
    return '<section class="pb" data-highlight="'+(traced?'07':'')+'" aria-label="West Wing patch bay">'+
      '<div class="pb-name"><span>Patch panel</span><span>West Wing</span></div>'+
      '<div class="pb-ports">'+leads.map(lead=>'<button type="button" data-patch-trace="'+lead.jack+'" aria-label="Trace W-'+lead.jack+'" aria-pressed="'+(traced&&lead.jack==='07')+'">W-'+lead.jack+'</button>').join('')+'</div>'+
      rack(fixed)+
      '<div class="pb-ports">'+ports.map(lead=>{
        const live=lead.port!=='07'||fixed;
        return '<button type="button" data-patch-inspect="'+lead.port+'" aria-label="Inspect SW-2 port '+Number(lead.port)+', link '+(live?'on':'off')+'" aria-pressed="'+(inspected&&lead.port==='07')+'">'+lead.port+'</button>';
      }).join('')+'</div>'+
      '<div class="pb-name"><span>Switch SW-2</span><span>'+(fixed?'4':'3')+' links up</span></div>'+
      (inspected?'<div class="pb-close">'+closeup(fixed)+'<div><b>Port 7 · '+(fixed?'Link up':'No link')+'</b>'+
        (fixed?'The clip clicked into place.':'The plug sits short of the contacts. Its clip is outside the latch.')+'</div></div>':'')+
      '<div class="pb-note" role="status">'+hint+'</div>'+
      (authorized&&!fixed?'<button class="pb-seat" type="button" data-patch-seat>Seat W-07 in port 7</button>':'')+'</section>';
  }
  function bind(element,state,onAction) {
    const bay=element.matches?.('.pb')?element:element.querySelector('.pb');
    if(!bay)return;
    const {traced,inspected,authorized,fixed}=read(state);
    const note=bay.querySelector('.pb-note');
    const controls=Array.from(bay.querySelectorAll('button'));
    const seat=controls.find(button=>button.dataset.patchSeat!==undefined);
    let committed=false;
    function commit(action) {
      committed=true;
      onAction(action);
    }
    function select(lead) {
      bay.dataset.highlight=lead.jack;
      if(seat)seat.disabled=lead.jack!=='07';
      for(const button of controls) {
        const data=button.dataset;
        if(data.patchTrace||data.patchInspect)button.setAttribute('aria-pressed',String(
          data.patchTrace===lead.jack || (inspected&&data.patchInspect===lead.port&&lead.port==='07')));
      }
    }
    for(const button of controls)button.onclick=function(){
      if(committed||bay.isConnected===false||button.isConnected===false||button.disabled)return;
      const data=button.dataset;
      if(data.patchSeat!==undefined){
        if(authorized&&!fixed&&bay.dataset.highlight==='07') commit('seat');
        return;
      }
      const lead=leads.find(l=>data.patchTrace===l.jack||data.patchInspect===l.port);
      if(!lead)return;
      select(lead);
      if(lead.jack!=='07'){
        root.TechOpsDayAudio?.emit('inspect');
        note.textContent='W-'+lead.jack+' reaches port '+Number(lead.port)+'. This link is up. Leave it connected.'+(seat?' Select W-07 to continue.':'');
        return;
      }
      if(data.patchTrace&&!traced) return commit('trace');
      if(data.patchInspect&&traced&&!inspected)return commit('inspect');
      note.textContent=!traced?'Trace from the patch panel first.':!inspected?'W-07 reaches port 7. Select 07 below the switch to examine the plug.':
        fixed?'W-07 is seated. The link light is on.':authorized?'The correct plug is ready to seat.':'Port 7 has no link. Get approval before changing it.';
    };
    // Pressing the actual lead works like its labeled button. Clicks on its
    // lower plug use the switch port control instead of the patch panel.
    for(const wire of bay.querySelectorAll('.pb-wire'))wire.onclick=function(event){
      const lead=leads.find(l=>l.jack===wire.dataset.jack);
      if(!lead)return;
      const box=wire.ownerSVGElement.getBoundingClientRect();
      const atSwitch=event.clientY-box.top>=box.height*162/224;
      controls.find(b=>atSwitch?b.dataset.patchInspect===lead.port:b.dataset.patchTrace===lead.jack)?.click();
    };
  }
  root.TechOpsPatchBay=Object.freeze({html,bind});
})(globalThis);
