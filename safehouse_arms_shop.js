// Shared Night Walker counter. Each safehouse adapter supplies its own physical
// access check, dialog owner and save path.
(function(root){
  'use strict';
  let nextView=0;
  const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function open({player,site,available,show,back,persist,onSaveFailure,viewActive,stats,equippedHint='On Mike’s Night Walker streets, fire with F or USE.'}){
    const arms=root.TechOpsSafehouseArms,visit=arms?.visit(player);
    if(!visit||visit.site!==site||!available())return false;
    const stock=()=>arms.offers(player,site);
    const carried=()=>arms.owned(player);
    const equipped=()=>arms.equipped(player)?.id;
    const isOwned=id=>carried().some(item=>item.id===id);
    function view(title,body,choices){
      const number=++nextView;
      const options=choices.map(([label,action])=>({t:escape(label),f:()=>{
        const current=arms.visit(player);
        if(number!==nextView||!available()||current?.site!==site||current.number!==visit.number)return;
        if(viewActive){
          if(!viewActive(number))return;
        }else{
          const container=root.document?.getElementById('dlg-text');
          if(!player.inDialog || container&&!container.querySelector('[data-arms-view="'+number+'"]'))return;
        }
        ++nextView;
        action();
      }}));
      show(title,'<div data-arms-view="'+number+'">'+body+'</div>',options);
      return true;
    }
    function list(){
      const options=stock().map(item=>{
        const suffix=isOwned(item.id)?(equipped()===item.id?'Equipped':'Owned'):'$'+item.price;
        return [item.name+' · '+item.rarity+' · '+suffix,()=>details(item.id,false)];
      });
      options.push(['Carried weapons ('+carried().length+')',()=>inventory(0)],['Back to safehouse',back]);
      return view('Standard weapons','Budget <b>$'+player.budget+'</b> · Visit '+visit.number+
        '<br>Choose a weapon to compare its stats. Stock changes on your next visit.',options);
    }
    function inventory(page){
      const items=carried(),pageSize=6,start=page*pageSize;
      const options=items.slice(start,start+pageSize).map(item=>
        [item.name+' · '+item.rarity+(equipped()===item.id?' · Equipped':''),()=>details(item.id,true,page)]);
      if(start>0)options.push(['Previous weapons',()=>inventory(page-1)]);
      if(start+pageSize<items.length)options.push(['More weapons',()=>inventory(page+1)]);
      options.push(['Back to this visit’s stock',list]);
      const text=items.length?'Select a carried weapon to inspect or equip.':'Your first purchase will appear here.';
      return view('Carried weapons',text,options);
    }
    function details(id,fromInventory,page=0,notice=''){
      const item=(fromInventory?carried():stock()).find(record=>record.id===id);
      if(!item)return list();
      const owned=isOwned(id),active=equipped()===id;
      const options=[],labels=stats?stats(item):[
        ['Damage',item.damage+' HP'],['Recovery',(item.cooldown/1000).toFixed(2)+' s'],['Reach',item.reach+' units']
      ];
      const statLine=labels.map(([key,value])=>escape(key)+' <b>'+escape(value)+'</b>').join(' · ');
      let body='<b>'+escape(item.familyLabel)+'</b> · '+escape(item.rarity)+'<br>'+statLine+'<br><br>';
      if(owned){
        body+=active?'Equipped · '+escape(equippedHint):'In your inventory';
        options.push([active?'Holster weapon':'Equip '+item.name,()=>{
          if(arms.equip(player,active?null:id,persist))details(id,fromInventory,page);
          else onSaveFailure();
        }]);
      }else{
        body+='Price <b>$'+item.price+'</b> · Budget $'+player.budget;
        if(player.budget>=item.price)options.push(['Buy and equip — $'+item.price,()=>{
          if(arms.purchase(player,site,visit.number,id,persist))details(id,false,page,'Purchase saved.');
          else if(player.budget<item.price||isOwned(id))details(id,false,page);
          else onSaveFailure();
        }]);
        else body+=' · $'+(item.price-player.budget)+' more needed';
      }
      if(notice)body+='<br>'+escape(notice);
      options.push(fromInventory?['Back to carried weapons',()=>inventory(page)]:['Back to this visit’s stock',list]);
      return view(item.name,body,options);
    }
    return list();
  }
  root.TechOpsSafehouseArmsShop={open};
})(typeof globalThis!=='undefined'?globalThis:this);
