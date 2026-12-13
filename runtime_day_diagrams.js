/* Local equipment portraits. The host owns the 600 × 300 coordinate space,
 * focusable inspection pins and evidence. A drawing never advances a case. */
(function (root) {
  'use strict';
  const ink = '#071323', recess = '#102135', deep = '#18344b', steel = '#34546c';
  const edge = '#708fa4', mid = '#98b6c7', pale = '#c6dce1', white = '#faf3dc';
  const blue = '#33789a', cyan = '#76f6f2', gold = '#ffb455', rust = '#b26631';

  function rect(x, y, w, h, fill) {
    return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
  }
  function path(d, fill) { return '<path d="'+d+'" fill="'+fill+'"/>'; }
  function line(d, color, width = 3) {
    return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"/>';
  }
  function label(x, y, text, fill = pale, size = 15) {
    return '<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-family="ui-monospace,monospace" font-size="'+size+'" font-weight="bold">'+text+'</text>';
  }
  function repeat(n, draw) {
    let markup = '';
    for (let i = 0; i < n; i++) markup += draw(i);
    return markup;
  }
  function wire(d, color = edge) { return line(d, ink, 10) + line(d, color, 6) + line(d, pale, 1); }
  function lamp(x, y, on, color = cyan) {
    return (on ? rect(x-13,y-10,26,20,'#70ffff18') : '') + rect(x-8,y-6,16,12,ink) + rect(x-5,y-3,10,6,on ? color : steel)
      + (on ? rect(x-3,y-3,6,2,white) : '');
  }
  function screw(x,y) { return rect(x-3,y-3,7,7,deep)+rect(x-2,y,5,2,edge); }
  function plate(x, y, w, h, base = steel, rim = edge, bottom = deep) {
    const r = x+w, b = y+h;
    return path('M'+(x+5)+' '+y+'h'+(w-10)+'v4h5v'+(h-8)+'h-5v4h-'+(w-10)+'v-4h-5V'+(y+4)+'h5Z',base)
      +rect(x+5,y,w-10,3,rim)+rect(x,y+4,3,h-9,rim)
      +rect(r-4,y+4,4,h-8,bottom)+rect(x+5,b-5,w-10,5,bottom);
  }
  function vent(x,y,n,h) { return repeat(n,i=>rect(x+6*i,y,3,h,recess)); }
  function barcode(x,y) {
    return rect(x,y,74,20,white)+repeat(17,i=>rect(x+4+i*4,y+3,[2,1,3,2,3][i%5],14,ink));
  }
  function shadow(x,w) {
    return path('M'+x+' 239h'+w+'l-16 14h-'+w+'Z',ink);
  }
  // Shallow angled key rows, shared by notebook decks and the service keyboard.
  function keys(x, y, pitch, height, columns, rows, light) {
    return repeat(rows,row=>repeat(columns-(row===rows-1 ? 5 : 0),col=>{
      const space = row===rows-1 && col===3;
      const left = x+(col+(row===rows-1 && col>3?5:0))*pitch;
      const top = y+row*height, w = (space?6:1)*pitch-2;
      const cap = light && (col===0 || col===columns-1) ? edge : steel;
      return rect(left,top,w,height-2,cap)+rect(left,top,w,2,mid)
        +(light && !space ? rect(left+4,top+5,5,3,pale) : '');
    }));
  }

  // Industrial work mat with recessed channels and corner registration marks.
  const mat = rect(0,0,600,300,'#102233')+rect(0,0,600,202,'#152c3f')
    +repeat(12,i=>rect(i*52,0,2,202,'#102538'))
    +repeat(4,i=>rect(0,i*52,600,2,'#102538'))
    +rect(0,196,600,7,ink)+rect(0,203,600,3,'#304d62')
    +repeat(6,i=>line('M'+i*150+' 208l'+(i-2)*24+' 90','#1a3142',2))
    +repeat(3,i=>rect(0,214+24*i,600,2,'#1b3345'))
    +line('M16 36V16H36M564 16H584V36M16 264V284H36M564 284H584V264',edge,3)
    +repeat(9,i=>rect(208+i*23,280,14,3,i===4?edge:steel));

  function printer(labelPrinter, paper, feed) {
    let s = shadow(94,430)+rect(122,231,54,17,ink)+rect(397,231,54,17,ink);
    // The prior result stays in the tray on subsequent workstation visits.
    const sheet = '<g class="day-paper" data-feed="'+(feed===true)+'">';
    if (labelPrinter) {
      // Exposed thermal roll, recessed feed gate and tear bar.
      s += plate(161,27,241,55,edge,mid,steel)+rect(195,32,170,46,white)
        +rect(195,38,170,5,pale)+rect(195,58,170,16,mid)
        +rect(146,39,34,30,deep)+rect(387,39,33,30,deep)
        +plate(104,67,356,176,mid,pale,edge)
        +path('M460 71H478L508 103V227L456 243V75Z',steel)
        +path('M459 75H474L502 104H459Z',edge)
        +rect(104,108,354,5,edge)+rect(104,112,354,3,pale)
        +plate(133,78,140,24,steel,edge,recess)+rect(145,86,94,7,deep)
        +rect(147,86,19,7,gold)+vent(476,129,4,66)
        +plate(128,133,248,66,deep,steel,ink)+rect(142,143,220,37,ink)
        +rect(151,150,202,7,edge)+rect(174,149,158,13,pale)
        +repeat(20,i=>rect(152+i*10,177,5,5,edge))
        +plate(387,124,56,90,steel,edge,deep)+lamp(415,143,true)
        +plate(400,164,30,30,deep,edge,ink)+path('M410 174h12l-6 9Z',pale)
        +rect(125,211,242,10,edge)+rect(404,87,30,9,gold);
      if (paper) {
        s += sheet+path('M174 157H332L361 227H203Z',steel)
          +path('M174 157H332L347 227H189Z',white)
          +path('M174 157H332L336 173H177Z',pale)
          +barcode(227,183)+rect(228,209,54,5,steel)+'</g>';
      }
    } else {
      s += plate(125,28,309,84,edge,mid,deep)+rect(157,15,238,68,white)
        +rect(157,21,238,3,mid)+rect(157,29,238,5,pale)
        +plate(78,67,414,175,mid,pale,edge)
        +path('M492 71H503L531 108V219L492 239Z',steel)
        +path('M492 71H502L531 108H492Z',edge)+vent(502,125,4,56)
        +plate(99,83,253,32,steel,edge,deep)+rect(108,92,231,12,ink)
        +plate(368,79,105,43,deep,edge,recess)+rect(377,87,61,22,'#176473')
        +rect(383,95,46,5,cyan)+lamp(454,97,true)
        +rect(82,129,406,5,edge)+rect(82,134,406,3,pale)
        +plate(103,144,292,47,deep,steel,ink)+rect(116,151,266,20,ink)
        +rect(117,156,260,5,edge)+rect(115,183,267,4,edge)
        +rect(101,198,368,30,edge)+rect(102,201,366,6,pale)
        +rect(205,207,134,15,deep)+vent(418,151,8,33);
      if (paper) {
        s += sheet+path('M150 163H350L388 241H183Z',deep)
          +path('M150 163H350L369 240H154Z',white)
          +path('M150 163H350L354 178H152Z',pale)
          +repeat(3,i=>rect(196,183+i*11,114-i*12,5,steel))
          +repeat(3,i=>rect(197+i*32,220,27,7,[blue,rust,ink][i]))+'</g>';
      }
    }
    if (labelPrinter) {
      s += screw(119,88)+screw(441,88)+screw(119,221)+screw(441,221)
        +rect(291,83,84,10,edge)+rect(297,86,47,4,pale)
        +rect(118,118,258,4,pale)+rect(385,116,60,5,pale)
        +rect(389,215,54,3,pale)+rect(444,130,4,77,pale)
        +repeat(5,i=>path('M'+(188+i*15)+' 99h8l-5 5h-8Z',edge))
        +line('M476 204L499 197M476 212L499 205',edge)
        +rect(413,126,22,3,mid)
        +path('M104 85H112V103H104ZM104 115H112V200H104Z',pale);
    } else {
      s += rect(83,91,6,28,pale)+rect(84,138,5,48,pale)
        +rect(489,111,5,112,steel)+rect(488,135,39,3,deep)
        +rect(398,198,64,6,steel)+rect(403,198,17,6,gold);
    }
    return s;
  }

  function monitor(x,y,w,h) {
    return plate(x,y,w,h,deep,edge,ink)+rect(x+9,y+9,w-18,h-23,ink)
      +rect(x+14,y+14,w-28,h-33,'#134363')
      +path('M'+(x+14)+' '+(y+14)+'h'+(w-28)+'l-'+(w-28)+' '+Math.floor((h-33)*.75)+'Z','#1e5371')
      +rect(x+w-38,y+h-9,13,3,cyan);
  }
  function desktop(fixed,station) {
    const plating = station==='plating_workstation';
    let s = shadow(87,440)+wire('M340 146H380V223H411')
      +plate(170,186,51,43,steel,edge,deep)+rect(140,219,111,11,edge)
      +monitor(54,26,298,172)+plate(383,30,136,214,steel,mid,recess)
      +rect(396,46,109,37,deep)+rect(404,59,89,6,ink)+rect(474,73,16,3,mid)
      +lamp(470,126,true)+rect(402,111,38,10,ink)+rect(402,130,38,10,ink)
      +rect(397,158,103,64,deep)+vent(406,167,15,46)
      +path('M67 224H320L338 246H56Z',steel)+rect(73,229,242,9,deep)
      +repeat(12,i=>rect(79+i*19,230,13,6,edge));
    if (plating) {
      s += rect(83,55,240,18,steel)+line('M91 143H132V96H166V128H191V115H211',cyan,5)
        +line('M211 115H269V91H314',fixed?cyan:edge,5)
        +repeat(5,i=>rect(89+i*45,156,30,8,i===3&&!fixed?gold:blue));
    } else {
      s += rect(90,54,227,95,pale)+rect(90,54,227,15,steel)
        +repeat(4,i=>rect(102,77+i*16,63,8,edge)+rect(176,77+i*16,120-i*17,8,blue))
        +rect(90,156,227,10,ink)+rect(90,156,fixed?227:135,10,cyan);
    }
    return s;
  }
  function display(fixed, shared, seen) {
    let s = shadow(90,431)+rect(218,178,67,51,steel)+rect(179,222,144,15,edge)
      +monitor(72,23,400,174);
    if (shared) {
      s += wire('M360 180V228H397',gold)+rect(348,175,24,26,rust)
        +plate(389,154,135,74,steel,mid,ink)+rect(398,164,116,50,deep)
        +path('M384 225H527L551 242H358Z',mid)+rect(396,228,122,6,steel);
    } else {
      s += wire('M343 187V218H376',gold)+wire('M483 219H543V250')
        +plate(356,184,146,63,steel,mid,recess)+barcode(370,193)
        +vent(374,219,11,15)+lamp(477,210,true);
    }
    if (shared&&!fixed) {
      s += rect(157,70,218,59,ink)+label(185,108,'NO SIGNAL',pale,28);
      if(seen('display_input')) s += rect(178,40,100,26,steel)+label(196,59,'HDMI 2',white,18);
    } else {
      // Original wing silhouette across the lobby schedule or presentation.
      s += path('M105 124L216 85L241 91L209 106L149 115Z',pale)
        +path('M168 108L209 62L225 61L207 99Z',white)
        +path('M168 112L223 142L237 142L201 105Z',mid)
        +repeat(4,i=>rect(268,73+i*23,20,10,i===0?gold:cyan)+rect(300,73+i*23,122-i*8,10,edge));
      if(!shared&&!fixed) s+=rect(86,37,372,24,'#704228')+label(107,55,'SIGN IN',white,17);
    }
    if(shared && seen('display_port_label')) s += rect(207,134,99,28,ink)+label(221,154,'HDMI 1',gold,19)
      +line('M306 148H317L347 178',gold);
    return s;
  }

  function laptop(mac, fixed) {
    const x = mac?101:178, w = mac?397:237;
    let s = shadow(x-34,w+75)+plate(x,21,w,158,mac?mid:steel,pale,deep)
      +rect(x+7,28,w-14,142,ink)+rect(x+13,34,w-26,129,deep)
      +rect(x+w/2-15,30,30,10,ink)+rect(x+w/2-2,33,4,4,edge)
      +path('M'+x+' 179h'+w+'l32 54h-'+(w+64)+'Z',mac?pale:mid)
      +rect(x-32,233,w+64,9,steel)+rect(x+67,234,w-134,4,edge);
    if (mac) {
      s+=rect(157,50,284,99,pale)+rect(157,50,284,17,blue)
        +plate(178,79,47,46,steel,edge,deep)+rect(185,86,33,24,cyan)
        +repeat(3,i=>rect(242,79+i*13,150-i*18,6,steel))
        +rect(242,124,165,9,edge)+rect(242,124,fixed?165:50,9,blue)
        +rect(146,183,308,34,ink)+keys(151,184,25,8,12,4,false)
        +rect(246,220,107,10,mid)+barcode(105,205)
        +wire('M97 187H51V224H22')+rect(79,181,32,12,pale);
    } else {
      s+='<g transform="translate(31 0)">'+rect(168,51,196,95,'#153f5a')
        +path('M198 108L264 65L334 87L265 135Z',blue)
        +line('M198 108L264 65L334 87L265 135ZM201 109L269 97L332 88M264 66L269 97L265 134',cyan)
        +rect(161,184,210,31,deep)+keys(165,185,17,7,12,4,false)+rect(231,218,72,11,edge)
        +rect(136,180,18,18,ink)+wire('M113 189H19V251H450V175',gold)
        +rect(fixed?127:113,184,19,11,pale)+rect(fixed?98:84,180,32,19,rust)
        +rect(fixed?100:86,181,26,9,gold)+'</g>'
        +wire('M472 114V73H552V125')+wire('M511 168V217H565')
        +plate(426,102,130,75,steel,mid,recess)+vent(439,116,12,14)
        +lamp(510,151,true)+lamp(537,151,fixed)+rect(435,145,34,12,ink)
        +rect(468,172,26,13,rust);
    }
    return s;
  }


  function meeting(fixed,id,seen) {
    const camera = id==='meet_room_camera', teams = id==='teams_room_account';
    let s = shadow(69,473)+monitor(107,37,376,141);
    for (const x of [51,499]) {
      s += plate(x,54,42,120,steel,edge,recess)+rect(x+6,61,30,102,deep)
        +repeat(2,i=>rect(x+8,73+47*i,26,29,ink)+rect(x+14,80+47*i,14,15,steel));
    }
    // The room calendar, camera preview and call tiles are separate views.
    if (teams) {
      s += plate(155,63,279,82,deep,blue,ink)+rect(172,79,121,7,mid)
        +rect(172,99,83,7,edge)+rect(172,121,111,6,blue)
        +rect(304,78,110,51,fixed?blue:'#713d27')+label(323,109,fixed?'JOIN':'SIGN IN',white,17);
    } else {
      s += repeat(2,i=>{
        const x=140+i*115;
        return rect(x,62,103,83,deep)+rect(x+36,73,30,29,edge)
          +rect(x+24,111,54,17,edge)+rect(x+7,135,43,4,blue);
      })+rect(372,61,82,53,ink)+rect(379,68,68,39,steel);
      if(camera&&!fixed) s += rect(382,72,60,30,mid)+rect(387,85,46,9,white);
      else s += path('M396 80H430L444 102H382Z',mid)+rect(400,87,22,5,deep);
      s += repeat(4,i=>rect(377+i*20,132,13,10,i===3?'#f08265':cyan));
    }
    s+=plate(234,12,122,36,steel,mid,ink)+plate(271,15,48,29,deep,edge,ink)
      +rect(281,17,26,21,ink)+rect(285,21,15,12,blue)+rect(285,21,6,5,cyan)
      +vent(244,23,4,9)+vent(324,23,4,9)
      +path('M102 184H496L557 242H44Z',edge)+rect(44,242,513,8,steel)
      +path('M111 189H490L534 232H65Z',mid)
      +plate(381,179,114,54,steel,pale,deep)+rect(390,185,95,36,ink)
      +rect(398,192,79,21,blue)+rect(431,199,32,7,cyan)
      +plate(181,208,122,29,deep,steel,ink)+rect(196,206,89,8,steel)
      +vent(219,216,9,10)+(id==='meet_room_audio'?lamp(202,222,fixed):vent(194,216,3,10))
      +wire('M302 222H348V170',gold)+rect(334,169,28,14,deep)
      +rect(342,id==='meet_room_audio'&&!fixed?184:177,12,17,rust);
    if (camera&&seen('camera_identity')) {
      s+=rect(257,47,115,21,ink)+label(264,63,'HARBOR-CAM',pale,16)
        +plate(79,180,107,39,steel,edge,deep)+rect(108,166,48,16,deep)
        +rect(116,162,32,6,cyan)+label(93,204,'CART-CAM',white,16);
    }
    return s;
  }

  function keyboard(fixed,inspected) {
    const channel = fixed?1:2;
    let s = shadow(50,486)+plate(44,45,510,201,steel,mid,recess)+rect(55,55,487,47,deep)
      +rect(56,106,485,123,ink)+keys(61,111,34,23,14,5,true)
      +rect(61,111,32,21,gold)+rect(67,116,9,3,white)
      +label(132,84,'CHANNEL',mid,18)+barcode(413,69)+lamp(516,78,true);
    for (let c=1;c<=3;c++) {
      const x=186+c*48, active=inspected&&c===channel;
      s+=plate(x,61,38,35,active?cyan:steel,active?white:edge,active?blue:recess)
        +label(x+13,85,c,active?ink:pale,19);
    }
    return s;
  }
  function mouse(fixed) {
    let s = shadow(102,397)+path('M104 31H185V39H201V55H211V82H217V189H209V213H198V230H184V240H168V245H118V240H103V230H89V213H79V189H71V82H77V55H87V39H104Z',edge)
      +path('M105 31H183V40H198V54H206V77H210V186H200V208H188V220H176V228H114V220H98V208H86V186H78V77H82V54H91V40H105Z',mid)
      +path('M105 31H183V36H108V45H96V59H87V124H78V77H82V54H91V40H105Z',pale)
      +rect(78,130,132,6,steel)+rect(141,31,5,102,steel)
      +plate(127,65,34,56,deep,steel,ink)+repeat(5,i=>rect(136,73+i*8,16,4,edge))
      +lamp(145,190,true)+rect(71,121,7,34,steel)+rect(71,163,7,18,steel)
      +plate(271,110,220,132,steel,edge,deep)+rect(279,120,200,15,recess)
      +rect(316,124,38,11,gold)+rect(279,138,202,5,mid)
      +rect(306,25,193,54,steel)+rect(306,72,193,7,deep)
      +rect(378,41,52,22,ink)+rect(384,45,40,6,edge)+lamp(470,50,true)
      +label(287,101,'PAIRED RECEIVER',pale,19);
    if (fixed) s+=rect(385,46,37,10,mid)+plate(381,53,45,29,deep,edge,ink);
    else s+=rect(380,156,41,44,pale)+rect(387,166,7,15,steel)+rect(405,166,7,15,steel)
      +plate(375,191,51,36,recess,edge,ink)+rect(388,205,23,6,mid);
    return s;
  }
  function timeClock(fixed) {
    return shadow(98,380)+wire('M447 218H520V256')
      +plate(77,24,395,220,steel,mid,recess)+plate(98,45,259,90,deep,edge,ink)
      +rect(112,57,230,65,ink)+label(162,103,fixed?'SYNC':'07:42',fixed?cyan:white,34)
      +(fixed?'':path('M297 68L319 108H275Z',gold)+rect(294,83,6,12,deep)+rect(294,99,6,5,deep))
      +repeat(3,i=>repeat(3,j=>plate(106+j*71,145+i*29,61,26,deep,edge,ink)+rect(129+j*71,155+i*29,12,5,mid)))
      +plate(373,48,78,133,deep,edge,ink)+rect(386,59,13,108,ink)
      +repeat(5,i=>rect(411,67+i*21,26,6,steel))
      +lamp(394,213,true)+lamp(428,213,true);
  }
  function hmi(fixed) {
    return shadow(72,459)+plate(66,26,468,223,edge,pale,steel)
      +plate(88,45,224,167,deep,mid,ink)+rect(101,57,198,130,'#102b41')
      +rect(111,67,164,11,steel)+rect(112,91,85,6,blue)
      +line('M113 154H144V113H177V134H207V119H247V147H285',cyan,5)
      +rect(111,166,fixed?158:97,8,fixed?cyan:gold)
      +repeat(5,i=>rect(103+39*i,194,29,9,steel))
      +plate(328,43,183,96,steel,mid,deep)
      +repeat(3,i=>lamp(381+i*44,85,i===1)+rect(366+i*44,104,29,6,edge))
      +plate(329,151,182,73,steel,mid,deep)+vent(345,167,10,38)
      +plate(431,161,50,50,gold,white,rust)+plate(439,168,33,34,'#b54436','#f88555','#602b31')
      +screw(79,38)+screw(519,38)+screw(79,232)+screw(519,232)
      +repeat(12,i=>path('M'+(101+i*16)+' 221h8l-7 13h-8Z',i%2?deep:gold));
  }
  function scanner(fixed) {
    return shadow(70,419)+rect(131,152,38,71,steel)+rect(92,211,116,13,edge)
      +monitor(55,30,244,131)+rect(90,61,175,11,blue)+rect(90,84,97,6,edge)
      +barcode(94,103)+rect(182,103,71,21,fixed?cyan:steel)
      +wire('M415 186V237H224V154')+wire('M170 155V247H311V233H339V215',gold)
      +plate(255,161,121,70,pale,white,edge)+rect(320,177,41,37,deep)
      +rect(328,190,23,27,gold)+rect(355,171,11,5,blue)
      +line('M311 233H339V215',ink,9)+line('M311 233H339V215',gold,5)
      +path('M354 75L393 30L509 83L486 139L454 125L427 202L381 187L408 107Z',deep)
      +path('M359 74L394 36L506 85L484 125L451 111L424 191L387 179L414 102Z',mid)
      +path('M380 67L393 48L494 94L484 113Z',recess)
      +line('M394 61L480 100',cyan,5)+line('M380 83L439 110L412 179',steel,9)
      +path('M403 123L424 130L418 151L399 143Z',gold);
  }
  function accessPoint(fixed, inspected) {
    return shadow(61,471)+rect(45,24,250,7,steel)
      +path('M84 31H236L265 66L243 88H80L57 66Z',edge)
      +path('M84 31H236L254 56L236 75H86L70 57Z',pale)
      +rect(64,57,192,4,mid)+lamp(201,66,fixed)
      +wire('M162 88V110H554V223H510')
      +plate(58,139,481,94,steel,mid,recess)+rect(86,155,423,62,deep)
      +rect(96,165,59,37,steel)+rect(103,175,45,7,edge)
      +repeat(6,i=>{
        const x=178+i*53;
        return rect(x,160,41,28,ink)+rect(x+5,161,31,4,edge)
          +rect(x+6,i===0&&!fixed?186:175,30,25,i===0?gold:edge)
          +lamp(x+38,209,i!==0||fixed);
      })
      +(inspected?rect(174,114,48,23,ink)+label(186,132,'AP',gold,20):'')
      +wire('M198 195V252H68',gold)+wire('M251 197V245H472V230')+wire('M304 197V235H445V230')
      +screw(72,159)+screw(72,213)+screw(522,159)+screw(522,213);
  }

  function diagram(kind, fixed, station, evidence, feed) {
    const seen = id => Array.isArray(evidence) && evidence.includes(id);
    let s;
    switch (kind) {
      case 'printer': case 'label_printer':
        s = printer(kind==='label_printer'||station==='shipping_printer', seen('printer_self_test'), feed); break;
      case 'laptop': case 'apple_laptop': s = laptop(kind==='apple_laptop', fixed); break;
      case 'mini_pc': s = display(fixed, false); break;
      case 'meeting_room': s = meeting(fixed,station,seen); break;
      case 'keyboard': s = keyboard(fixed,fixed||seen('keyboard_channel')); break;
      case 'mouse': s = mouse(fixed); break;
      case 'time_clock': s = timeClock(fixed); break;
      case 'plc_hmi': case 'plc': case 'hmi': s = hmi(fixed); break;
      case 'industrial_scanner': case 'scanner': s = scanner(fixed); break;
      case 'access_point': case 'network': case 'ap': s = accessPoint(fixed, seen('patch_lead')); break;
      default: s = station==='shared_display_input'?display(fixed,true,seen):desktop(fixed,station);
    }
    const name = String(kind||'equipment').replace(/[^a-z0-9_ -]/gi,'').replace(/_/g,' ');
    return '<svg viewBox="0 0 600 300" role="img" aria-label="'+name+' inspection diagram" shape-rendering="crispEdges">'+mat+s+'</svg>';
  }
  root.TechOpsDayDiagrams = {render:diagram};
})(typeof globalThis!=='undefined'?globalThis:this);
