/* Native modal adapter for the standalone safehouse review pages. */
(function(root){
  'use strict';
  let dialog, title, body, choices, current = null;
  function create(){
    dialog=document.createElement('dialog');
    dialog.id='safehouse-arms-dialog';
    dialog.setAttribute('aria-labelledby','safehouse-arms-heading');
    title=document.createElement('h2');
    title.id='safehouse-arms-heading';
    title.tabIndex=-1;
    body=document.createElement('div');
    choices=document.createElement('div');
    choices.className='arms-actions';
    dialog.append(title,body,choices);
    document.body.append(dialog);
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      const done=current;
      current=null;
      if(done)done();
    });
  }
  function open(options,onClose){
    if(!dialog)create();
    if(dialog.open||current)return false;
    current=onClose;
    function show(heading,description,actions){
      title.textContent=heading;
      body.innerHTML=description;
      choices.replaceChildren();
      for(const action of actions){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=action.t;
        button.addEventListener('click',action.f);
        choices.append(button);
      }
      if(!dialog.open)dialog.showModal();
      dialog.scrollTop=0;
      title.focus({preventScroll:true});
    }
    const close=()=>{if(dialog.open)dialog.close();};
    const viewActive=number=>dialog.open&&Boolean(body.querySelector('[data-arms-view="'+number+'"]'));
    const result=root.TechOpsSafehouseArmsShop.open({...options,show,back:close,viewActive,
      onSaveFailure:()=>show('Purchase or equipment change could not be saved','Your previous inventory and balance are intact.',[{t:'Back',f:close}])});
    if(!dialog.open){current=null;return false;}
    return result!==false;
  }
  root.TechOpsSafehouseArmsDialog={open};
})(globalThis);
