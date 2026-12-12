/* Settings owns the modal and the six original preferences. This view only
 * adjusts the four Day channels and captions through TechOpsDaySound. */
(function(root){
  'use strict';
  const channels = [
    ['ambience','Ambience','M10 2h4v3h2v4h-3v2h-2V8H9V5h1zM15 11h3V9h4v6h-3v2h-3v-3h-3v-2h2zM11 14h2v3h2v4h-2v1H8v-4h1v-2h2zM2 8h3V6h3v4h2v3H7v2H2z'],
    ['footsteps','Footsteps','M4 2h5v2h1v6H8v2H3V8H2V5h2zM3 14h5v4H3zM14 8h2V6h4v2h2v6h-1v2h-6v-2h-1zM16 18h5v4h-5z'],
    ['devices','Equipment','M2 3h20v9H2zM5 6v3h8V6zm12 0v3h2V6zM2 14h20v7H2zM5 16v3h8v-3zm12 0v3h2v-3z'],
    ['interface','Interface','M3 2h3v2h2v2h3v2h2v2h3v2h2v2h-6v2h2v3h2v2h-5v-2H9v-3H7v2H5v2H3zM15 3h2v4h-2zM19 8h4v2h-4z']
  ];
  const sessions = new WeakMap();
  const percent = n=>Math.round(n*100)+'%';
  function channel([key,name,path]) {
    return '<div class="mx-strip">'+
      '<label for="mx-'+key+'"><svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="'+path+'"/></svg>'+name+'</label>'+
      '<span class="mx-level" aria-hidden="true"></span>'+
      '<input id="mx-'+key+'" data-mix-channel="'+key+'" type="range" min="0" max="1" step="0.01">'+
      '<button type="button" data-mix-preview="'+key+'" aria-label="Preview '+name.toLowerCase()+'"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3v14l12-7z" fill="currentColor"/></svg>Test</button></div>';
  }
  function muted(modal) {
    if((typeof sfxMuted!=='undefined'&&sfxMuted)||root.sfxMuted===true)
      return 'Audio muted. Use AUDIO on the game screen to turn it on.';
    const master=modal.querySelector('#v67s-sfx');
    if((master&&Number(master.value)===0)||root.V67SET?.volSfx===0)
      return 'Sound effects are off. Raise SFX volume in Game settings.';
    return '';
  }
  function unmount(modal) {
    sessions.get(modal)?.dispose();
  }
  function mount(modal) {
    const card=modal?.querySelector('.v67-set-card'), sound=root.TechOpsDaySound;
    const title=card?.querySelector('.v67-set-h'), close=card?.querySelector('#v67-set-x');
    if(!card||!title||!close||!sound||modal.hidden||modal.classList.contains('hidden'))return false;
    const previous=sessions.get(modal);
    if(previous){previous.sync();return true;}
    const doc=modal.ownerDocument, before=doc.activeElement;
    const origin=before&&before!==doc.body&&!modal.contains(before)?before:doc.getElementById('v67-gear');
    const footer=card.querySelector('.v67-note'), savedNote=footer?.textContent;
    function scrollHint() {
      if(!footer)return;
      const more=region.scrollHeight-region.scrollTop-region.clientHeight>4;
      const label=more?'Scroll for more settings ↓':savedNote;
      if(footer.textContent!==label)footer.textContent=label;
    }
    const originalTitle=Array.from(title.childNodes), originalLabel=close.getAttribute('aria-label');
    const originalClose=close.textContent;
    const region=doc.createElement('div');
    region.className='mx-body';
    region.innerHTML='<section aria-label="Day sound mix" class="mx-console">'+
      '<h3>Sound mix</h3>'+channels.map(channel).join('')+
      '<label class="mx-captions"><span>Sound captions</span><input id="day-mix-captions" type="checkbox"></label>'+
      '<div class="mx-readout" role="status" aria-live="polite"></div></section>'+
      '<section aria-label="Game settings" class="mx-options"><h3>Game settings</h3></section>';
    const rack=region.querySelector('.mx-options'), note=region.querySelector('.mx-readout');
    const captions=region.querySelector('#day-mix-captions');
    const faders=Array.from(region.querySelectorAll('[data-mix-channel]'));
    const heading=doc.createElement('div');
    heading.innerHTML='<span>AeroTech &nbsp; / &nbsp; Day Mode</span><h2 id="mx-heading">Shift settings</h2>';
    close.textContent='Done';
    close.setAttribute('aria-label','Close settings');
    title.replaceChildren(heading,close);
    // Keep the note directly under the card. Optional controls use it as an
    // insertion point after the opener has returned, including on first use.
    card.insertBefore(region,title.nextSibling);
    modal.classList.add('day-mix');
    card.setAttribute('role','dialog');
    card.setAttribute('aria-modal','true');
    card.setAttribute('aria-labelledby','mx-heading');
    function collect() {
      for(const row of Array.from(card.children)){
        if(row.classList.contains('v67-row'))rack.appendChild(row);
      }
    }
    collect();
    scrollHint();
    region.addEventListener('scroll',scrollHint,{passive:true});
    root.addEventListener('resize',scrollHint);
    const observer=new root.MutationObserver(()=>{
      if(modal.hidden||modal.classList.contains('hidden')||!modal.isConnected)unmount(modal);
      else {collect();scrollHint();}
    });
    observer.observe(card,{childList:true});
    observer.observe(modal,{attributes:true,attributeFilter:['class','hidden']});
    function readout(text) {
      const warning=muted(modal);
      const tag=heading.firstElementChild;
      tag.textContent=warning?'Sound effects muted':'AeroTech  /  Day Mode';
      tag.classList.toggle('mx-alert',!!warning);
      note.textContent=warning||text||'Use Test to hear each channel at its current level.';
      note.classList.toggle('mx-muted',!!warning);
    }
    function level(input) {
      const amount=percent(Number(input.value));
      input.style.setProperty('--mx-value',amount);
      input.setAttribute('aria-valuetext',amount);
      input.parentNode.querySelector('.mx-level').textContent=amount;
    }
    function sync() {
      const settings=sound.settings();
      for(const input of faders){input.value=settings[input.dataset.mixChannel];level(input);}
      captions.checked=!!settings.captions;
      readout();
    }
    sync();
    for(const input of faders)input.oninput=()=>{
      sound.configure({[input.dataset.mixChannel]:Number(input.value)});
      level(input);
      readout();
    };
    captions.onchange=()=>sound.configure({captions:captions.checked});
    function masterChange(e) {if(e.target.id==='v67s-sfx')readout();}
    rack.addEventListener('input',masterChange);
    for(const button of region.querySelectorAll('[data-mix-preview]')){
      button.onclick=()=>{
        const key=button.dataset.mixPreview, name=channels.find(c=>c[0]===key)[1];
        const value=sound.settings()[key];
        if(muted(modal)){readout();return;}
        if(!value){readout(name+' is off. Raise the channel level first.');return;}
        const played=sound.preview(key);
        readout(played?name+' preview at '+percent(value)+'.':'Preview unavailable. Check audio access and try again.');
      };
    }
    function key(e) {
      if(modal.hidden||modal.classList.contains('hidden')||!modal.isConnected){unmount(modal);return;}
      // Block global movement, shortcuts and room exits. Default key behavior
      // still belongs to the focused native slider, checkbox or button.
      e.stopImmediatePropagation();
      // The production key bridge runs first at window capture. Clear its
      // movement bit without preventing the slider's native arrow handling.
      if(typeof keys!=='undefined'&&e.key)keys[e.key.toLowerCase()]=false;
      if(e.key==='Escape'){e.preventDefault();close.click();return;}
      if(e.key!=='Tab')return;
      const list=Array.from(card.querySelectorAll('button:enabled,input:enabled,select:enabled,a[href]')).filter(el=>el.getClientRects().length);
      const first=list[0],last=list[list.length-1],active=doc.activeElement;
      if(!first)return;
      if(!list.includes(active)||(active===first&&e.shiftKey)||(active===last&&!e.shiftKey)){
        e.preventDefault();(e.shiftKey?last:first).focus();
      }
    }
    function retainFocus(e) {
      if(!modal.isConnected||modal.hidden||modal.classList.contains('hidden')){unmount(modal);return;}
      if(!card.contains(e.target))close.focus({preventScroll:true});
    }
    function dispose() {
      sessions.delete(modal);
      observer.disconnect();
      root.removeEventListener('keydown',key,true);
      root.removeEventListener('resize',scrollHint);
      if(footer)footer.textContent=savedNote;
      doc.removeEventListener('focusin',retainFocus,true);
      modal.classList.remove('day-mix');
      card.removeAttribute('role');
      card.removeAttribute('aria-modal');
      card.removeAttribute('aria-labelledby');
      close.textContent=originalClose;
      if(originalLabel===null)close.removeAttribute('aria-label');else close.setAttribute('aria-label',originalLabel);
      title.replaceChildren(...originalTitle);
      for(const row of Array.from(rack.querySelectorAll('.v67-row')))card.insertBefore(row,region);
      region.remove();
      if(origin?.isConnected)origin.focus({preventScroll:true});
    }
    sessions.set(modal,{sync,dispose});
    root.addEventListener('keydown',key,true);
    doc.addEventListener('focusin',retainFocus,true);
    close.focus({preventScroll:true});
    return true;
  }
  root.TechOpsDayMixer=Object.freeze({mount,unmount});
})(globalThis);
