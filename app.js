/* The Garage Shop — POS screen (Counter). Local, single device.
   Roles: admin (all), teller1 (trade only, no cost/profit/settings/delete). */
(function(){
'use strict';
var KEY='garageshop_v1';
var $=function(s){return document.querySelector(s);};
var $$=function(s){return [].slice.call(document.querySelectorAll(s));};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
var UP=function(s){return String(s==null?'':s).toUpperCase();};
var num=function(v){var n=parseFloat(v);return isNaN(n)?0:n;};
var r2=function(n){return Math.round((num(n)+Number.EPSILON)*100)/100;};
var today=function(){var d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);};
var uid=function(){return (self.crypto&&crypto.randomUUID)?crypto.randomUUID()
  :'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);};

/* ---------------- data ---------------- */
function seed(){return{
  cfg:{name:'THE GARAGE SHOP',addr:'21 SAPRE ROAD, SAPRE TOWN, 098-1234567',extra:'',
       cur:'',email:'',taxon:'Y',taxlbl:'VAT',taxpc:15,incl:'N',
       thanks:'THANK YOU FOR YOUR BUSINESS!',rate:25,apin:'1234',spin:'1111',
       ipre:'',nextno:56,ipad:6,cpre:'CN',cnext:1,cpad:6,
       psize:'80',sf1:'',sf2:'',vatno:'',coregno:'',
       qpre:'QU-',qnext:1,qpad:6,
       pwidth:72,pmargin:2,pfont:9,pcompact:'Y'},
  users:[{id:uid(),name:'ADMIN',pin:'1234',role:'admin'},
         {id:uid(),name:'TELLER1',pin:'1111',role:'teller'}],
  cats:[{id:uid(),cat:'BRAKES',sub:'SHOES & PADS'},{id:uid(),cat:'BRAKES',sub:'DISCS'},
        {id:uid(),cat:'LUBRICANTS',sub:'ENGINE OIL'},{id:uid(),cat:'LUBRICANTS',sub:'GEAR OIL'},
        {id:uid(),cat:'IGNITION',sub:'SPARK PLUGS'},{id:uid(),cat:'ELECTRICAL',sub:'BULBS'},
        {id:uid(),cat:'ACCESSORIES',sub:'WIPERS'}],
  items:[
    {id:uid(),code:'TR6878',desc:'BRAKE SHOES HG677',cat:'BRAKES',sub:'SHOES & PADS',cost:40,sell:64,qty:12,min:4},
    {id:uid(),code:'FG5636',desc:'WIPER BLADES HONDA G767',cat:'ACCESSORIES',sub:'WIPERS',cost:90,sell:149.5,qty:8,min:3},
    {id:uid(),code:'SS763553',desc:'HELIX 5L',cat:'LUBRICANTS',sub:'ENGINE OIL',cost:410,sell:589,qty:6,min:2},
    {id:uid(),code:'ALSY6YU',desc:'SPARK PLUGS F566',cat:'IGNITION',sub:'SPARK PLUGS',cost:38,sell:60,qty:20,min:8},
    {id:uid(),code:'1299UHK',desc:'LIGHT BULBS TYTU8',cat:'ELECTRICAL',sub:'BULBS',cost:12,sell:19.4,qty:30,min:10},
    /* labour is a SERVICE item: unique code, never counted, sellable any number of times */
    {id:uid(),code:'LAB01',desc:'LABOUR - MINOR SERVICE',type:'SERVICE',cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:600,qty:0,min:0},
    {id:uid(),code:'LAB02',desc:'LABOUR - MAJOR SERVICE',type:'SERVICE',cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:1200,qty:0,min:0},
    {id:uid(),code:'LAB03',desc:'LABOUR - CHANGE BRAKES',type:'SERVICE',cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:230,qty:0,min:0},
    {id:uid(),code:'LAB04',desc:'LABOUR - REPLACE CLUTCH',type:'SERVICE',cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:780,qty:0,min:0},
    {id:uid(),code:'LAB05',desc:'LABOUR - DIAGNOSTICS',type:'SERVICE',cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:350,qty:0,min:0},
    {id:uid(),code:'LAB99',desc:'LABOUR - HOURLY RATE',type:'SERVICE',cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:0,qty:0,min:0}
  ],
  customers:[{id:uid(),name:'CASH SALE',phone:'',email:'',veh:'',addr:'',town:''},
             {id:uid(),name:'MARY JANE',phone:'086-08998900',email:'mary@example.com',veh:'',
              addr:'',town:''}],
  invoices:[],receipts:[]
};}
var db;
try{db=JSON.parse(localStorage.getItem(KEY));}catch(e){db=null;}
(function repair(){
  var d=seed();
  if(!db||typeof db!=='object'){
    db=d;db.cfg.labSeeded=1;
    /* Nothing has ever been sold on this copy. The rows below are only samples, so
       they are tagged: if this till later joins a cloud that already holds a real
       catalogue, the samples are dropped instead of being pushed up into it. This is
       what makes it safe to open the app at a new web address. */
    db.cfg.fresh=1;
    for(i=0;i<db.items.length;i++)db.items[i].seeded=1;
    for(i=0;i<db.customers.length;i++)db.customers[i].seeded=1;
    return;}
  if(!(db.items instanceof Array)||!db.items.length) db.items=d.items;
  if(!(db.customers instanceof Array)||!db.customers.length) db.customers=d.customers;
  if(!(db.invoices instanceof Array)) db.invoices=[];
  if(!(db.receipts instanceof Array)) db.receipts=[];
  /* migrate old two-PIN setup into the users table */
  if(!(db.users instanceof Array)||!db.users.length){
    db.users=[{id:uid(),name:'ADMIN',pin:String(db.cfg&&db.cfg.apin?db.cfg.apin:'1234'),role:'admin'},
              {id:uid(),name:'TELLER1',pin:String(db.cfg&&db.cfg.spin?db.cfg.spin:'1111'),role:'teller'}];
  }
  for(i=0;i<db.users.length;i++){var uu=db.users[i];
    uu.name=UP(uu.name);if(!uu.role)uu.role='teller';if(!uu.id)uu.id=uid();}
  /* per-line VAT flag on historic invoices */
  for(i=0;i<db.invoices.length;i++){var iv=db.invoices[i];
    for(var q2=0;q2<(iv.lines||[]).length;q2++)
      if(iv.lines[q2].vat===undefined) iv.lines[q2].vat='Y';}
  if(!(db.cats instanceof Array)||!db.cats.length){
    db.cats=[];var seenP={};
    for(var z=0;z<db.items.length;z++){var zi=db.items[z],zk=UP(zi.cat)+'|'+UP(zi.sub);
      if(UP(zi.cat)&&!seenP[zk]){seenP[zk]=1;db.cats.push({id:uid(),cat:UP(zi.cat),sub:UP(zi.sub)});}}
    if(!db.cats.length) db.cats=d.cats;
  }
  /* force stored text to caps */
  for(i=0;i<db.items.length;i++){var ui=db.items[i];
    ui.code=UP(ui.code);ui.desc=UP(ui.desc);ui.cat=UP(ui.cat);ui.sub=UP(ui.sub);}
  for(i=0;i<db.customers.length;i++){var uc=db.customers[i];
    uc.name=UP(uc.name);uc.veh=UP(uc.veh);}
  if(!db.cfg||typeof db.cfg!=='object') db.cfg={};
  for(var k in d.cfg) if(db.cfg[k]===undefined||db.cfg[k]===null||db.cfg[k]==='') db.cfg[k]=d.cfg[k];
  var i;
  for(i=0;i<db.items.length;i++){var it=db.items[i];
    if(it.cat===undefined)it.cat='';if(it.sub===undefined)it.sub='';
    if(it.cost===undefined)it.cost=0;if(it.min===undefined)it.min=0;}
  for(i=0;i<db.customers.length;i++){
    var cc=db.customers[i];
    if(cc.email===undefined)cc.email='';
    if(cc.addr===undefined)cc.addr='';
    if(cc.town===undefined)cc.town='';
  }
  for(i=0;i<db.items.length;i++) if(!db.items[i].type) db.items[i].type='STOCK';
  /* seed the standard labour codes once, so the workshop has something to pick */
  if(!db.cfg.labSeeded){
    var LAB=[['LAB01','LABOUR - MINOR SERVICE',600],['LAB02','LABOUR - MAJOR SERVICE',1200],
             ['LAB03','LABOUR - CHANGE BRAKES',230],['LAB04','LABOUR - REPLACE CLUTCH',780],
             ['LAB05','LABOUR - DIAGNOSTICS',350],['LAB99','LABOUR - HOURLY RATE',0]];
    for(i=0;i<LAB.length;i++){
      var ex=null;
      for(var z=0;z<db.items.length;z++)
        if(UP(db.items[z].code)===LAB[i][0]){ex=db.items[z];break;}
      if(ex)continue;
      db.items.push({id:uid(),code:LAB[i][0],desc:LAB[i][1],type:'SERVICE',
        cat:'LABOUR',sub:'WORKSHOP',cost:0,sell:LAB[i][2],qty:0,min:0});
    }
    var haveK=false;
    for(i=0;i<db.cats.length;i++) if(UP(db.cats[i].cat)==='LABOUR'&&UP(db.cats[i].sub)==='WORKSHOP')haveK=true;
    if(!haveK) db.cats.push({id:uid(),cat:'LABOUR',sub:'WORKSHOP'});
    db.cfg.labSeeded=1;
  }
  for(i=0;i<db.invoices.length;i++){
    var vv=db.invoices[i];
    if(!vv.doc)vv.doc='INVOICE';
    if(vv.job===undefined)vv.job='';
  }
  if(db.cfg.qpre===undefined)db.cfg.qpre='QU-';
  if(db.cfg.qnext===undefined)db.cfg.qnext=1;
  if(db.cfg.qpad===undefined)db.cfg.qpad=6;
  if(db.cfg.pwidth===undefined)db.cfg.pwidth=72;
  if(db.cfg.pmargin===undefined)db.cfg.pmargin=2;
  if(db.cfg.pfont===undefined)db.cfg.pfont=9;
  if(db.cfg.pcompact===undefined)db.cfg.pcompact='Y';
  if(db.cfg.showbrowse===undefined)db.cfg.showbrowse=0;
  if(db.cfg.copies===undefined)db.cfg.copies=1;
  if(db.cfg.jnext===undefined)db.cfg.jnext=1;
  if(!db.jobs)db.jobs=[];
})();
/* the moment real work is done, this is no longer a bare install */
function notFresh(){
  if(db.cfg&&db.cfg.fresh){db.cfg.fresh=0;}
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(db));}
  catch(e){ if(window.__gsWarnQuota!==1){window.__gsWarnQuota=1;
    try{say('The browser storage is full. Connect a data folder in Settings so your books are written to real files.','err');}catch(x){} } }
  /* mirror to the data folder when one is connected */
  if(typeof FSDIR!=='undefined'&&FSDIR&&db.cfg.fsauto!==0){
    try{fsSaveAll(true);}catch(e2){}
  }
}
var C=function(){return db.cfg;};
var PRESETS={
  admin:  {pos:1,inv:1,cus:1,cat:1,rep:1,salesrep:1,set:1,users:1,del:1,cost:1,recv:1,oversell:1},
  manager:{pos:1,inv:1,cus:1,cat:1,rep:1,salesrep:1,set:1,users:0,del:1,cost:1,recv:1,oversell:1},
  teller: {pos:1,inv:1,cus:1,cat:0,rep:1,salesrep:0,set:0,users:0,del:0,cost:0,recv:0,oversell:0}
};
var PERMLABEL={pos:'Till / POS',inv:'Inventory',cus:'Customers',cat:'Categories',
  rep:'Reports',salesrep:'Sales figures',set:'Settings',users:'User admin',
  del:'Delete documents',cost:'See cost & profit',recv:'Receive stock',oversell:'Sell below zero stock'};
var ME=null;
function permsOf(u){
  if(!u)return PRESETS.teller;
  var base=PRESETS[u.role]||PRESETS.teller,out={},k;
  for(k in base)out[k]=base[k];
  if(u.perms)for(k in u.perms)out[k]=u.perms[k]?1:0;
  return out;
}
function can(k){return !!(ME&&permsOf(ME)[k]);}
function userById(id){for(var i=0;i<db.users.length;i++)if(db.users[i].id===id)return db.users[i];return null;}
function isCredit(v){return UP((v||{}).pay)==='CREDIT RETURN';}
function isQuote(v){return UP((v||{}).doc||'INVOICE')==='QUOTATION';}
/* a quotation reserves nothing and moves no stock until it becomes an invoice */
function movesStock(v){return !isQuote(v);}
function docSign(v){return isCredit(v)?-1:1;}
function docWord(v){
  if(isCredit(v))return 'CREDIT NOTE';
  if(isQuote(v))return 'QUOTATION';
  return (v&&v.mode==='workshop')?'WORKSHOP INVOICE':'INVOICE';
}
function padNo(n,w){n=String(num(n));w=Math.max(1,num(w)||6);
  while(n.length<w)n='0'+n;return n;}
/* three independent series: invoice, credit note, quotation */
function seriesOf(v){return isCredit(v)?'c':(isQuote(v)?'q':'i');}
function seriesCfg(k){
  var c=C();
  if(k==='c')return {pre:c.cpre||'',pad:c.cpad,next:num(c.cnext)||1};
  if(k==='q')return {pre:c.qpre===undefined?'QU-':c.qpre,pad:c.qpad||6,next:num(c.qnext)||1};
  return {pre:c.ipre||'',pad:c.ipad,next:num(c.nextno)||1};
}
function bumpSeries(k){
  /* 11. with two tills each keeps its own half of the number line - till 1 odd,
     till 2 even - so two tills trading offline cannot mint the same number. */
  var step=(db.cfg.step2===1)?2:1;
  if(k==='c')db.cfg.cnext=seriesCfg('c').next+step;
  else if(k==='q')db.cfg.qnext=seriesCfg('q').next+step;
  else db.cfg.nextno=seriesCfg('i').next+step;
}
function fmtNo(v){
  if(!v||v.no==null)return '';
  var s=seriesCfg(seriesOf(v));
  return s.pre+padNo(v.no,s.pad);
}
function nextNoFor(credit){return seriesCfg(credit===true?'c':(credit==='q'?'q':'i')).next;}
function previewNo(kind){
  var k=(kind===true||kind==='c')?'c':(kind==='q'?'q':'i'),s=seriesCfg(k);
  return s.pre+padNo(s.next,s.pad);
}
function curSeries(){return seriesOf(cur);}
/* Numbers are formatted by hand so the decimal point is always a full stop and the
   thousands separator always a comma, whatever locale the browser is set to. */
function fmt2(n,group){
  var v=num(n),neg=v<0;v=Math.abs(Math.round(v*100)/100);
  var w=Math.floor(v),c=Math.round((v-w)*100),i;
  if(c===100){w+=1;c=0;}
  var ws=String(w);
  if(group!==false){var o='',k=0;
    for(i=ws.length-1;i>=0;i--){o=ws.charAt(i)+o;if(++k%3===0&&i>0)o=','+o;}
    ws=o;}
  return (neg?'-':'')+ws+'.'+(c<10?'0':'')+c;
}
var money=function(n){return (C().cur||'')+fmt2(n);};
/* qty: up to 2dp, trailing zeros dropped, dot decimal */
var plain0=function(n){
  var v=Math.round(num(n)*100)/100,s=String(v);
  return s.indexOf('e')>=0?fmt2(v):s;
};
var plain=function(n){return fmt2(n);};
var plainng=function(n){return fmt2(n,false);};
var itemById=function(id){for(var i=0;i<db.items.length;i++)if(db.items[i].id===id)return db.items[i];return null;};
var itemByCode=function(c){c=String(c||'').trim().toUpperCase();
  for(var i=0;i<db.items.length;i++)if(String(db.items[i].code).toUpperCase()===c)return db.items[i];return null;};
function cats(){var s={},i;
  for(i=0;i<db.cats.length;i++){var c=UP(db.cats[i].cat).trim();if(c)s[c]=1;}
  for(i=0;i<db.items.length;i++){var c2=UP(db.items[i].cat).trim();if(c2)s[c2]=1;}
  return Object.keys(s).sort();}
function subs(cat){var s={},i;cat=UP(cat).trim();
  for(i=0;i<db.cats.length;i++){var k=db.cats[i];
    if(cat&&UP(k.cat).trim()!==cat)continue;
    var v=UP(k.sub).trim();if(v)s[v]=1;}
  for(i=0;i<db.items.length;i++){var it=db.items[i];
    if(cat&&UP(it.cat).trim()!==cat)continue;
    var v2=UP(it.sub).trim();if(v2)s[v2]=1;}
  return Object.keys(s).sort();}
function catUsage(c,sb){var n=0,i;
  for(i=0;i<db.items.length;i++){var it=db.items[i];
    if(UP(it.cat)!==UP(c))continue;
    if(sb!==undefined&&sb!==null&&UP(it.sub)!==UP(sb))continue;
    n++;}
  return n;}
/* 2. remembered filter for the categories screen */
function katF(){ db.cfg.katf=db.cfg.katf||{cat:'',sub:''}; return db.cfg.katf; }
var NEWOPT='\u002b ADD NEW\u2026';
/* a picker that also offers "+ ADD NEW..." at the bottom */
function fillPick(sel,list,allLabel,keep){
  var el=$(sel);if(!el)return;
  var v=keep!==undefined?keep:el.value;
  var html='<option value="">'+esc(allLabel)+'</option>',i;
  for(i=0;i<list.length;i++)html+='<option value="'+esc(list[i])+'">'+esc(list[i])+'</option>';
  html+='<option value="__new">'+esc(NEWOPT)+'</option>';
  el.innerHTML=html;
  el.value=(v&&list.indexOf(v)>=0)?v:'';
}
function fillKatPickers(){
  var f=katF();
  fillSel('#k_fcat',cats(),'All categories',f.cat||'');
  fillSel('#k_fsub',subs(f.cat||''),'All sub-categories',f.sub||'');
  var ac=$('#k_cat')?$('#k_cat').value:'';
  if(ac==='__new')ac='';
  fillPick('#k_cat',cats(),'Pick a category',ac);
  fillPick('#k_sub',subs(ac),'Pick a sub-category',$('#k_sub')?$('#k_sub').value:'');
}
function renderKat(){
  if(!can('cat'))return;
  fillKatPickers();
  var f=katF();
  var list=db.cats.slice().filter(function(k){
    if(f.cat&&UP(k.cat).trim()!==UP(f.cat).trim())return false;
    if(f.sub&&UP(k.sub).trim()!==UP(f.sub).trim())return false;
    return true;}).sort(function(x,y){
    var c=UP(x.cat).localeCompare(UP(y.cat));return c?c:UP(x.sub).localeCompare(UP(y.sub));});
  var html='<table class="data"><tr><th>Category</th><th>Sub-category</th><th class="n">Items</th><th class="act"></th></tr>',i,last=null;
  for(i=0;i<list.length;i++){var k=list[i];
    var cl=cats(),ci,copt='';
    if(cl.indexOf(UP(k.cat).trim())<0)cl.push(UP(k.cat).trim());
    cl.sort();
    for(ci=0;ci<cl.length;ci++)
      copt+='<option value="'+esc(cl[ci])+'"'+(UP(k.cat).trim()===cl[ci]?' selected':'')+'>'+esc(cl[ci])+'</option>';
    html+='<tr><td><select class="kin" data-kcat="'+k.id+'">'+copt+'</select></td>'+
      '<td><input class="kin" data-ksub="'+k.id+'" value="'+esc(UP(k.sub))+'"></td>'+
      '<td class="n">'+catUsage(k.cat,k.sub)+'</td>'+
      '<td class="act"><button class="act2 dl" data-kdel="'+k.id+'">Delete</button></td></tr>';
    last=UP(k.cat);}
  html+='</table>';
  $('#katlist').innerHTML=list.length?html:'<p class="muted">'+
    ((f.cat||f.sub)?'Nothing matches that filter.':'No categories yet. Add one above.')+'</p>';
  wireGrid('#katlist table.data','cat');
  $$('#katlist [data-kcat]').forEach(function(el){
    el.onchange=function(){saveKatCell(el.getAttribute('data-kcat'),'cat',el);};});
  $$('#katlist [data-ksub]').forEach(function(el){
    el.addEventListener('input',function(){el.value=UP(el.value);});
    el.onchange=function(){saveKatCell(el.getAttribute('data-ksub'),'sub',el);};});
  $$('#katlist [data-kdel]').forEach(function(el){el.onclick=function(){delKat(el.getAttribute('data-kdel'));};});
}
function katById(id){for(var i=0;i<db.cats.length;i++)if(db.cats[i].id===id)return db.cats[i];return null;}
/* add the pairing now showing in the two ADD dropdowns */
function addKat(c,s){
  c=UP(c||'').trim();s=UP(s||'').trim();
  if(!c)return 'Pick a category, or add a new one.';
  if(!s)return 'Pick a sub-category. Use GENERAL if you have no split yet.';
  for(var i=0;i<db.cats.length;i++)
    if(UP(db.cats[i].cat)===c&&UP(db.cats[i].sub)===s)return 'That pairing already exists.';
  db.cats.push({id:uid(),cat:c,sub:s});save();
  renderKat();renderInv();
  if($('#k_cat'))$('#k_cat').value=c;
  fillKatPickers();
  if($('#k_cat'))$('#k_cat').value=c;
  return null;
}
$('#k_add').onclick=function(){
  if(!can('cat'))return;
  var err=addKat($('#k_cat').value,$('#k_sub').value);
  if(err)screenMsg(err,'warn'); else screenMsg('Added.','ok');
};
/* 2. picking "+ ADD NEW..." opens an empty field. A brand-new category is only
   written once it has a sub-category, so the books never hold a half a pairing. */
if($('#k_cat')) $('#k_cat').onchange=function(){
  if($('#k_cat').value!=='__new'){fillKatPickers();return;}
  askText({title:'ADD A CATEGORY',label:'New category',hint:'e.g. LUBRICANTS'},function(v){
    var exists=cats().indexOf(v)>=0;
    if(exists){fillKatPickers();$('#k_cat').value=v;fillPick('#k_sub',subs(v),'Pick a sub-category','');
      return 'That category already exists \u2014 it is now selected, so pick or add a sub-category.';}
    var err=addKat(v,'GENERAL');
    if(err)return err;
    $('#k_cat').value=v;fillPick('#k_sub',subs(v),'Pick a sub-category','');
    screenMsg(v+' added with a GENERAL sub-category. Rename that sub-category or add more.','ok');
    return null;
  });
  $('#k_cat').value='';
};
if($('#k_sub')) $('#k_sub').onchange=function(){
  if($('#k_sub').value!=='__new')return;
  var c=UP($('#k_cat').value).trim();
  $('#k_sub').value='';
  if(!c||c==='__new'){screenMsg('Pick the category first, then add the sub-category under it.','warn');return;}
  askText({title:'ADD A SUB-CATEGORY',label:'New sub-category under '+c,hint:'e.g. ENGINE OIL'},function(v){
    var err=addKat(c,v);
    if(err)return err;
    $('#k_cat').value=c;fillPick('#k_sub',subs(c),'Pick a sub-category',v);
    return null;
  });
};
/* the filter pair: choosing a category narrows the sub-category list */
if($('#k_fcat')) $('#k_fcat').onchange=function(){
  var f=katF();f.cat=UP($('#k_fcat').value).trim();f.sub='';save();renderKat();};
if($('#k_fsub')) $('#k_fsub').onchange=function(){
  var f=katF();f.sub=UP($('#k_fsub').value).trim();save();renderKat();};
if($('#k_fclr')) $('#k_fclr').onclick=function(){
  var f=katF();f.cat='';f.sub='';save();renderKat();};
/* editing happens in the row itself - blank is refused on both halves */
function saveKatCell(id,field,el){
  var k=katById(id);if(!k)return;
  var v=UP(el.value).trim();
  if(!v){el.value=UP(k[field]);say((field==='cat'?'Category':'Sub-category')+' cannot be blank.');return;}
  var nc=field==='cat'?v:UP(k.cat).trim(), ns=field==='sub'?v:UP(k.sub).trim();
  for(var i=0;i<db.cats.length;i++){
    var o=db.cats[i];if(o.id===id)continue;
    if(UP(o.cat).trim()===nc&&UP(o.sub).trim()===ns){
      el.value=UP(k[field]);say(nc+' / '+ns+' already exists.');return;}
  }
  var oc=UP(k.cat).trim(),os=UP(k.sub).trim(),moved=0;
  for(i=0;i<db.items.length;i++){var it=db.items[i];
    if(UP(it.cat).trim()===oc&&UP(it.sub).trim()===os){it.cat=nc;it.sub=ns;moved++;}}
  k.cat=nc;k.sub=ns;save();renderKat();renderInv();draw();
  if(moved)say(moved+' item(s) moved to '+nc+' / '+ns+'.','ok');
}
function renameKat(id){
  var k=katById(id);if(!k)return;
  var nc=prompt('Category name',UP(k.cat));if(nc===null)return;nc=UP(nc).trim();
  if(!nc){say('Category cannot be blank.');return;}
  var ns=prompt('Sub-category name',UP(k.sub));if(ns===null)return;ns=UP(ns).trim();
  var oc=UP(k.cat),os=UP(k.sub),moved=0,i;
  for(i=0;i<db.items.length;i++){var it=db.items[i];
    if(UP(it.cat)===oc&&UP(it.sub)===os){it.cat=nc;it.sub=ns;moved++;}}
  k.cat=nc;k.sub=ns;save();renderKat();renderInv();draw();
  if(moved) say(moved+' item(s) moved to '+nc+(ns?' / '+ns:'')+'.','ok');
}
/* ---------------- 10. deleting a category that is in use ----------------
   Refusing outright and telling the user to go and re-file every item by hand was
   cumbersome. The app now offers to move those items itself, in one click. */
function delKat(id){
  var k=katById(id);if(!k)return;
  var n=catUsage(k.cat,k.sub);
  var label=UP(k.cat)+(k.sub?' / '+UP(k.sub):'');
  if(!n){
    ask('Delete '+label+'?',function(){
      var k2=k;
      db.cats=db.cats.filter(function(x){return x.id!==id;});save();renderKat();renderInv();
      say(label+' deleted.','ok');
      if(window.CLOUD&&CLOUD.on&&CLOUD.on())
        CLOUD.pushDeleted('cats',[k2]).catch(function(){});
    },{yes:'Delete',danger:true});
    return;
  }
  katMoveBox(k,n,label);
}
/* a small chooser: where should the items go? */
function katMoveBox(k,n,label){
  var box=$('#katmove');if(!box)return;
  var others=db.cats.filter(function(x){return x.id!==k.id;});
  var opts='<option value="">(no category)</option>',i;
  for(i=0;i<others.length;i++)
    opts+='<option value="'+others[i].id+'">'+esc(UP(others[i].cat)+(others[i].sub?' / '+UP(others[i].sub):''))+'</option>';
  box.innerHTML='<div class="chq">'+esc(label)+' is on '+n+' item(s). '+
      'Where should those items go?</div>'+
    '<div class="row">'+
      '<div class="growable" style="min-width:200px"><label>Move them to</label>'+
        '<select id="kmv_to">'+opts+'</select></div>'+
      '<div class="nogrow"><button class="btn pri" id="kmv_go">Move and delete</button></div>'+
      '<div class="nogrow"><button class="btn sec" id="kmv_no">Cancel</button></div>'+
    '</div>';
  box.hidden=false;
  $('#kmv_no').onclick=function(){box.hidden=true;box.innerHTML='';};
  $('#kmv_go').onclick=function(){
    var to=katById($('#kmv_to').value);
    var nc=to?UP(to.cat):'',ns=to?UP(to.sub||''):'';
    var moved=0,i2;
    for(i2=0;i2<db.items.length;i2++){
      var it=db.items[i2];
      if(UP(it.cat||'')===UP(k.cat)&&UP(it.sub||'')===UP(k.sub||'')){
        it.cat=nc;it.sub=ns;moved++;
      }
    }
    db.cats=db.cats.filter(function(x){return x.id!==k.id;});
    save();renderKat();renderInv();draw();
    box.hidden=true;box.innerHTML='';
    say(moved+' item(s) moved to '+(nc?nc+(ns?' / '+ns:''):'no category')+
      ', and '+label+' deleted.','ok');
    if(window.CLOUD&&CLOUD.on&&CLOUD.on())
      CLOUD.pushDeleted('cats',[k]).catch(function(){});
  };
}
function fillSel(sel,list,allLabel,keep){
  var el=$(sel);if(!el)return;
  var v=keep!==undefined?keep:el.value;
  var html='<option value="">'+allLabel+'</option>',i;
  for(i=0;i<list.length;i++)html+='<option value="'+esc(list[i])+'">'+esc(list[i])+'</option>';
  el.innerHTML=html;
  if(v&&list.indexOf(v)>=0)el.value=v;
}
var custById=function(id){for(var i=0;i<db.customers.length;i++)if(db.customers[i].id===id)return db.customers[i];return null;};


/* ---------------- 9. in-app confirm ----------------
   The browser's own confirm() draws at the top of the window, outside our design,
   and blocks the whole page. Everything now routes through this dialog instead. */
var askYes=null;
function ask(msg,onYes,opts){
  var o=opts||{};
  var box=$('#modal5');
  if(!box){ if(onYes)onYes(); return; }      /* never lose the action if markup is missing */
  $('#k_title').textContent=UP(o.title||'PLEASE CONFIRM');
  $('#k_txt').innerHTML=String(msg||'').split('\n').map(function(p){
    return p.trim()?'<p>'+esc(p)+'</p>':'';}).join('');
  $('#k_yes').textContent=o.yes||'OK';
  $('#k_no').textContent=o.no||'Cancel';
  $('#k_yes').className='btn '+(o.danger?'dgr':'pri');
  askYes=onYes||null;
  /* wired on every open: binding once at load fails if the markup is parsed
     after app.js, which is exactly how Cancel/OK came to do nothing */
  $('#k_yes').onclick=function(){var f=askYes;askClose();if(f)f();};
  $('#k_no').onclick=askClose;
  box.onclick=function(ev){if(ev.target===box)askClose();};   /* click the backdrop */
  box.hidden=false;
  setTimeout(function(){try{$('#k_yes').focus();}catch(e){}},0);
}
function askClose(){ if($('#modal5'))$('#modal5').hidden=true; askYes=null; }

/* ---------------- 2. one-field prompt ----------------
   "+ ADD NEW..." in a dropdown opens this: an empty field, nothing else on it. */
function askText(opts,onOK){
  var o=opts||{},box=$('#modal7');
  if(!box)return;
  $('#p_title').textContent=UP(o.title||'ADD');
  $('#p_lbl').textContent=o.label||'Name';
  $('#p_val').value=o.value||'';
  $('#p_val').placeholder=o.hint||'';
  $('#p_ok').textContent=o.ok||'Add';
  $('#p_msg').textContent='';$('#p_msg').className='msg';
  function shut(){box.hidden=true;}
  function go(){
    var v=UP($('#p_val').value).trim();
    if(!v){$('#p_msg').textContent='Type something first.';$('#p_msg').className='msg err';
      try{$('#p_val').focus();}catch(e){}return;}
    var err=onOK?onOK(v):null;
    if(err){$('#p_msg').textContent=err;$('#p_msg').className='msg err';return;}
    shut();
  }
  $('#p_ok').onclick=go;
  $('#p_no').onclick=shut;
  $('#p_val').onkeydown=function(ev){
    if(ev.key==='Enter'){if(ev.preventDefault)ev.preventDefault();go();}};
  $('#p_val').oninput=function(){$('#p_val').value=UP($('#p_val').value);};
  box.onclick=function(ev){if(ev.target===box)shut();};
  box.hidden=false;
  setTimeout(function(){try{$('#p_val').focus();}catch(e){}},0);
}
function askTextClose(){ if($('#modal7'))$('#modal7').hidden=true; }

/* ---------------- role ---------------- */
var role=null;
var isAdmin=function(){return can('cost');};

/* ---------------- current invoice ---------------- */
var cur=null;      /* working invoice */
var draft={code:'',item:null,desc:'',qty:1,price:'',vat:'Y',auto:true};
function resetDraft(){draft={code:'',item:null,desc:'',qty:1,price:'',vat:'Y',auto:true};acClose();}
var idx=-1;        /* index in db.invoices when editing a saved one */

function blank(){
  return {id:uid(),no:null,date:today(),cust:(db.customers[0]||{}).id,pay:'CASH',
          doc:'INVOICE',job:'',mode:'counter',lines:[],paid:0,paidTouched:false,
          status:'New',owner:role,posted:null};
}
function taxOn(){return C().taxon==='Y' && num(C().taxpc)>0;}
/* VAT is worked out line by line so an exempt line can sit next to a taxed one. */
function lineVatOn(l){return taxOn() && UP(l.vat||'Y')!=='N';}
function lineCalc(l){
  var gross=r2(num(l.qty)*num(l.price)),pc=num(C().taxpc),net,vat;
  if(!lineVatOn(l)){net=gross;vat=0;}
  else if(C().incl==='Y'){vat=r2(gross-gross/(1+pc/100));net=r2(gross-vat);}
  else {net=gross;vat=r2(gross*pc/100);}
  return {gross:gross,net:net,vat:vat,total:r2(net+vat)};
}
function calc(inv){
  var sub=0,tax=0,i;
  for(i=0;i<inv.lines.length;i++){var c=lineCalc(inv.lines[i]);sub+=c.net;tax+=c.vat;}
  sub=r2(sub);tax=r2(tax);
  return {sub:sub,tax:tax,total:r2(sub+tax)};
}

/* ---------------- stock posting ---------------- */
/* Applies the difference between what this invoice previously took out of
   stock (inv.posted) and what it takes out now. Re-saving an edited invoice
   therefore adjusts stock instead of double-counting it. */
function isService(itemId){var it=itemById(itemId);return !!(it&&UP(it.type||'STOCK')==='SERVICE');}
function postStock(inv){
  var was={},now={},i,l,id;
  var sg=docSign(inv);
  /* a quotation moves nothing; leaving any earlier posting to be reversed first */
  if(!movesStock(inv)){unpostStock(inv);return;}
  if(inv.posted) for(i=0;i<inv.posted.length;i++){l=inv.posted[i];if(l.item)was[l.item]=(was[l.item]||0)+num(l.qty);}
  for(i=0;i<inv.lines.length;i++){l=inv.lines[i];
    if(l.item&&!isService(l.item))now[l.item]=(now[l.item]||0)+num(l.qty)*sg;}
  var ids={};for(id in was)ids[id]=1;for(id in now)ids[id]=1;
  for(id in ids){
    var it=itemById(id);if(!it)continue;
    it.qty=r2(num(it.qty)-((now[id]||0)-(was[id]||0)));
  }
  inv.posted=inv.lines.filter(function(l){return l.item&&!isService(l.item);})
    .map(function(l){return {item:l.item,qty:num(l.qty)*sg};});
}
function unpostStock(inv){
  if(!inv.posted)return;
  for(var i=0;i<inv.posted.length;i++){
    var it=itemById(inv.posted[i].item);
    if(it) it.qty=r2(num(it.qty)+num(inv.posted[i].qty));
  }
  inv.posted=null;
}
/* stock already committed by THIS invoice doesn't count against it */
function committed(itemId){
  var n=0;
  if(cur&&cur.posted) for(var i=0;i<cur.posted.length;i++)
    if(cur.posted[i].item===itemId) n+=num(cur.posted[i].qty);
  return n;
}
function onHandFor(itemId){
  var it=itemById(itemId);
  return it?r2(num(it.qty)+committed(itemId)):0;
}

/* ---------------- 10. in-document notices ---------------- */
var noticeTimer=null;
/* ---------------- 2/3. quiet messages in the footer ----------------
   The bordered box under the INVOICE title pushed the whole document down every time
   it appeared, which threw the user off mid-sale. Ordinary messages now float over the
   footer for a few seconds and fade out, taking up no space in the layout at all.
   Only a message that asks a question still uses the box, because that must be read. */
/* 1. THE MESSAGE BOX
   The pop-up got in the way, so every alert now lands in one quiet bordered box that
   sits above the thank-you line in the footer. It takes no room until there is
   something to say, and a stock alert stays put until the user tabs on to the next
   line item - it is never snatched away mid-read. */
var msgArmed=false,msgTimer=null;
function setMsg(text,kind,secs){
  var box=$('#msgbox'),el=$('#msgtxt');
  if(!box||!el){screenMsg(text,kind);return;}
  el.textContent=String(text||'').replace(/\n/g,' ');
  box.className='msgbox '+(kind||'warn');
  box.hidden=false;
  /* armed only on the NEXT trip through a code box, so the tab that produced the
     message cannot wipe it before it has been read */
  msgArmed=false;
  setTimeout(function(){msgArmed=true;},0);
  /* a stock alert (no seconds given) stays until the user tabs on; an ordinary
     confirmation clears itself so the box does not go stale */
  clearTimeout(msgTimer);
  if(secs>0)msgTimer=setTimeout(function(){clearMsg(true);},secs*1000);
}
function clearMsg(force){
  var box=$('#msgbox');if(!box)return;
  if(!force&&!msgArmed)return;
  clearTimeout(msgTimer);
  box.hidden=true;msgArmed=false;
  if($('#msgtxt'))$('#msgtxt').textContent='';
}
var toastTimer=null,toastFade=null;
function toast(msg,kind,secs){
  var el=$('#toast');
  if(!el){screenMsg(msg,kind);return;}
  clearTimeout(toastTimer);clearTimeout(toastFade);
  el.className='toast '+(kind||'warn');
  el.innerHTML='<span class="tico">'+(kind==='ok'?'\u2713':(kind==='err'?'!':'i'))+'</span>'+
    '<span class="ttxt">'+esc(String(msg)).replace(/\n/g,' ')+'</span>';
  el.hidden=false;
  /* restart the animation even if the last message is still on screen */
  el.classList.remove('out');
  toastTimer=setTimeout(function(){
    el.classList.add('out');
    toastFade=setTimeout(function(){el.hidden=true;el.classList.remove('out');},450);
  },(secs||5)*1000);
}
function hideToast(){
  var el=$('#toast');if(!el)return;
  clearTimeout(toastTimer);clearTimeout(toastFade);
  el.hidden=true;el.classList.remove('out');
}
function notice(msg,kind,buttons){
  /* no buttons means nothing to decide - keep it quiet and out of the way */
  if(!buttons||!buttons.length){
    if($('#msgbox')&&$('#pos')&&$('#pos').classList.contains('on')){setMsg(msg,kind,8);return;}
    toast(msg,kind);return;}
  return noticeBox(msg,kind,buttons);
}
function noticeBox(msg,kind,buttons){
  var box=$('#notice');if(!box){alert(msg);return;}
  clearTimeout(noticeTimer);
  $('#n_ico').textContent = kind==='ok'?'\u2713':(kind==='ask'?'?':'!');
  box.className='notice '+(kind||'warn');
  $('#n_txt').innerHTML=String(msg).replace(/\n/g,'<br>');
  var bb=$('#n_btns');bb.innerHTML='';
  if(buttons&&buttons.length){
    buttons.forEach(function(b,i){
      var el=document.createElement('button');
      el.className='btn '+(i===0?'pri':'sec');el.textContent=b.label;
      el.onclick=function(){hideNotice();if(b.fn)b.fn();};
      bb.appendChild(el);
    });
  }else{
    var el2=document.createElement('button');
    el2.className='btn sec';el2.textContent='OK';
    el2.onclick=hideNotice;bb.appendChild(el2);
    noticeTimer=setTimeout(hideNotice,6000);
  }
  box.hidden=false;
}
function hideNotice(){var b=$('#notice');if(b)b.hidden=true;clearTimeout(noticeTimer);hideToast();}
/* say() replaces window.alert: same one-line call, but it lands in the bordered
   box under the INVOICE title instead of a browser popup at the top of the screen.
   When the user is not on the till screen it falls back to the popup. */
function say(msg,kind){
  var pos=document.getElementById('pos');
  if(pos&&pos.classList.contains('on')&&$('#toast')){
    if($('#msgbox')){setMsg(String(msg).replace(/\n+/g,' '),kind||'warn',8);return;}
    toast(String(msg).replace(/\n+/g,' '),kind||'warn',6);
    return;
  }
  screenMsg(String(msg),kind);
}
/* on the other tabs the same message is shown in that screen's own message strip */
function screenMsg(msg,kind){
  var on=document.querySelector('.view.on'),box=on?on.querySelector('.smsg'):null;
  if(!box){
    if(on){
      box=document.createElement('div');box.className='smsg';
      on.insertBefore(box,on.firstChild);
    }else{window.alert(msg);return;}
  }
  box.className='smsg '+(kind||'warn');
  box.innerHTML='<span class="nico">'+(kind==='ok'?'\u2713':'!')+'</span><span>'+
    esc(String(msg)).replace(/\n/g,'<br>')+'</span>';
  box.hidden=false;
  clearTimeout(screenMsg._t);
  screenMsg._t=setTimeout(function(){box.hidden=true;},6000);
  if(box.scrollIntoView)box.scrollIntoView();
}
function askNotice(msg,onYes,yesLabel){
  notice(msg,'ask',[{label:yesLabel||'Yes, continue',fn:onYes},{label:'Cancel'}]);
}

/* ---------------- render: document ---------------- */
function renderHead(){
  $('#brand').textContent=C().name||'';
  $('#co_name').textContent=C().name||'';
  $('#co_addr').textContent=C().addr||'';
  $('#co_extra').textContent=[C().extra||'',C().email||''].filter(Boolean).join('  ·  ');
  $('#thanks').textContent=C().thanks||'';
  $('#t_taxlbl').textContent=(C().taxlbl||'VAT')+(taxOn()?' '+num(C().taxpc)+'%':'');
  $('#taxrow').style.display=taxOn()?'':'none';
  $('#doctitle').textContent = docWord(cur);
  document.body.classList.toggle('creditmode',!!(cur&&isCredit(cur)));
  /* 4. the space the Till selector used to take now carries the shop's name */
  if($('#co_top'))$('#co_top').textContent=UP(C().name||'');
  if($('#co_top2'))$('#co_top2').textContent=
    [C().addr,C().extra,C().email,C().vatno?'VAT '+C().vatno:''].filter(Boolean).join('   \u00b7   ');
  if($('#tillbadge')){
    var ws=UP(cur&&cur.mode||'')==='WORKSHOP';
    $('#tillbadge').textContent=ws?'WORKSHOP':'COUNTER';
    $('#tillbadge').className='tillbadge'+(ws?' ws':'');
  }
}
function renderMeta(){
  var w=isCredit(cur)?'Credit note':(isQuote(cur)?'Quotation':'Invoice');
  $('#i_doc').value=docKind(cur);
  $('#i_doc').disabled=(cur.no!=null);
  /* a credit note keeps its own TRTYPE out of the way */
  if($('#i_pay'))$('#i_pay').value=isCredit(cur)?'CASH':UP(cur.pay||'CASH');
  $('#i_nolbl').textContent=w+' #:';
  $('#i_datelbl').textContent=w+' Date:';
  $('#i_job').value=cur.job||'';
  $('#i_no').textContent = cur.no ? fmtNo(cur) : previewNo(curSeries())+'  (unsaved)';
  $('#i_date').value=cur.date;
  $('#i_pay').value=cur.pay;
  $('#i_status').textContent=cur.status;
  fillCusts();
  var c2=custById(cur.cust);
  if($('#i_cusfind')&&document.activeElement!==$('#i_cusfind'))
    $('#i_cusfind').value=c2?c2.name:'';
  $('#cusinfo').textContent=c2?[c2.addr,c2.town,c2.phone,c2.veh].filter(Boolean).join('  ·  '):'';
}
/* ---------------- 1. searchable customer ----------------
   The list stays a real <select> so every existing reference to #i_cust still works;
   the search box narrows what it holds. Wildcards work the same as the code box. */
function custMatches(q){
  var m=buildMatcher(UP(q||'').trim()),out=[],i,c;
  for(i=0;i<db.customers.length;i++){
    c=db.customers[i];
    if(!m||m(UP([c.name,c.phone,c.veh,c.town,c.addr].join(' '))))out.push(c);
  }
  return out;
}
function fillCusts(q){
  var sel=$('#i_cust');if(!sel)return;
  var list=custMatches(q),html='',i,has=false;
  for(i=0;i<list.length;i++){
    html+='<option value="'+list[i].id+'">'+esc(list[i].name)+'</option>';
    if(list[i].id===cur.cust)has=true;
  }
  /* the customer on the document always stays selectable, match or not */
  if(cur.cust&&!has){var c=custById(cur.cust);
    if(c)html='<option value="'+c.id+'">'+esc(c.name)+'</option>'+html;}
  sel.innerHTML=html;
  sel.value=cur.cust||'';
  return list;
}
function cusHits(q){
  var box=$('#cushits');if(!box)return;
  q=String(q||'').trim();
  if(!q){box.hidden=true;box.innerHTML='';return;}
  var list=custMatches(q),h='',i;
  for(i=0;i<list.length&&i<10;i++){
    var c=list[i];
    h+='<div data-cpick="'+c.id+'"><b>'+esc(c.name)+'</b>'+
      (c.phone||c.veh?'<span class="muted"> \u00b7 '+esc([c.phone,c.veh].filter(Boolean).join(' \u00b7 '))+'</span>':'')+
      '</div>';
  }
  box.innerHTML=h||'<div class="muted" style="padding:5px">No customer matches. Press + to add one.</div>';
  box.hidden=false;
  $$('#cushits [data-cpick]').forEach(function(el){
    el.onclick=function(){pickCust(el.getAttribute('data-cpick'));};
  });
}
function pickCust(id){
  if(!editGuard())return;
  cur.cust=id;
  var c=custById(id);
  if($('#i_cusfind'))$('#i_cusfind').value=c?c.name:'';
  if($('#cushits')){$('#cushits').hidden=true;$('#cushits').innerHTML='';}
  fillCusts();renderMeta();focusDraft();
}
if($('#i_cusfind')){
  $('#i_cusfind').addEventListener('input',function(){
    var q=$('#i_cusfind').value;
    fillCusts(q);cusHits(q);
  });
  $('#i_cusfind').addEventListener('keydown',function(ev){
    if(ev.key==='Enter'){
      ev.preventDefault();
      var list=custMatches($('#i_cusfind').value);
      if(list.length)pickCust(list[0].id);
      return;
    }
    if(ev.key==='ArrowDown'){
      var el=$('#i_cust');if(el&&el.focus)el.focus();
    }
  });
  $('#i_cusfind').addEventListener('blur',function(){
    setTimeout(function(){
      if($('#cushits'))$('#cushits').hidden=true;
      var c=custById(cur.cust);
      if($('#i_cusfind'))$('#i_cusfind').value=c?c.name:'';
    },200);
  });
}
/* ---------------- 2. job card number ----------------
   Nothing is pre-filled and the placeholder reads "none", so an empty box can never be
   mistaken for an assigned number. + takes the next free one; duplicates are refused. */
function jobUsedBy(no,exceptIdx){
  var u=UP(no||''),i;
  if(!u)return null;
  for(i=0;i<db.invoices.length;i++){
    if(i===exceptIdx)continue;
    if(UP(db.invoices[i].job||'')===u)return db.invoices[i];
  }
  return null;
}
if($('#i_jobnew')) $('#i_jobnew').onclick=function(){
  if(!editGuard())return;
  var n=num(C().jnext)||1,tries=0,no;
  do{ no='JC'+padNo(n,5); n++; tries++; }
  while((jobUsedBy(no,idx)||jobByNo(no))&&tries<9999);
  cur.job=no;$('#i_job').value=no;
  notice('Job card '+no+' put on this '+docWord(cur).toLowerCase()+
    '. It is only reserved once you check out.','ok');
};
function renderLines(){
  var b=$('#linebody'),html='',i,inclTax=(C().incl==='Y');
  for(i=0;i<cur.lines.length;i++){
    var l=cur.lines[i],lc=lineCalc(l);
    html+='<tr>'+
      '<td><input class="cin" value="'+esc(l.code)+'" data-code="'+i+'" autocomplete="off" spellcheck="false"></td>'+
      '<td><input class="din" value="'+esc(l.desc)+'" data-desc="'+i+'" autocomplete="off"></td>'+
      '<td class="n"><div class="qbox">'+
        '<button class="qb" data-qm="'+i+'" tabindex="-1" title="Less">&minus;</button>'+
        '<input class="qin" value="'+plain0(l.qty)+'" data-q="'+i+'" inputmode="decimal">'+
        '<button class="qb" data-qp="'+i+'" tabindex="-1" title="More">+</button>'+
      '</div></td>'+
      '<td class="n"><input class="pin" value="'+plain(l.price)+'" data-p="'+i+'" inputmode="decimal"></td>'+
      '<td class="c"><button class="vbtn'+(lineVatOn(l)?' on':'')+'" data-v="'+i+'" title="Click to switch VAT on this line">'+
        (taxOn()?(UP(l.vat||'Y')==='N'?'N':'Y'):'—')+'</button></td>'+
      '<td class="n"><span class="cellnum" data-vat="'+i+'">'+plain(lc.vat)+'</span></td>'+
      '<td class="n"><span class="cellnum b" data-tot="'+i+'">'+plain(inclTax?lc.gross:lc.total)+'</span></td>'+
      '<td class="c_x"><button class="mini x" data-x="'+i+'" tabindex="-1" title="Remove line">&#10006;</button></td>'+
    '</tr>';
  }
  /* the draft row - always exactly one, always last */
  var dl={qty:draft.qty,price:draft.price,vat:draft.vat||'Y'},dc=lineCalc(dl);
  html+='<tr class="entry">'+
    '<td><input class="cin" value="'+esc(draft.code)+'" data-code="d" placeholder="code or description" autocomplete="off" spellcheck="false"></td>'+
    '<td><input class="din" value="'+esc(draft.desc||'')+'" data-desc="d" placeholder="'+(draft.item?'':'description')+'" autocomplete="off"></td>'+
    '<td class="n"><div class="qbox">'+
      '<button class="qb" data-qm="d" tabindex="-1">&minus;</button>'+
      '<input class="qin" value="'+(draft.qty===''?'':plain0(draft.qty))+'" data-q="d" inputmode="decimal">'+
      '<button class="qb" data-qp="d" tabindex="-1">+</button>'+
    '</div></td>'+
    '<td class="n"><input class="pin" value="'+(draft.price===''?'':plain(draft.price))+'" data-p="d" inputmode="decimal"></td>'+
    '<td class="c"><button class="vbtn'+(taxOn()&&UP(draft.vat||'Y')!=='N'?' on':'')+'" data-v="d">'+
      (taxOn()?(UP(draft.vat||'Y')==='N'?'N':'Y'):'—')+'</button></td>'+
    '<td class="n"><span class="cellnum" data-vat="d">'+plain(dc.vat)+'</span></td>'+
    '<td class="n"><span class="cellnum b" data-tot="d">'+plain(inclTax?dc.gross:dc.total)+'</span></td>'+
    '<td class="c_x">'+(draft.item||draft.desc?'<button class="mini pri" data-commit="1" tabindex="-1" title="Add line (Enter)">&#10133;</button>':'')+'</td>'+
  '</tr>';
  b.innerHTML=html;
  wireLines();
}
/* ---- line + draft wiring ---- */
function qStep(l){var q=num(l&&l.qty);return (q&&q%1!==0)?0.5:1;}
function wireLines(){
  /* CODE cell */
  $$('#linebody [data-code]').forEach(function(el){
    el.addEventListener('input',function(){
      var p=el.selectionStart,q2=el.selectionEnd,uv=UP(el.value);
      if(el.value!==uv){el.value=uv;try{el.setSelectionRange(p,q2);}catch(e){}}
      var key=el.getAttribute('data-code');
      if(key==='d'){ draft.code=el.value; if(!el.value){draft.item=null;draft.desc='';} renderRail(); }
      acOpen(el);
    });
    el.addEventListener('focus',function(){
      clearMsg();                       /* 1. moved on to the next line - alert done */
      if(String(el.value||'').trim())acOpen(el);});
    el.addEventListener('blur',function(){
      setTimeout(function(){
        acCloseIf(el);
        var key=el.getAttribute('data-code');
        if(key==='d')return;
        var l=cur.lines[+key];
        if(l && el.value!==l.code) el.value=l.code;
      },140);
    });
    el.addEventListener('keydown',function(ev){ acKey(ev,el); });
  });
  /* DESCRIPTION cell - editable (8) */
  $$('#linebody [data-desc]').forEach(function(el){
    el.addEventListener('input',function(){
      var p=el.selectionStart,q2=el.selectionEnd,uv=UP(el.value);
      if(el.value!==uv){el.value=uv;try{el.setSelectionRange(p,q2);}catch(e){}}
      var k=el.getAttribute('data-desc');
      if(k==='d'){draft.desc=el.value;renderRail();} else cur.lines[+k].desc=el.value;
    });
    el.addEventListener('keydown',function(ev){
      if(ev.key==='Enter'){ev.preventDefault();
        var k=el.getAttribute('data-desc');
        focusCell('#linebody [data-q="'+k+'"]');}
    });
  });
  /* QTY cell + and - (7) */
  $$('#linebody [data-q]').forEach(function(el){
    var k=el.getAttribute('data-q');
    el.addEventListener('input',function(){
      var v=String(el.value).replace(/[^0-9.]/g,'');
      if(k==='d'){draft.qty=v===''?'':num(v);draftTot();renderRail();}
    });
    el.addEventListener('change',function(){
      if(k==='d')return;
      var i=+k,l=cur.lines[i],q=num(String(el.value).replace(/[^0-9.]/g,''));
      if(q<=0){cur.lines.splice(i,1);draw();focusDraft();return;}
      l.qty=capQty(l.item,q,l.desc,num(l.qty));draw();
    });
    el.addEventListener('keydown',function(ev){
      if(ev.key==='ArrowUp'){ev.preventDefault();bumpQty(k,1);return;}
      if(ev.key==='ArrowDown'){ev.preventDefault();bumpQty(k,-1);return;}
      if(ev.key!=='Enter')return; ev.preventDefault();
      if(k==='d')commitDraft(); else focusCell('#linebody [data-p="'+k+'"]');
    });
  });
  $$('#linebody [data-qp]').forEach(function(el){
    el.onclick=function(){bumpQty(el.getAttribute('data-qp'),1);};});
  $$('#linebody [data-qm]').forEach(function(el){
    el.onclick=function(){bumpQty(el.getAttribute('data-qm'),-1);};});
  /* PRICE cell */
  $$('#linebody [data-p]').forEach(function(el){
    var k=el.getAttribute('data-p');
    /* 7. clicking or tabbing into the price selects it, so typing overwrites the old
       figure instead of joining onto it */
    el.addEventListener('focus',function(){try{el.select();}catch(e){}});
    el.addEventListener('mouseup',function(ev){if(ev.preventDefault)ev.preventDefault();});
    /* 7. and it always leaves as 2dp: 450 shows as 450.00 */
    el.addEventListener('blur',function(){
      var raw=String(el.value).replace(/[^0-9.]/g,'');
      if(raw==='' ){if(k!=='d')el.value=plain(cur.lines[+k].price);return;}
      var p=r2(raw);
      if(k==='d'){draft.price=p;draft.auto=false;}
      else cur.lines[+k].price=p;
      el.value=plain(p);
      rowNums(k);renderRail();          /* 4. VAT AMT appears straight away */
    });
    el.addEventListener('input',function(){
      if(k==='d'){var pv=String(el.value).replace(/[^0-9.]/g,'');
        draft.price=pv===''?'':num(pv);draft.auto=false;rowNums('d');renderRail();}
    });
    el.addEventListener('change',function(){
      if(k==='d')return;
      cur.lines[+k].price=r2(String(el.value).replace(/[^0-9.]/g,''));draw();
    });
    el.addEventListener('keydown',function(ev){
      /* Tab out of the price is the natural "line finished" signal - bank the line
         and drop the cursor into a fresh code box so the keyboard alone can fly. */
      if(ev.key==='Tab'&&!ev.shiftKey&&!taxOn()){
        ev.preventDefault();
        if(k==='d')commitDraft(); else focusDraft();
        return;
      }
      if(ev.key!=='Enter')return; ev.preventDefault();
      if(k==='d')commitDraft(); else focusDraft();
    });
  });
  /* VAT toggle (2) */
  $$('#linebody [data-v]').forEach(function(el){
    el.addEventListener('keydown',function(ev){
      if(ev.key==='Tab'&&!ev.shiftKey){
        ev.preventDefault();
        var k=el.getAttribute('data-v');
        if(k==='d')commitDraft(); else focusDraft();
      }
    });
    el.onclick=function(){
      if(!taxOn()){notice('VAT is switched off in Settings, so lines cannot be taxed.');return;}
      var k=el.getAttribute('data-v');
      if(k==='d'){draft.vat=UP(draft.vat||'Y')==='N'?'Y':'N';renderLines();renderTotals();
        focusCell('#linebody [data-v="d"]');}
      else{var l=cur.lines[+k];l.vat=UP(l.vat||'Y')==='N'?'Y':'N';draw();}
    };
  });
  $$('#linebody [data-x]').forEach(function(el){
    el.onclick=function(){cur.lines.splice(+el.getAttribute('data-x'),1);draw();focusDraft();};
  });
  var cb=document.querySelector('#linebody [data-commit]');
  if(cb) cb.onclick=commitDraft;
}
function bumpQty(k,dir){
  if(k==='d'){
    var st=qStep(draft),nq=r2(num(draft.qty)+dir*st);
    draft.qty=nq>0?nq:0;renderLines();renderTotals();
    focusCell('#linebody [data-q="d"]');return;
  }
  var l=cur.lines[+k];if(!l)return;
  var q=r2(num(l.qty)+dir*qStep(l));
  if(q<=0){
    ask('Remove '+l.desc+' from this '+docWord(cur).toLowerCase()+'?',function(){
      cur.lines.splice(+k,1);draw();focusDraft();
    },{yes:'Remove',danger:true});
    return;
  }
  l.qty=capQty(l.item,q,l.desc,num(l.qty));draw();
  focusCell('#linebody [data-q="'+k+'"]');
}
/* 4. repaint one row's VAT AMT and TOTAL in place. Used on tabbing out of PRICE, so
   the figures are right before the cursor has even landed on the next line, and
   without redrawing the table (which would throw the cursor away). */
function rowNums(k){
  var l=(k==='d')?{qty:draft.qty,price:draft.price,vat:draft.vat||'Y'}:cur.lines[+k];
  if(!l)return;
  var c=lineCalc(l),inclTax=(C().incl==='Y');
  var v=document.querySelector('#linebody [data-vat="'+k+'"]');
  if(v)v.textContent=plain(c.vat);
  var t=document.querySelector('#linebody [data-tot="'+k+'"]');
  if(t)t.textContent=plain(inclTax?c.gross:c.total);
  renderTotals();
}
function draftTot(){
  var dl={qty:draft.qty,price:draft.price,vat:draft.vat||'Y'},dc=lineCalc(dl);
  var t=document.querySelector('#linebody [data-tot="d"]');
  if(t) t.textContent=plain(C().incl==='Y'?dc.gross:dc.total);
  renderTotals();
}
function focusDraft(){
  var el=document.querySelector('#linebody [data-code="d"]');
  if(el){el.focus();}
}
function focusCell(sel){ var el=document.querySelector(sel); if(el){el.focus(); if(el.select)el.select();} }

/* qty guard: teller1 capped at stock, admin may confirm going negative */
function capQty(itemId,q,label,fallback){
  if(isService(itemId)||isQuote(cur))return q;   /* labour is unlimited; quotes reserve nothing */
  if(!itemId)return q;
  if(cur&&isCredit(cur))return q;   /* returning goods - stock is coming back in */
  var oh=onHandFor(itemId);
  if(q<=oh)return q;
  if(!isAdmin()){
    setMsg('STOCK ALERT !  Stock = '+plain0(oh)+'  \u2014  ask a manager to sell beyond stock  \u00b7  '+label,'err');
    return Math.max(0,oh);
  }
  /* 1. short and factual: what the stock was, and what it becomes */
  setMsg('STOCK ALERT !  Stock = '+plain0(oh)+'   New Stock = '+plain0(r2(oh-q))+'  \u00b7  '+label,'warn');
  return q;
}

/* ---- commit the draft row into a real line ---- */
/* A line the user has clearly finished typing counts as work in progress, so the
   CHECKOUT button lights up before they press + or Enter. */
function draftReady(){
  if(!draft)return false;
  /* the line counts as real once we know WHAT is being sold: an item picked from
     the list, a code typed by hand that exists in stock, or a free-text
     description with a price on it (labour, sundries) */
  var hasWhat=!!draft.item
    ||(String(draft.code||'').trim()!==''&&!!itemByCode(draft.code))
    ||(String(draft.desc||'').trim()!==''&&num(draft.price)>0);
  return hasWhat&&num(draft.qty)>0;
}
function hasWork(){return cur.lines.length>0||draftReady();}
function commitDraft(){
  notFresh();
  if(!editGuard())return;
  if(!draft.item){
    var raw=String(draft.code||'').trim();
    var dsc=String(draft.desc||'').trim();
    if(!raw&&!dsc){focusDraft();return;}
    /* a code typed in full (or scanned) is a real item - adopt it rather than
       offering to create a new one */
    var known=raw?itemByCode(raw):null;
    if(known){
      draft.item=known.id;draft.code=known.code;
      if(!dsc)draft.desc=known.desc;
      if(draft.price===''||draft.auto){draft.price=num(known.sell);draft.auto=true;}
    }
  }
  if(!draft.item){
    var raw2=String(draft.code||'').trim();
    var dsc2=String(draft.desc||'').trim();
    /* description typed but no stock code - allow a one-off line (labour, sundries) */
    if(dsc2&&num(draft.price)>0){
      cur.lines.push({item:null,code:raw2||'*',desc:UP(dsc2),qty:num(draft.qty)||1,
        price:r2(draft.price),cost:0,vat:UP(draft.vat||'Y')});
      resetDraft();draw();focusDraft();return;
    }
    if(!raw2){notice('Enter a price for that one-off line, or pick a stock code.');return;}
    openItemModal(raw2);return;
  }
  var it=itemById(draft.item);
  if(!it){resetDraft();draw();focusDraft();return;}
  var q=num(draft.qty)||1;
  q=capQty(it.id,q,it.desc,0);
  if(q<=0){return;}
  var price=draft.price===''?num(it.sell):r2(draft.price);
  var merged=false;
  for(var i=0;i<cur.lines.length;i++){
    if(cur.lines[i].item===it.id && r2(cur.lines[i].price)===r2(price)){
      cur.lines[i].qty=r2(num(cur.lines[i].qty)+q);merged=true;break;}
  }
  if(!merged) cur.lines.push({item:it.id,code:it.code,desc:it.desc,qty:q,price:price,
    cost:num(it.cost),vat:UP(draft.vat||'Y')});
  resetDraft();
  draw();focusDraft();
}

function renderTotals(){
  var t=calc(cur);
  $('#t_sub').textContent=plain(t.sub);
  $('#t_tax').textContent=plain(t.tax);
  $('#t_tot').textContent=plain(t.total);
  if(!cur.paidTouched && cur.no==null) cur.paid=t.total;   /* default to total due */
  if(document.activeElement!==$('#t_paid')) $('#t_paid').value=plain(cur.paid);
  var d=r2(num(cur.paid)-t.total);
  if(isQuote(cur)){
    $('#t_paidlbl').textContent='DEPOSIT';
    $('#t_ballbl').textContent='QUOTED TOTAL';
    $('#t_bal').textContent=plain(t.total);
    $('#t_bal').className='n';
  }else if(isCredit(cur)){
    $('#t_paidlbl').textContent='REFUNDED';
    $('#t_ballbl').textContent='AMT. CREDITED';
    $('#t_bal').textContent=plain(num(cur.paid));
    $('#t_bal').className='n';
  }else{
    $('#t_paidlbl').textContent='PAID';
    $('#t_ballbl').textContent=(d<0?'Balance due':'Change');
    $('#t_bal').textContent=plain(Math.abs(d));
    $('#t_bal').className='n'+(d<0?' low':'');
  }
}
function renderRail(){
  var saved=cur.no!=null,cr=isCredit(cur),qt=isQuote(cur);
  var ro=readOnly();
  document.body.classList.toggle('readonly',ro);
  lockBanner();
  $('#i_save').innerHTML=cr?'&#10004;&nbsp; SAVE CREDIT NOTE'
                          :(qt?'&#10004;&nbsp; SAVE QUOTATION':'&#10004;&nbsp; CHECKOUT');
  $('#i_del').disabled=!saved;
  $('#i_print').disabled=!hasWork();
  /* nothing to check out until a line exists - true for invoices, quotes and credits */
  var work=hasWork();
  $('#i_save').disabled=!work||ro;
  $('#i_save').title=ro?('Belongs to '+lockName(cur)):(work?'':'Add at least one line first');
  if($('#i_saveprint')){
    $('#i_saveprint').disabled=!work||ro;
    $('#i_saveprint').title=$('#i_save').title;
  }
  $('#i_del').disabled=!saved||ro;
  if($('#i_conv'))$('#i_conv').disabled=ro;
  $('#i_print').innerHTML='&#128424;&nbsp; Print '+(cr?'Credit Note':(qt?'Quotation (A4)':'Invoice'));
  /* the slip option is meaningless for a quotation */
  $('#i_a4').disabled=qt;
  var a4l=$('#i_a4').parentNode;
  if(a4l)a4l.title=qt?'Quotations always print on A4':'';
  $('#i_conv').hidden=!(qt&&saved);
  document.body.classList.toggle('quotemode',qt);
  $('#railnote').textContent = saved
    ? docWord(cur)+' '+fmtNo(cur)+' — saved.'+(qt?' Press Convert to Invoice to bill it.':' Edits re-save and adjust stock.')
    : docWord(cur)+' '+previewNo(curSeries())+(qt?' — nothing leaves stock until it becomes an invoice.':' — stock moves when you save.')+
      (cur.creditOf?'  Against invoice '+(C().ipre||'')+padNo(cur.creditOf,C().ipad)+'.':'');
}
function draw(){
  renderHead();renderMeta();renderLines();renderTotals();renderRail();renderBrowse();renderStock();
  applyColWidths();wireColResize();applyPanels();wirePanels();
}

/* ---- header field listeners ---- */
$('#i_date').addEventListener('change',function(){cur.date=$('#i_date').value;});
$('#i_cust').addEventListener('change',function(){cur.cust=$('#i_cust').value;renderMeta();});
/* ---------------- 4. one dropdown for every kind of document ----------------
   Invoice, quotation, workshop job card and credit return all live here now, so the
   TRTYPE box is only ever about how the customer paid. */
function docKind(v){
  if(isCredit(v))return 'CREDIT RETURN';
  if(isQuote(v))return 'QUOTATION';
  if(UP((v||{}).mode||'')==='WORKSHOP')return 'JOB CARD';
  return 'INVOICE';
}
function setDocKind(want){
  want=UP(want||'INVOICE');
  /* Crediting goods back against an invoice that is already filed is the normal way a
     return happens: pick CREDIT RETURN while it is on screen and the credit note is
     drafted from it, so it knows which invoice it reverses. */
  if(cur.no!=null&&want==='CREDIT RETURN'&&!isCredit(cur)&&!isQuote(cur)){
    startCreditFrom(cur);
    return;
  }
  if(cur.no!=null){
    $('#i_doc').value=docKind(cur);
    toast('This document is already saved. Press Clear to start a new one.','err');
    return;
  }
  if(want==='CREDIT RETURN'){
    if(cur.lines.length){
      var keep=cur;
      $('#i_doc').value=docKind(cur);
      askNotice('Turn this unsaved invoice into a credit return?\n\n'+
        'The lines stay as they are and stock goes back in when you save.',
        function(){keep.pay='CREDIT RETURN';keep.doc='INVOICE';keep.paidTouched=false;draw();
          toast('Credit return started.','ok');},'Yes, make it a credit');
      return;
    }
    cur.pay='CREDIT RETURN';cur.doc='INVOICE';cur.paidTouched=false;
    draw();focusDraft();
    toast('Credit return. Load the original invoice to credit it back, or key the goods in by hand.','ok',7);
    return;
  }
  /* stepping away from a credit clears the credit flag */
  if(isCredit(cur))cur.pay='CASH';
  if(want==='JOB CARD'){
    cur.doc='INVOICE';cur.mode='workshop';
  }else{
    cur.doc=(want==='QUOTATION')?'QUOTATION':'INVOICE';
    cur.mode='counter';
  }
  if($('#mode'))$('#mode').value=cur.mode;
  cur.paidTouched=false;
  applyMode();draw();focusDraft();
}
$('#i_doc').addEventListener('change',function(){setDocKind($('#i_doc').value);});
$('#i_job').addEventListener('input',function(){
  var el=$('#i_job'),p=el.selectionStart,v=UP(el.value).replace(/[^A-Z0-9]/g,'').slice(0,8);
  if(el.value!==v){el.value=v;try{el.setSelectionRange(p,p);}catch(e){}}
  cur.job=v;
});
$('#i_job').addEventListener('blur',function(){
  normaliseJob();
  var clash=jobUsedBy(cur.job,idx);
  if(clash)notice('Job card '+UP(cur.job)+' is already on '+docWord(clash).toLowerCase()+' '+
    fmtNo(clash)+'. Use a different number, or leave the box empty.','err');
});
/* Any job number ends up in the house format: JC + 5 digits. Type 14, JC14 or
   14A and you get JC00014, JC00014, JC14A - the prefix is never optional. */
function normaliseJob(){
  var v=UP($('#i_job').value||'').replace(/[^A-Z0-9]/g,'');
  var body=v.replace(/^JC+/,'');
  if(!body){cur.job='';$('#i_job').value='';return;}
  v=(/^[0-9]+$/.test(body))?('JC'+padNo(body,5)):('JC'+body);
  cur.job=v.slice(0,8);$('#i_job').value=cur.job;
}
$('#i_conv').onclick=function(){
  if(!(isQuote(cur)&&cur.no!=null))return;
  askNotice('Turn quotation '+fmtNo(cur)+' into an invoice? Stock will move and the quotation stays on file.',
    function(){convertQuote();},'Yes, invoice it');
};
function convertQuote(){
  var q=db.invoices[idx];if(!q)return;
  var v=JSON.parse(JSON.stringify(q));
  v.id=uid();v.doc='INVOICE';v.no=null;v.posted=null;v.quoteOf=q.no;
  v.status='New';v.paid=0;v.paidTouched=false;v.date=today();
  q.convertedTo=null;                     /* filled in once the invoice has its number */
  idx=-1;cur=v;resetDraft();draw();
  notice('Quotation '+fmtNo(q)+' copied onto '+previewNo('i')+'. Check the prices, then press CHECKOUT.','ok');
  focusDraft();
}
$('#i_pay').addEventListener('change',function(){
  /* 4. CREDIT RETURN moved to the Document dropdown, so this is purely how they paid */
  if(isCredit(cur)&&cur.no!=null){
    $('#i_pay').value=cur.pay;
    toast('This is a saved credit note. Press Clear to start a new document.','err');
    return;
  }
  cur.pay=UP($('#i_pay').value);cur.paidTouched=false;draw();
});
/* Build an editable credit note from a saved invoice. Quantities can be trimmed
   for a part return; anything set to zero simply drops off. */
function startCreditFrom(inv){
  var src=JSON.parse(JSON.stringify(inv));
  var already=creditedQtys(inv.no);
  var lines=[],i,warned=false;
  for(i=0;i<src.lines.length;i++){
    var l=src.lines[i],key=(l.item||l.code)+'',done=num(already[key]);
    var left=r2(num(l.qty)-done);
    if(left<=0){warned=true;continue;}
    if(left<num(l.qty))warned=true;
    lines.push({item:l.item,code:l.code,desc:l.desc,qty:left,price:num(l.price),
                cost:num(l.cost),vat:UP(l.vat||'Y')});
  }
  if(!lines.length){
    notice('Every line on '+fmtNo(inv)+' has already been credited in full.');
    $('#i_pay').value=inv.pay;return;
  }
  idx=-1;
  cur={id:uid(),no:null,date:today(),cust:src.cust,pay:'CREDIT RETURN',mode:src.mode||'counter',
       lines:lines,paid:0,paidTouched:false,status:'New',owner:role,posted:null,
       creditOf:src.no,creditOfId:src.id};
  resetDraft();draw();
  notice('Credit note raised against invoice '+fmtNo(src)+'.\n'+
    'Change any quantity to credit only part of it, or remove lines you are not taking back.'+
    (warned?'\nSome quantities were reduced because they have already been credited.':''),'ok');
}
function creditedQtys(invNo){
  var out={},i,j;
  for(i=0;i<db.invoices.length;i++){
    var v=db.invoices[i];
    if(!isCredit(v)||num(v.creditOf)!==num(invNo))continue;
    for(j=0;j<v.lines.length;j++){var l=v.lines[j],k=(l.item||l.code)+'';
      out[k]=num(out[k])+num(l.qty);}
  }
  return out;
}

/* ================= wildcard autocomplete ================= */
/* Matches anywhere in code or description. Space-separated words must all
   appear (any order). * and ? work as wildcards. */
function buildMatcher(q){
  q=String(q||'').trim().toUpperCase();
  if(!q)return null;
  if(q.indexOf('*')>=0||q.indexOf('?')>=0){
    var rx=q.replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/\?/g,'.');
    var re;try{re=new RegExp(rx);}catch(e){return null;}
    return function(h){return re.test(h);};
  }
  var words=q.split(/\s+/);
  return function(h){
    for(var i=0;i<words.length;i++) if(h.indexOf(words[i])<0) return false;
    return true;
  };
}
function searchItems(q){
  var m=buildMatcher(q),out=[],i;
  for(i=0;i<db.items.length;i++){
    var it=db.items[i],hay=(String(it.code)+' '+String(it.desc)).toUpperCase();
    if(!m||m(hay))out.push(it);
  }
  out.sort(function(x,y){
    var u=String(q||'').trim().toUpperCase();
    var xs=String(x.code).toUpperCase().indexOf(u)===0?0:1;
    var ys=String(y.code).toUpperCase().indexOf(u)===0?0:1;
    if(xs!==ys)return xs-ys;
    return String(x.code).localeCompare(String(y.code));
  });
  return out;
}
var acFor=null,acList=[],acSel=-1;
var acForce=false;
function acOpen(input){
  /* an empty box shows nothing - the list only appears once you start typing.
     ArrowDown deliberately overrides this to browse the whole catalogue. */
  if(!acForce&&!String(input.value||'').trim()){acClose();return;}
  acFor=input;
  var q=input.value;
  acList=searchItems(q).slice(0,40);
  acSel=acList.length?0:-1;
  var box=$('#acbox');
  if(!acList.length){
    box.innerHTML='<div class="acnone">No match for &ldquo;'+esc(q)+'&rdquo;'+
      (isAdmin()?' &mdash; press Enter to add it as a new item':'')+'</div>';
  }else{
    var html='',i;
    for(i=0;i<acList.length;i++){
      var it=acList[i],oh=onHandFor(it.id);
      html+='<div class="acrow'+(i===acSel?' sel':'')+'" data-a="'+i+'">'+
        '<span class="ac_c">'+esc(it.code)+'</span>'+
        '<span class="ac_d">'+esc(it.desc)+'</span>'+
        '<span class="ac_p">'+plain(it.sell)+'</span>'+
        '<span class="ac_s'+(oh<=num(it.min)?' low':'')+'">'+plain(oh)+'</span>'+
      '</div>';
    }
    box.innerHTML=html;
    $$('#acbox [data-a]').forEach(function(el){
      el.onmousedown=function(ev){ev.preventDefault();acPick(+el.getAttribute('data-a'));};
    });
  }
  var r=input.getBoundingClientRect?input.getBoundingClientRect():{left:0,bottom:0,width:200};
  box.style.left=Math.round((r.left||0)+(window.pageXOffset||0))+'px';
  box.style.top=Math.round((r.bottom||0)+(window.pageYOffset||0)+2)+'px';
  box.style.minWidth=Math.max(360,Math.round(r.width||0))+'px';
  box.hidden=false;
}
function acClose(){var b=$('#acbox');if(b){b.hidden=true;}acFor=null;acList=[];acSel=-1;}
function acCloseIf(input){ if(acFor===input) acClose(); }
function acMove(d){
  if(!acList.length)return;
  acSel=(acSel+d+acList.length)%acList.length;
  $$('#acbox [data-a]').forEach(function(el){
    el.classList.toggle('sel',+el.getAttribute('data-a')===acSel);
  });
  var sel=document.querySelector('#acbox .acrow.sel');
  if(sel&&sel.scrollIntoView)sel.scrollIntoView({block:'nearest'});
}
function acPick(i){
  /* refreshed at the end so CHECKOUT lights up the moment an item is chosen */
  if(!acFor)return;
  var it=acList[i];if(!it)return;
  var key=acFor.getAttribute('data-code');
  acClose();
  if(key==='d'){
    draft.item=it.id;draft.code=it.code;draft.desc=it.desc;
    if(draft.auto!==false||draft.price==='')draft.price=num(it.sell);
    draft.auto=true;
    if(!num(draft.qty))draft.qty=1;
    renderLines();renderTotals();
    focusCell('#linebody [data-q="d"]');
  }else{
    var l=cur.lines[+key];if(!l)return;
    var changed=(l.item!==it.id);
    l.item=it.id;l.code=it.code;l.desc=it.desc;
    if(changed||!num(l.price))l.price=num(it.sell);
    l.cost=num(it.cost);
    l.qty=capQty(it.id,num(l.qty)||1,it.desc,1);
    draw();
    focusCell('#linebody [data-q="'+key+'"]');
  }
}
function acKey(ev,input){
  var k=ev.key;
  if(k==='ArrowDown'){ev.preventDefault();
    if($('#acbox').hidden){acForce=true;acOpen(input);acForce=false;}else acMove(1);return;}
  if(k==='ArrowUp'){ev.preventDefault();acMove(-1);return;}
  if(k==='Escape'){acClose();return;}
  if(k==='Enter'){
    ev.preventDefault();
    if(!$('#acbox').hidden&&acSel>=0&&acList.length){acPick(acSel);return;}
    var key=input.getAttribute('data-code');
    if(key==='d'){draft.code=input.value;commitDraft();}
    return;
  }
}
document.addEventListener('scroll',function(){if(!$('#acbox').hidden&&acFor)acOpen(acFor);},true);

/* ---------------- quick-add item modal ---------------- */
var modalTarget=null,editItemId=null;
/* 2. real dropdowns on the item, with the sub-category list narrowed by the
   category above it, and "+ ADD NEW..." for anything not on the list yet */
function fillCatLists(keepCat,keepSub){
  var c=$('#m_cat')?UP($('#m_cat').value):'';
  if(keepCat!==undefined)c=UP(keepCat||'');
  if(c==='__new')c='';
  fillPick('#m_cat',cats(),'(no category)',c);
  if($('#m_cat'))$('#m_cat').value=(cats().indexOf(c)>=0)?c:'';
  var sv=(keepSub!==undefined)?UP(keepSub||''):($('#m_sub')?UP($('#m_sub').value):'');
  fillPick('#m_sub',subs($('#m_cat')?$('#m_cat').value:''),'(no sub-category)',sv);
}
if($('#m_cat')) $('#m_cat').onchange=function(){
  if($('#m_cat').value!=='__new'){fillCatLists();return;}
  $('#m_cat').value='';
  askText({title:'ADD A CATEGORY',label:'New category',hint:'e.g. LUBRICANTS'},function(v){
    if(cats().indexOf(v)<0){var e=addKat(v,'GENERAL');if(e)return e;}
    fillCatLists(v,'');
    return null;});
};
if($('#m_sub')) $('#m_sub').onchange=function(){
  if($('#m_sub').value!=='__new')return;
  $('#m_sub').value='';
  var c=$('#m_cat')?UP($('#m_cat').value).trim():'';
  if(!c){screenMsg('Pick the category first, then add the sub-category under it.','warn');return;}
  askText({title:'ADD A SUB-CATEGORY',label:'New sub-category under '+c,hint:'e.g. ENGINE OIL'},function(v){
    var e=addKat(c,v);if(e)return e;
    fillCatLists(c,v);
    return null;});
};
function openItemEdit(id){
  var it=itemById(id);if(!it||!isAdmin())return;
  editItemId=id;modalTarget=false;
  $('#m_title').textContent='Edit item — '+it.code;
  $('#m_code').value=it.code;$('#m_desc').value=it.desc;
  fillCatLists(it.cat||'',it.sub||'');
  $('#m_cost').value=plainng(it.cost);$('#m_sell').value=plainng(it.sell);
  $('#m_qty').value=plainng(it.qty);$('#m_min').value=plainng(it.min);
  $('#m_type').value=UP(it.type||'STOCK');
  if($('#m_markup'))$('#m_markup').value=UP(it.markup||'N')==='Y'?'Y':'N';
  $('#m_msg').textContent='';$('#modal').hidden=false;$('#m_desc').focus();
  typeToggle();
}
function openItemModal(code){
  if(!can('inv')){notice('That code is not in inventory. Ask a manager to add the item.','err');return;}
  modalTarget=true;editItemId=null;
  $('#m_title').textContent='New inventory item';
  $('#m_code').value=String(code||'').toUpperCase();
  $('#m_desc').value='';fillCatLists('','');
  $('#m_cost').value='0.00';$('#m_sell').value='0.00';
  if($('#m_markup'))$('#m_markup').value='N';
  $('#m_qty').value='0.00';$('#m_min').value='2.00';$('#m_msg').textContent='';
  /* a code starting LAB is almost always labour, so pre-pick SERVICE */
  $('#m_type').value=/^LAB/.test(UP(code||''))?'SERVICE':'STOCK';
  $('#modal').hidden=false;$('#m_code').focus();typeToggle();
}
/* a stray Escape, or a click just outside the box while moving between fields,
   used to throw away everything typed into a brand-new item with no warning -
   that is what "getting bombed out to the table" while filling it in was. */
function itemModalDirty(){
  if(editItemId)return false;   /* editing an existing item: nothing to lose by re-opening it */
  return !!($('#m_code').value.trim()||$('#m_desc').value.trim()||
            num($('#m_cost').value)||num($('#m_sell').value));
}
function closeItemModal(){$('#modal').hidden=true;modalTarget=null;editItemId=null;}
$('#m_cancel').onclick=function(){
  if(itemModalDirty()){
    ask('Discard this item? What you have typed in has not been saved.',closeItemModal,
      {yes:'Discard',danger:true});
    return;
  }
  closeItemModal();
};
function typeToggle(){
  var svc=UP($('#m_type').value)==='SERVICE';
  $('#m_qty').disabled=svc;$('#m_min').disabled=svc;
  if(svc){$('#m_qty').value='0.00';$('#m_min').value='0.00';}
  $('#m_msg').textContent=svc?'Labour and service lines are never counted, so they can be sold any number of times.':'';
}
/* click into any number field and it's ready to overwrite - no need to drag-select
   first, which is what was overshooting field edges and closing dialogs above. */
document.addEventListener('focus',function(ev){
  var t=ev.target;
  if(t&&t.tagName==='INPUT'&&t.type==='number')t.select();
},true);
$('#m_type').addEventListener('change',typeToggle);
/* Sell price defaults to (and tracks) Cost price; if Markup is set to Y it
   tracks Cost plus the Default markup % from Settings > Tax & Pricing instead.
   Typing a different Sell afterwards is still allowed - this only re-applies
   when Cost or the Markup toggle actually change. */
function applyMarkup(){
  if(!$('#m_markup'))return;
  var cost=num($('#m_cost').value);
  if(UP($('#m_markup').value)==='Y') $('#m_sell').value=plainng(cost*(1+num(db.cfg.markup)/100));
  else $('#m_sell').value=plainng(cost);
}
if($('#m_cost')) $('#m_cost').addEventListener('input',applyMarkup);
if($('#m_markup')) $('#m_markup').addEventListener('change',applyMarkup);
/* the money boxes settle to 2dp as soon as you leave them */
['#m_cost','#m_sell','#m_qty','#m_min'].forEach(function(sel){
  var el=$(sel);if(!el)return;
  el.addEventListener('blur',function(){if(el.value!=='')el.value=plainng(el.value);});
});
$('#m_ok').onclick=function(){
  var code=$('#m_code').value.trim().toUpperCase(),desc=$('#m_desc').value.trim();
  if(!code){$('#m_msg').textContent='Code is required.';return;}
  if(!desc){$('#m_msg').textContent='Description is required.';return;}
  var clash=itemByCode(code);
  if(clash&&clash.id!==editItemId){$('#m_msg').textContent='That code already exists.';return;}
  var vals={code:UP(code),desc:UP(desc),
    cat:$('#m_cat').value.trim().toUpperCase(),sub:$('#m_sub').value.trim().toUpperCase(),
    cost:r2($('#m_cost').value),sell:r2($('#m_sell').value),
    markup:$('#m_markup')&&UP($('#m_markup').value)==='Y'?'Y':'N',
    type:UP($('#m_type').value)==='SERVICE'?'SERVICE':'STOCK',
    qty:num($('#m_qty').value),min:num($('#m_min').value)};
  /* a blank sub-category on a brand-new item just becomes an uncategorised
     item nobody can find later, so it's caught here rather than on the
     inventory list afterwards */
  if(!editItemId&&!vals.sub){$('#m_msg').textContent='Sub-category is required.';return;}
  if(vals.type==='SERVICE'){vals.qty=0;vals.min=0;}
  var it;
  if(editItemId){
    it=itemById(editItemId);if(!it)return;
    for(var k in vals) it[k]=vals[k];
    /* keep open invoice lines showing this item in step */
    for(var i=0;i<cur.lines.length;i++) if(cur.lines[i].item===it.id){
      cur.lines[i].code=it.code;cur.lines[i].desc=it.desc;cur.lines[i].cost=num(it.cost);}
  }else{
    it={id:uid()};for(var k2 in vals)it[k2]=vals[k2];
    db.items.push(it);
  }
  if(vals.cat){
    var known=false,z;
    for(z=0;z<db.cats.length;z++)
      if(UP(db.cats[z].cat)===vals.cat&&UP(db.cats[z].sub)===vals.sub){known=true;break;}
    if(!known) db.cats.push({id:uid(),cat:vals.cat,sub:vals.sub});
  }
  save();
  $('#modal').hidden=true;
  if(modalTarget){
    draft.item=it.id;draft.code=it.code;draft.desc=it.desc;
    draft.price=num(it.sell);draft.auto=true;if(!num(draft.qty))draft.qty=1;
    draw();focusCell('#linebody [data-q="d"]');
  }else{ draw(); }
  modalTarget=null;editItemId=null;
  renderInv();
};
$('#inv_add').onclick=function(){openItemModal('');modalTarget=false;};

/* ---------------- quick-add customer ---------------- */
var editCustId=null;
/* which screen opened the "new customer" popup, so saving it puts the
   customer back where it was asked for instead of always assuming the POS
   till: 'pos' assigns to the current invoice, 'job' assigns to the job card
   modal that's open behind it. */
var custModalCtx='pos';
function openCustModal(id,ctx){
  editCustId=id||null;
  custModalCtx=ctx||'pos';
  var c=id?custById(id):null;
  $('#n_title').textContent=c?'Edit customer':'New customer';
  $('#n_name').value=c?c.name:'';
  $('#n_phone').value=c?(c.phone||''):'';
  $('#n_email').value=c?(c.email||''):'';
  $('#n_veh').value=c?(c.veh||''):'';
  $('#n_addr').value=c?(c.addr||''):'';
  $('#n_town').value=c?(c.town||''):'';
  $('#n_msg').textContent='';
  $('#modal2').hidden=false;$('#n_name').focus();
}
$('#i_newcust').onclick=function(){openCustModal(null,'pos');};
$('#cus_add').onclick=function(){openCustModal(null,'pos');};
if($('#j_newcust')) $('#j_newcust').onclick=function(){openCustModal(null,'job');};
$('#n_cancel').onclick=function(){$('#modal2').hidden=true;editCustId=null;};
$('#n_ok').onclick=function(){
  var n=$('#n_name').value.trim();
  if(!n){$('#n_msg').textContent='Name is required.';return;}
  var em=$('#n_email').value.trim();
  if(em&&em.indexOf('@')<0){$('#n_msg').textContent='That email address does not look right.';return;}
  /* a customer with this exact name (any case) already on file? Block the
     duplicate rather than quietly adding another "Cash Sale" etc. to the list */
  var dupe=null,z;
  for(z=0;z<db.customers.length;z++)
    if(db.customers[z].id!==editCustId && UP(db.customers[z].name)===UP(n)) dupe=db.customers[z];
  if(dupe){
    $('#n_msg').textContent='A customer called "'+dupe.name+'" already exists - use that one instead of adding a duplicate.';
    return;
  }
  if(editCustId){
    var c=custById(editCustId);if(!c)return;
    c.name=UP(n).slice(0,50);c.phone=$('#n_phone').value.trim().slice(0,50);c.email=em.slice(0,50);
    c.veh=UP($('#n_veh').value).trim().slice(0,50);
    c.addr=UP($('#n_addr').value).trim().slice(0,50);c.town=UP($('#n_town').value).trim().slice(0,50);
  }else{
    var nc={id:uid(),name:UP(n).slice(0,50),phone:$('#n_phone').value.trim().slice(0,50),email:em.slice(0,50),
            veh:UP($('#n_veh').value).trim().slice(0,50),
            addr:UP($('#n_addr').value).trim().slice(0,50),town:UP($('#n_town').value).trim().slice(0,50)};
    db.customers.push(nc);
    if(custModalCtx==='job'){ if($('#j_cust'))fillJobCusts(nc.id); }
    else if(cur) cur.cust=nc.id;
  }
  save();$('#modal2').hidden=true;editCustId=null;
  draw();renderCus();
};
function deleteCust(id){
  var c=custById(id);if(!c)return;
  if(db.customers.length<=1){notice('You need at least one customer on file.','err');return;}
  var used=0,i;
  for(i=0;i<db.invoices.length;i++) if(db.invoices[i].cust===id) used++;
  if(used){
    say(c.name+' is on '+used+' saved invoice(s) and cannot be deleted.\n\n'+
          'Edit the name instead if it was entered wrongly.');
    return;
  }
  ask('Delete customer '+c.name+'?',function(){
    db.customers=db.customers.filter(function(x){return x.id!==id;});
    if(cur&&cur.cust===id) cur.cust=(db.customers[0]||{}).id;
    save();draw();renderCus();
    if(window.CLOUD&&CLOUD.on&&CLOUD.on())
      CLOUD.pushDeleted('customers',[c]).catch(function(){});
  },{yes:'Delete',danger:true});
}

/* ---------------- invoice actions ---------------- */
function loadInvoice(i){
  if(i<0||i>=db.invoices.length)return;
  var want=db.invoices[i];
  /* 11. someone already has it open - the second person is blocked */
  var held=heldByOther(want);
  if(cur&&cur.no!=null&&(!want||lockKey(cur)!==lockKey(want)))releaseDoc(cur);
  idx=i;cur=JSON.parse(JSON.stringify(db.invoices[i]));
  busyBy=held?UP(held.name||'someone else'):'';
  if(held){
    showBrowse(false);
    draw();
    notice(docWord(cur)+' '+fmtNo(cur)+' is open on '+busyBy+
      '\u2019s screen right now, so it is read only for you. It unlocks as soon as they '+
      'leave it.','err');
    return;
  }
  claimDoc(cur);
  $('#mode').value=cur.mode||'counter';applyMode();resetDraft();
  var want=isQuote(cur)?'quote':'invoice';
  if(browseKind!==want)setBrowseKind(want);
  draw();
  var el=$('#b_tab')?$('#b_tab').querySelector('.bdoc.on'):null;
  if(el&&el.scrollIntoView)el.scrollIntoView();
}
$('#i_clear').onclick=function(){
  if(cur.no!=null){
    /* viewing a saved invoice - just step off it onto a fresh one */
    leaveDoc();idx=-1;cur=blank();cur.mode=$('#mode').value;resetDraft();draw();focusDraft();return;
  }
  function wipe(){leaveDoc();cur=blank();cur.mode=$('#mode').value;resetDraft();draw();focusDraft();}
  if(!cur.lines.length){wipe();return;}
  ask('Clear this '+docWord(cur).toLowerCase()+'? Nothing has been saved, so no stock moves.',
    wipe,{yes:'Clear',danger:true});
};
function doCheckout(thenPrint){
  if(!editGuard())return;
  /* bank a line the user typed but never committed (item 2) */
  if(draftReady())commitDraft();
  if(!cur.lines.length){notice('Add at least one line before you check out.','err');return;}
  var t=calc(cur);
  if(cur.no==null){
    var sk=curSeries();
    cur.no=seriesCfg(sk).next;bumpSeries(sk);
  }
  cur.owner=cur.owner||role;cur.savedBy=role;cur.savedByName=ME?ME.name:'';
  cur.sub=t.sub;cur.tax=t.tax;cur.total=t.total;
  cur.cogs=cur.lines.reduce(function(a,l){return a+num(l.qty)*num(l.cost);},0);
  cur.status = isQuote(cur) ? 'Quoted'
    : (isCredit(cur)
      ? (num(cur.paid)>=t.total ? 'Refunded' : (num(cur.paid)>0?'Part refunded':'Refund due'))
      : (num(cur.paid)>=t.total ? 'Paid' : (num(cur.paid)>0?'Part paid':'Unpaid')));
  if(isQuote(cur))cur.paid=0;
  postStock(cur);
  var copy=JSON.parse(JSON.stringify(cur));
  if(idx>=0) db.invoices[idx]=copy; else {db.invoices.push(copy);idx=db.invoices.length-1;}
  save();renderInv();renderRep();
  markJobInvoiced(copy);
  /* 5. Print and Checkout - print the document we just filed, not the blank one */
  if(thenPrint)printDoc(copy,$('#i_a4').checked);
  var justNo=fmtNo(cur),wasCredit=isCredit(cur),wasQuote=isQuote(cur);
  /* stamp the source quotation so it is never billed twice by accident */
  if(cur.quoteOf!=null) for(var qi=0;qi<db.invoices.length;qi++){
    var qv=db.invoices[qi];
    if(isQuote(qv)&&qv.no===cur.quoteOf){qv.convertedTo=cur.no;break;}
  }
  save();
  /* roll straight onto a fresh invoice, ready for the next customer */
  leaveDoc();idx=-1;cur=blank();cur.mode=$('#mode').value;
  /* credits always start from a saved invoice, so the next blank doc is an invoice */
  resetDraft();draw();
  $('#railnote').textContent='Saved '+justNo+'. '+
    (wasQuote?'No stock moved.':'Stock '+(wasCredit?'returned':'updated')+'.')+
    ' Now on '+previewNo('i')+'.';
  focusDraft();
}
$('#i_save').onclick=function(){doCheckout(false);};
if($('#i_saveprint')) $('#i_saveprint').onclick=function(){doCheckout(true);};
$('#i_del').onclick=function(){
  if(!isAdmin()||idx<0)return;
  var gone=idx;
  ask('Delete '+docWord(cur).toLowerCase()+' '+fmtNo(cur)+'?\nIts stock movement will be reversed.',
    function(){
      var inv=db.invoices[gone];if(!inv)return;
      unpostStock(inv);db.invoices.splice(gone,1);save();
      leaveDoc();idx=-1;cur=blank();cur.mode=$('#mode').value;resetDraft();draw();renderInv();renderRep();
      say('Deleted. Stock reversed.','ok');
    },{yes:'Delete',danger:true});
};
$('#i_prev').onclick=function(){ if(!db.invoices.length)return; loadInvoice(idx<=0?db.invoices.length-1:idx-1); };
$('#i_next').onclick=function(){ if(!db.invoices.length)return; loadInvoice(idx<0||idx>=db.invoices.length-1?0:idx+1); };
$('#i_find').addEventListener('input',function(){
  var q=$('#i_find').value.trim().toLowerCase();
  if(!q){$('#findres').innerHTML='';return;}
  var out='',n=0;
  for(var i=db.invoices.length-1;i>=0&&n<12;i--){
    var v=db.invoices[i],c=custById(v.cust),nm=c?c.name:'';
    if(String(v.no).indexOf(q)>=0||fmtNo(v).toLowerCase().indexOf(q)>=0||nm.toLowerCase().indexOf(q)>=0||
       String(v.job||'').toLowerCase().indexOf(q)>=0){
      out+='<div data-i="'+i+'">'+esc(fmtNo(v))+(isCredit(v)?' <b>CR</b>':'')+
        (isQuote(v)?' <b>QU</b>':'')+' · '+esc(nm)+
        (v.job?' · '+esc(UP(v.job)):'')+' · '+plain(v.total)+'</div>';n++;}
  }
  $('#findres').innerHTML=out||'<div class="muted" style="padding:5px">No match</div>';
  $$('#findres [data-i]').forEach(function(el){
    el.onclick=function(){loadInvoice(+el.getAttribute('data-i'));$('#i_find').value='';$('#findres').innerHTML='';};
  });
});
function slipHTML(v,widthMM){
  /* The TM-T88IV prints 80mm paper but its printable band is about 72mm, so the
     body is sized to the configured printable width, not the paper width, and the
     side margin is kept as a setting because every driver trims differently. */
  var t=calc(v),c=custById(v.cust),cr=isCredit(v),qt=isQuote(v),i,rows='';
  var paper=num(widthMM)||80;
  var pw=num(C().pwidth)||(paper>=80?72:48);
  if(pw>paper)pw=paper;
  var mg=num(C().pmargin);if(mg<0)mg=0;if(mg>10)mg=10;
  var fs=num(C().pfont)||9;
  var compact=UP(C().pcompact||'Y')!=='N';
  var anyEx=false;
  for(i=0;i<v.lines.length;i++){
    var l=v.lines[i],lc=lineCalc(l);
    if(!lineVatOn(l))anyEx=true;
    if(compact){
      /* two lines per item: description, then [code] qty x price ....... amount */
      rows+='<div class="ln"><div class="d">'+esc(l.desc)+'</div>'+
        '<div class="s"><span class="l">['+esc(l.code)+']&nbsp; '+plain0(l.qty)+' x '+plain(l.price)+
        (lineVatOn(l)?'':' *')+'</span><span class="a">'+plain(lc.total)+'</span></div></div>';
    }else{
      rows+='<div class="ln"><div class="d">'+esc(l.desc)+'</div>'+
        '<div class="s"><span class="l">['+esc(l.code)+']</span></div>'+
        '<div class="s"><span class="l">'+plain0(l.qty)+' x '+plain(l.price)+
        (lineVatOn(l)?'':' *')+'</span><span class="a">'+plain(lc.total)+'</span></div></div>';
    }
  }
  var d=r2(num(v.paid)-t.total);
  return '<html><head><meta charset="utf-8"><title>'+esc(docWord(v)+' '+fmtNo(v))+'</title><style>'+
    '@page{size:'+paper+'mm auto;margin:0}'+
    '*{box-sizing:border-box}'+
    'html,body{margin:0;padding:0}'+
    'body{width:'+pw+'mm;margin:0 auto;padding:0 '+mg+'mm;'+
      'font:'+fs+'pt/1.3 "Consolas","Courier New",monospace;color:#000;'+
      '-webkit-print-color-adjust:exact}'+
    'h1{font-size:'+(fs+3)+'pt;margin:0 0 1mm;text-align:center;letter-spacing:.3px;word-wrap:break-word}'+
    '.sub{text-align:center;font-size:'+(fs-1.5)+'pt;line-height:1.25;word-wrap:break-word}'+
    'hr{border:0;border-top:1px dashed #000;margin:1.2mm 0}'+
    '.kv{display:flex;justify-content:space-between;font-size:'+(fs-1)+'pt;gap:2mm}'+
    '.kv span:last-child{text-align:right;word-break:break-word}'+
    '.doc{text-align:center;font-weight:700;font-size:'+(fs+2)+'pt;margin:1mm 0;letter-spacing:.8px}'+
    '.ln{margin-bottom:1.2mm}'+
    '.ln .d{font-weight:700;font-size:'+(fs-0.5)+'pt;line-height:1.2;word-wrap:break-word}'+
    '.ln .s{display:flex;justify-content:space-between;font-size:'+(fs-1.5)+'pt;gap:2mm}'+
    '.ln .s .a{font-weight:700;white-space:nowrap}'+
    '.ln .s .l{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '.tot{display:flex;justify-content:space-between;font-size:'+(fs-0.5)+'pt;gap:2mm}'+
    '.tot span:last-child{white-space:nowrap}'+
    '.tot.g{font-weight:700;font-size:'+(fs+1.5)+'pt;border-top:1px solid #000;'+
      'border-bottom:3px double #000;padding:1mm 0;margin:1mm 0}'+
    '.ft{text-align:center;font-size:'+(fs-1.5)+'pt;margin-top:2mm;line-height:1.35;word-wrap:break-word}'+
    '.cut{text-align:center;font-size:'+(fs-2)+'pt;margin-top:3mm}'+
    '</style></head><body>'+
    '<h1>'+esc(C().name)+'</h1>'+
    '<div class="sub">'+esc(C().addr)+
      (C().extra?'<br>'+esc(C().extra):'')+
      (C().email?'<br>'+esc(C().email):'')+
      (C().vatno?'<br>VAT NO: '+esc(C().vatno):'')+
      (C().coregno?'<br>CO REG: '+esc(C().coregno):'')+'</div>'+
    '<div class="doc">'+esc(docWord(v))+'</div>'+
    '<div class="kv"><span>NO:</span><span class="b">'+esc(fmtNo(v))+'</span></div>'+
    '<div class="kv"><span>DATE:</span><span>'+esc(v.date)+'</span></div>'+
    (qt?'':'<div class="kv"><span>TYPE:</span><span>'+esc(v.pay)+'</span></div>')+
    (v.job?'<div class="kv"><span>JOB CARD:</span><span>'+esc(UP(v.job))+'</span></div>':'')+
    '<div class="kv"><span>SERVED BY:</span><span>'+esc(UP(v.savedBy||''))+'</span></div>'+
    (c&&c.name?'<div class="kv"><span>CUSTOMER:</span><span>'+esc(UP(c.name))+'</span></div>':'')+
    (c&&c.veh?'<div class="kv"><span>VEHICLE:</span><span>'+esc(UP(c.veh))+'</span></div>':'')+
    '<hr>'+rows+'<hr>'+
    '<div class="tot"><span>SUBTOTAL</span><span>'+plain(t.sub)+'</span></div>'+
    (taxOn()?'<div class="tot"><span>'+esc(UP(C().taxlbl||'VAT'))+' '+num(C().taxpc)+'%</span><span>'+plain(t.tax)+'</span></div>':'')+
    '<div class="tot g"><span>'+(cr?'CREDIT TOTAL':(qt?'QUOTED TOTAL':'TOTAL'))+'</span><span>'+plain(t.total)+'</span></div>'+
    (qt?'':'<div class="tot"><span>'+(cr?'REFUNDED':'PAID')+'</span><span>'+plain(v.paid)+'</span></div>'+
      '<div class="tot"><span>'+(cr?(d<0?'STILL TO REFUND':'REFUND GIVEN'):(d<0?'BALANCE DUE':'CHANGE'))+
      '</span><span>'+plain(Math.abs(d))+'</span></div>')+
    (anyEx?'<div style="font-size:'+(fs-2)+'pt;margin-top:1mm">* NO '+esc(UP(C().taxlbl||'VAT'))+' ON THIS LINE</div>':'')+
    (qt?'<div class="ft">QUOTATION VALID 14 DAYS &mdash; NOT A TAX INVOICE</div>':'')+
    '<div class="ft">'+esc(UP(C().thanks||''))+
      (C().sf1?'<br>'+esc(UP(C().sf1)):'')+
      (C().sf2?'<br>'+esc(UP(C().sf2)):'')+'</div>'+
    '<div class="cut">. . . . . . . . . . . . . . . .</div>'+
    '<script>window.print();setTimeout(function(){window.close();},600);<\/script></body></html>';
}
function a4HTML(v){
  var t=calc(v),c=custById(v.cust),cr=isCredit(v),rows='',i,lc;
  var vatCols=taxOn();
  for(i=0;i<v.lines.length;i++){var l=v.lines[i];lc=lineCalc(l);
    rows+='<tr><td>'+esc(l.code)+'</td><td>'+esc(l.desc)+'</td><td class="n">'+plain0(l.qty)+
      '</td><td class="n">'+plain(l.price)+'</td>'+
      (vatCols?'<td class="c">'+(lineVatOn(l)?'Y':'N')+'</td><td class="n">'+plain(lc.vat)+'</td>':'')+
      '<td class="n">'+plain(lc.total)+'</td></tr>';}
  /* pad the body so the table keeps the tall look of the printed pad */
  /* 1. no blank filler rows - the document ends where the work ends */
  var d=r2(num(v.paid)-t.total);
  var span=vatCols?7:5;
  return '<html><head><meta charset="utf-8"><title>'+esc(docWord(v)+' '+fmtNo(v))+'</title><style>'+
   '@page{size:A4;margin:12mm}'+
   'body{font:12px "Segoe UI",Arial;color:#111;margin:0}'+
   'h1{margin:0;font:800 26px "Segoe UI",Arial;color:#1C6C93;text-align:center;letter-spacing:.5px}'+
   '.t{text-align:center;font:italic 800 20px Arial;color:#1C6C93;margin:8px 0 10px}'+
   '.hd{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}'+
   '.bx{border:1px solid #7FBFD8;padding:6px 8px;line-height:1.45;min-width:52%}'+
   '.mt td{padding:2px 0}.mt td.k{color:#14536E;font-weight:700;text-align:right;padding-right:12px}'+
   'table.ln{width:100%;border-collapse:collapse;margin-top:10px}'+
   'table.ln th{background:#CFE9F5;color:#14536E;font:italic 700 11px Arial;padding:5px 6px;border:1px solid #7FBFD8}'+
   'table.ln td{border:1px solid #BFDCE8;padding:4px 6px;height:17px}'+
   'table.ln tr.e td{color:#fff}'+
   '.n{text-align:right}.c{text-align:center}'+
   '.ft{display:flex;margin-top:-1px}'+
   '.th{flex:1;border:1px solid #BFDCE8;display:flex;align-items:center;justify-content:center;'+
     'font:italic 700 14px Arial;color:#111;padding:10px;text-align:center}'+
   'table.tot{border-collapse:collapse;width:290px}'+
   'table.tot td{border:1px solid #7FBFD8;padding:4px 8px}'+
   'table.tot td:first-child{background:#CFE9F5;font-weight:700;text-align:right;color:#14536E}'+
   'table.tot td.n{text-align:right}table.tot tr.g td{font-weight:800}'+
   '.sml{margin-top:10px;font-size:10px;color:#666;display:flex;justify-content:space-between}'+
   '</style></head><body>'+
   '<h1>'+esc(C().name)+'</h1>'+
   '<div class="t">'+esc(docWord(v))+'</div>'+
   '<div class="hd">'+
     '<div><div class="bx">'+esc(C().addr)+
       (C().extra?'<br>'+esc(C().extra):'')+
       (C().email?'<br>'+esc(C().email):'')+
       (C().vatno?'<br>VAT NO: '+esc(C().vatno):'')+
       (C().coregno?'<br>CO REG NO: '+esc(C().coregno):'')+'</div>'+
     '<div class="bx" style="margin-top:6px">CUSTOMER: '+esc(UP(c?c.name:''))+
       (c&&c.phone?'<br>'+esc(c.phone):'')+(c&&c.email?'<br>'+esc(c.email):'')+
       (c&&c.veh?'<br>'+esc(UP(c.veh)):'')+'</div></div>'+
     '<table class="mt"><tr><td class="k">'+esc(docWord(v))+' #:</td><td>'+esc(fmtNo(v))+'</td></tr>'+
     '<tr><td class="k">'+esc(docWord(v))+' DATE:</td><td>'+esc(v.date)+'</td></tr>'+
     (isQuote(v)?'':'<tr><td class="k">TRTYPE:</td><td>'+esc(v.pay)+'</td></tr>')+
     (v.job?'<tr><td class="k">JOB CARD #:</td><td>'+esc(UP(v.job))+'</td></tr>':'')+
     (cr&&v.creditOf?'<tr><td class="k">AGAINST INV:</td><td>'+esc(v.creditOf)+'</td></tr>':'')+
     '</table>'+
   '</div>'+
   '<table class="ln"><thead><tr><th>CODE</th><th>DESCRIPTION</th><th class="n">QTY</th><th class="n">PRICE</th>'+
     (vatCols?'<th class="c">VAT</th><th class="n">VAT AMT</th>':'')+
     '<th class="n">TOTAL</th></tr></thead><tbody>'+rows+'</tbody></table>'+
   '<div class="ft"><div class="th">'+esc(C().thanks||'')+'</div>'+
     '<table class="tot">'+
     '<tr><td>Subtotal</td><td class="n">'+plain(t.sub)+'</td></tr>'+
     (taxOn()?'<tr><td>'+esc(C().taxlbl||'VAT')+' '+num(C().taxpc)+'%</td><td class="n">'+plain(t.tax)+'</td></tr>':'')+
     '<tr class="g"><td>'+(cr?'Credit total':(isQuote(v)?'Quoted total':'Total'))+'</td><td class="n">'+plain(t.total)+'</td></tr>'+
     (isQuote(v)?'':'<tr><td>'+(cr?'Refunded':'PAID')+'</td><td class="n">'+plain(v.paid)+'</td></tr>'+
     '<tr><td>'+(cr?(d<0?'Still to refund':'Refund given'):(d<0?'Balance due':'Change'))+
       '</td><td class="n">'+plain(Math.abs(d))+'</td></tr>')+'</table></div>'+
   (isQuote(v)?'<div style="margin-top:8px;font-size:11px;color:#666">Quotation valid 14 days. Not a tax invoice.</div>':'')+
   '<div class="sml"><span>Served by '+esc(UP(v.savedBy||''))+'</span>'+
     '<span>'+(C().sf1?esc(UP(C().sf1))+' ':'')+esc(UP(C().sf2||''))+'</span></div>'+
   '<script>window.print()<\/script></body></html>';
}
/* ---------------- 1/3. printing ----------------
   Slips go through a hidden iframe: no second window, so no pop-up prompt and no
   blank tab left behind. The print dialogue still appears - a browser is never
   allowed to print silently - but it goes straight to whatever printer Windows
   has as default, so with the Epson set as default it is one Enter press.
   A4 keeps the separate window so the customer copy can be saved as a PDF. */
function printViaFrame(html,copies){
  var old=document.getElementById('prtfrm');
  if(old&&old.parentNode)old.parentNode.removeChild(old);
  var f=document.createElement('iframe');
  f.id='prtfrm';
  f.setAttribute('aria-hidden','true');
  f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(f);
  var n=Math.max(1,Math.min(5,num(copies)||1));
  var fired=false;
  function fire(){
    if(fired)return;fired=true;          /* onload and the safety timer must not both print */
    var w=f.contentWindow;
    for(var i=0;i<n;i++){
      try{w.focus();w.print();}catch(e){}
    }
  }
  try{
    var d=f.contentWindow.document;
    d.open();d.write(html);d.close();
    /* give the sheet a tick to lay out before asking for the dialogue */
    if(d.readyState==='complete')setTimeout(fire,60);
    else f.onload=function(){setTimeout(fire,60);};
    setTimeout(fire,400);                /* safety net if onload never fires */
    return true;
  }catch(e){ return false; }
}
var framePrinted=false;
function printDoc(v,forceA4){
  var a4=!!forceA4||isQuote(v), sz=String(C().psize||'80');
  var wantA4=(a4||sz==='a4');
  var html=wantA4?a4HTML(v):slipHTML(v,sz==='58'?58:80);
  lastPrinted=v.id;
  /* 5. everything prints through the hidden frame - an A4 sheet used to open a second
     window first, which is the preview screen the user wanted gone. One copy for a
     sheet, the configured number for slips. */
  var quiet=html.replace(/<script>[\s\S]*?<\/script>/g,'');
  framePrinted=printViaFrame(quiet,wantA4?1:C().copies);
  if(framePrinted)return;
  var w=window.open('','_blank',wantA4?'width=820,height=1000':'width=380,height=760');
  if(!w){say('Your browser blocked the print window. Allow pop-ups for this page, or tick "A4 sheet" and try again.','err');return;}
  w.document.write(html);w.document.close();
}
$('#i_print').onclick=function(){
  if(!hasWork())return;
  if(draftReady()&&!cur.lines.length)commitDraft();
  printDoc(cur,$('#i_a4').checked);
};

var lastPrinted=null;

/* ---------------- 2-5. document browser down the left ----------------
   POS lists saved invoices and credit notes; QUOTATIONS lists quotations.
   Every stock line is shown, so the list doubles as a "what did we sell" view,
   and clicking any row opens that document for amending or converting. */
var browseKind='invoice';           /* 'invoice' | 'quote' */
/* 9. the invoice bucket used to lump real invoices and credit notes together;
   default to invoices only, with a dropdown to widen that when it's wanted */
var browseDocType='inv';            /* 'inv' | 'cr' | 'all' - only matters when browseKind==='invoice' */
/* 8. sort the document list itself (not the line-item detail rows) by Doc no
   or Date; Doc no descending (newest first) is the default "Doc.No order" */
var browseSort={col:'no',dir:-1};
function browseDocs(){
  var q=UP($('#b_find').value||'').trim(),m=buildMatcher(q),openOnly=$('#b_open').checked;
  var out=[],i,j;
  for(i=db.invoices.length-1;i>=0;i--){
    var v=db.invoices[i];
    if(browseKind==='quote'?!isQuote(v):isQuote(v))continue;
    if(browseKind==='invoice'&&browseDocType!=='all'){
      var cr=isCredit(v);
      if(browseDocType==='inv'&&cr)continue;
      if(browseDocType==='cr'&&!cr)continue;
    }
    if(openOnly){
      if(browseKind==='quote'){ if(v.convertedTo!=null)continue; }
      else if(!(num(v.paid)<num(v.total)-0.005))continue;
    }
    if(m){
      var c=custById(v.cust),hay=fmtNo(v)+' '+(c?c.name:'')+' '+UP(v.job||'')+' '+v.date;
      for(j=0;j<v.lines.length;j++) hay+=' '+v.lines[j].code+' '+v.lines[j].desc;
      if(!m(UP(hay)))continue;
    }
    out.push({i:i,v:v});
  }
  var col=browseSort.col,dir=browseSort.dir;
  out.sort(function(x,y){
    var r=(col==='date')?String(x.v.date||'').localeCompare(String(y.v.date||'')):
      (num(x.v.no)-num(y.v.no));
    return r*dir;
  });
  return out;
}
function renderBrowse(){
  if(!$('#b_tab'))return;
  if($('#modal6')&&$('#modal6').hidden)return;   /* popup shut - nothing to draw */
  var list=browseDocs(),h='',n=0,shownLines=0;
  function arw(c){return browseSort.col===c?('<span class="sarw">'+(browseSort.dir>0?'\u25b2':'\u25bc')+'</span>'):'';}
  h='<colgroup><col class="bc_no"><col class="bc_dt"><col class="bc_cd"><col class="bc_ds">'+
    '<col class="bc_qt"><col class="bc_pr"><col class="bc_tt"></colgroup>'+
    '<thead><tr><th data-bsort="no" title="Click to sort">Doc no'+arw('no')+'</th>'+
    '<th data-bsort="date" title="Click to sort">Date'+arw('date')+'</th><th>Code</th><th>Description</th>'+
    '<th class="n">Qty</th><th class="n">Unit pr</th><th class="n">Ext. total</th></tr></thead><tbody>';
  for(var k=0;k<list.length&&n<120;k++){
    var v=list[k].v,idx2=list[k].i,c=custById(v.cust),cr=isCredit(v),sg=docSign(v);
    n++;
    var span=Math.max(1,v.lines.length);
    var open=(browseKind==='quote')?(v.convertedTo==null):(num(v.paid)<num(v.total)-0.005);
    h+='<tr class="bdoc'+(idx===idx2?' on':'')+(open?' open':'')+'" data-open="'+idx2+'">'+
       '<td colspan="4"><b>'+esc(fmtNo(v))+'</b>'+(cr?' <span class="tagcr">CR</span>':'')+
         ' &middot; '+esc(v.date)+' &middot; '+esc(c?c.name:'')+
         (v.job?' &middot; <span class="tagjob">'+esc(UP(v.job))+'</span>':'')+'</td>'+
       '<td class="n" colspan="3"><b>'+plain(num(v.total)*sg)+'</b> '+
         '<span class="bst">'+esc(v.status||'')+'</span></td></tr>';
    for(var L=0;L<v.lines.length;L++){
      var l=v.lines[L],lc=lineCalc(l);shownLines++;
      h+='<tr class="bline" data-open="'+idx2+'"><td></td><td></td>'+
         '<td>'+esc(l.code)+'</td><td class="bd">'+esc(l.desc)+'</td>'+
         '<td class="n qc">'+plain0(num(l.qty)*sg)+'</td>'+
         '<td class="n">'+plain(l.price)+'</td>'+
         '<td class="n">'+plain(lc.total*sg)+'</td></tr>';
    }
  }
  h+='</tbody>';
  $('#b_tab').innerHTML=list.length?h:'<tbody><tr><td class="muted" style="padding:10px">'+
    (browseKind==='quote'?'No quotations yet. Switch the Document box to QUOTATION and save one.'
                         :'No saved documents match.')+'</td></tr></tbody>';
  $('#b_count').textContent=list.length+' '+(browseKind==='quote'?'quotation':'document')+
    (list.length===1?'':'s')+(list.length>n?' (showing '+n+')':'');
  $$('#b_tab [data-open]').forEach(function(el){
    el.onclick=function(){loadInvoice(+el.getAttribute('data-open'));};
  });
  $$('#b_tab [data-bsort]').forEach(function(th){
    th.onclick=function(){
      var c=th.getAttribute('data-bsort');
      if(browseSort.col===c)browseSort.dir=-browseSort.dir; else {browseSort.col=c;browseSort.dir=(c==='no'?-1:1);}
      renderBrowse();
    };
  });
}
function setBrowseKind(k){
  browseKind=k;
  $('#b_title').textContent=(k==='quote')?'SAVED QUOTATIONS':'SAVED INVOICES';
  $('#b_open').parentNode.childNodes[1] &&
    ($('#b_open').parentNode.childNodes[1].data=(k==='quote')?' Not yet invoiced':' Unpaid / open only');
  if($('#b_doctype'))$('#b_doctype').style.display=(k==='quote')?'none':'';
  renderBrowse();
}
if($('#b_find')) $('#b_find').addEventListener('input',renderBrowse);
if($('#b_open')) $('#b_open').addEventListener('change',renderBrowse);
if($('#b_doctype')) $('#b_doctype').addEventListener('change',function(){
  browseDocType=$('#b_doctype').value;renderBrowse();
});
/* The till screen matters most, so the document list is OFF unless asked for.
   The choice is remembered between sessions. */
/* ---------------- 1. a popup you can move and resize ----------------
   Position and size are remembered per browser, so the user sets it once. Dragging is
   done on the header bar; the grip in the bottom-right corner resizes. */
function dlgCfg(id){
  db.cfg.dlg=db.cfg.dlg||{};
  db.cfg.dlg[id]=db.cfg.dlg[id]||{};
  return db.cfg.dlg[id];
}
function applyDlg(id,boxSel){
  var box=$(boxSel);if(!box)return;
  var d=dlgCfg(id);
  if(num(d.w)>0){box.style.width=num(d.w)+'px';box.style.maxWidth='none';}
  if(num(d.h)>0){box.style.height=num(d.h)+'px';box.style.maxHeight='none';}
  if(d.x!==undefined&&d.y!==undefined){
    box.style.position='absolute';box.style.margin='0';
    box.style.left=num(d.x)+'px';box.style.top=num(d.y)+'px';
  }
}
function resetDlg(id,boxSel){
  db.cfg.dlg=db.cfg.dlg||{};db.cfg.dlg[id]={};save();
  var box=$(boxSel);if(!box)return;
  box.style.width='';box.style.height='';box.style.maxWidth='';box.style.maxHeight='';
  box.style.position='';box.style.margin='';box.style.left='';box.style.top='';
}
function wireDlg(id,boxSel,handleSel,gripSel){
  var box=$(boxSel);if(!box)return;
  var h=$(handleSel),g=gripSel?$(gripSel):null;
  if(h&&!h._wired){
    h._wired=1;
    h.onmousedown=function(ev){
      var tg=String((ev.target&&(ev.target.tag||ev.target.tagName))||'').toLowerCase();
      if(tg==='button')return;                 /* the close button is not a drag */
      if(ev.preventDefault)ev.preventDefault();
      var r=box.getBoundingClientRect?box.getBoundingClientRect():{left:0,top:0};
      var x0=ev.clientX,y0=ev.clientY,l0=r.left,t0=r.top;
      box.style.position='absolute';box.style.margin='0';
      document.body.classList.add('dlgmoving');
      function mv(e2){
        var d=dlgCfg(id);
        d.x=Math.max(0,l0+(e2.clientX-x0));
        d.y=Math.max(0,t0+(e2.clientY-y0));
        box.style.left=d.x+'px';box.style.top=d.y+'px';
      }
      function up(){
        document.removeEventListener('mousemove',mv);
        document.removeEventListener('mouseup',up);
        document.body.classList.remove('dlgmoving');save();
      }
      document.addEventListener('mousemove',mv);
      document.addEventListener('mouseup',up);
    };
  }
  if(g&&!g._wired){
    g._wired=1;
    g.onmousedown=function(ev){
      if(ev.preventDefault)ev.preventDefault();
      if(ev.stopPropagation)ev.stopPropagation();
      var r=box.getBoundingClientRect?box.getBoundingClientRect():{width:900,height:520};
      var x0=ev.clientX,y0=ev.clientY,w0=r.width,h0=r.height;
      document.body.classList.add('dlgmoving');
      function mv(e2){
        var d=dlgCfg(id);
        d.w=Math.max(420,w0+(e2.clientX-x0));
        d.h=Math.max(260,h0+(e2.clientY-y0));
        box.style.width=d.w+'px';box.style.maxWidth='none';
        box.style.height=d.h+'px';box.style.maxHeight='none';
      }
      function up(){
        document.removeEventListener('mousemove',mv);
        document.removeEventListener('mouseup',up);
        document.body.classList.remove('dlgmoving');save();
      }
      document.addEventListener('mousemove',mv);
      document.addEventListener('mouseup',up);
    };
  }
}

/* 2. the saved-document list is a popup - it never takes room from the till */
function showBrowse(on){
  on=!!on;
  var box=$('#modal6');if(!box)return;
  box.hidden=!on;
  if(on){
    /* bound here for the same reason as the confirm dialog */
    if($('#b_x'))$('#b_x').onclick=function(){showBrowse(false);};
    if($('#b_hide'))$('#b_hide').onclick=function(){resetDlg('modal6','#b_box');};
    applyDlg('modal6','#b_box');
    wireDlg('modal6','#b_box','#b_drag','#b_grip');
    box.onclick=function(ev){if(ev.target===box)showBrowse(false);};
    renderBrowse();
    setTimeout(function(){try{$('#b_find').focus();}catch(e){}},0);
  }
}
function applyBrowsePref(){ if($('#modal6'))$('#modal6').hidden=true; }
if($('#b_open2'))$('#b_open2').onclick=function(){showBrowse(true);};

/* ---------------- 6. stock panel down the right-hand side of the till ----------------
   The Saved Documents popup already does document lookups, so this space is far more
   useful showing what is on the shelf. Clicking a line puts it on the invoice. */
function stkRows(q){
  var m=buildMatcher(UP(q||'').trim()),out=[],i,it;
  for(i=0;i<db.items.length;i++){
    it=db.items[i];
    if(!m||m(UP([it.code,it.desc,it.cat,it.sub].join(' '))))out.push(it);
  }
  out.sort(function(a,b){return String(a.code).localeCompare(String(b.code));});
  return out;
}
function renderStock(){
  var box=$('#stklist');if(!box)return;
  var q=$('#stk_find')?$('#stk_find').value:'';
  var list=stkRows(q),h='',i,shown=Math.min(list.length,60);
  for(i=0;i<shown;i++){
    var it=list[i],svc=isService(it.id),oh=onHandFor(it.id);
    h+='<button class="stk'+(svc?' svc':'')+(!svc&&oh<=0?' out':'')+'" data-stk="'+it.id+'" '+
      'title="Click to put this on the '+docWord(cur).toLowerCase()+'">'+
      '<span class="scode">'+esc(it.code)+'</span>'+
      '<span class="sprice">'+plain(it.sell)+'</span>'+
      '<span class="sdesc">'+esc(it.desc)+'</span>'+
      '<span class="soh">'+(svc?'service':plain0(oh))+'</span>'+
    '</button>';
  }
  box.innerHTML=h||'<div class="muted" style="padding:8px">No item matches.</div>';
  if($('#stkfoot'))$('#stkfoot').textContent=
    list.length?(shown<list.length?shown+' of '+list.length+' shown':list.length+' item(s)'):'';
  $$('#stklist [data-stk]').forEach(function(el){
    el.onclick=function(){addStockLine(el.getAttribute('data-stk'));};
  });
}
/* put an item straight onto the document, or bump its quantity if already there */
function addStockLine(id){
  if(!editGuard())return;
  var it=itemById(id);if(!it)return;
  var i;
  for(i=0;i<cur.lines.length;i++){
    if(cur.lines[i].item===id){
      cur.lines[i].qty=capQty(id,r2(num(cur.lines[i].qty)+1),it.desc,num(cur.lines[i].qty));
      draw();focusDraft();return;
    }
  }
  cur.lines.push({item:it.id,code:it.code,desc:it.desc,qty:1,
    price:r2(it.sell),cost:num(it.cost),vat:UP(it.vat||'Y')});
  draw();focusDraft();
}
if($('#stk_find')) $('#stk_find').addEventListener('input',renderStock);
if($('#stk_all')) $('#stk_all').onclick=function(){
  if($('#stk_find'))$('#stk_find').value='';
  renderStock();
};


/* ---------------- till mode ---------------- */
function applyMode(){
  var ws=$('#mode').value==='workshop';
  $('#wsnote').hidden=!ws;
  $('#modehint').textContent = ws
    ? 'Job card work — put labour on LAB codes and parts on stock codes.'
    : 'Over-the-counter parts and spares.';
  if(cur) cur.mode=$('#mode').value;
  renderHead();
}
$('#mode').addEventListener('change',function(){applyMode();draw();});

/* ---------------- other tabs (placeholder depth) ---------------- */
/* ---------------- 8/9/10. inventory that copes with thousands of items ----------------
   A shop with 6,000 parts was building one 2.6MB block of HTML - about 78,000 table
   cells - every time the screen was touched. Three things fix that: the filters are
   remembered so you land on a short list, only a page of rows is built at a time, and
   the row buttons are handled by one listener on the table instead of one per button. */
/* NB: invRows() further down is the CSV/Excel export builder - do not reuse that name */
var INVPAGE=200, invPage=0, invShown=[];
function invF(){
  db.cfg.invf=db.cfg.invf||{cat:'',sub:'',only:'',find:''};
  return db.cfg.invf;
}
/* 8. put the filters back the way the user left them */
function restoreInvFilters(){
  var f=invF();
  fillSel('#inv_cat',cats(),'All categories',f.cat||'');
  fillSel('#inv_sub',subs(f.cat||''),'All sub-categories',f.sub||'');
  if($('#inv_only'))$('#inv_only').value=f.only||'';
  if($('#inv_find'))$('#inv_find').value=f.find||'';
}
function saveInvFilters(){
  var f=invF();
  f.cat=$('#inv_cat')?$('#inv_cat').value:'';
  f.sub=$('#inv_sub')?$('#inv_sub').value:'';
  f.only=$('#inv_only')?$('#inv_only').value:'';
  f.find=$('#inv_find')?$('#inv_find').value:'';
  save();
}
function invMatches(){
  var q=($('#inv_find').value||''),m=buildMatcher(q),
      fc=$('#inv_cat').value,fs=$('#inv_sub').value,only=$('#inv_only').value;
  var rows=[],i;
  for(i=0;i<db.items.length;i++){
    var it=db.items[i];
    if(fc&&String(it.cat||'').trim()!==fc)continue;
    if(fs&&String(it.sub||'').trim()!==fs)continue;
    if(UP(it.type||'STOCK')==='SERVICE'&&(only==='low'||only==='zero'))continue;
    if(only==='low'&&!(num(it.qty)<=num(it.min)))continue;
    if(only==='zero'&&num(it.qty)>0)continue;
    /* the text match is the dearest test, so it goes last */
    if(m){
      var hay=(String(it.code)+' '+String(it.desc)+' '+String(it.cat||'')+' '+String(it.sub||'')).toUpperCase();
      if(!m(hay))continue;
    }
    rows.push(it);
  }
  rows.sort(function(x,y){
    var c=String(x.cat||'~').localeCompare(String(y.cat||'~'));if(c)return c;
    var sb=String(x.sub||'~').localeCompare(String(y.sub||'~'));if(sb)return sb;
    return String(x.code).localeCompare(String(y.code));
  });
  return rows;
}
function renderInv(keepPage){
  var A=isAdmin();
  /* 10. the sub-category list only ever offers subs that belong to the chosen category */
  fillSel('#inv_cat',cats(),'All categories');
  fillSel('#inv_sub',subs($('#inv_cat').value),'All sub-categories');
  if(!keepPage)invPage=0;
  invShown=invMatches();
  var rows=invShown,total=rows.length;
  /* 8. total stock value is worked out over the whole filtered set, not just this page */
  var tv=0,i;
  for(i=0;i<total;i++){
    var t0=rows[i];
    if(UP(t0.type||'STOCK')!=='SERVICE')tv+=num(t0.qty)*num(t0.cost);
  }
  var showAll=(db.cfg.invall===1);
  var per=showAll?total:INVPAGE;
  var pages=per>0?Math.max(1,Math.ceil(total/per)):1;
  if(invPage>pages-1)invPage=pages-1;
  if(invPage<0)invPage=0;
  var from=showAll?0:invPage*per, to=Math.min(total,from+ (per||total));
  var html='<table class="data"><thead><tr><th>Code</th><th>Description</th><th>Type</th>'+
    '<th>Category</th><th>Sub-category</th>'+
    (A?'<th class="n">Cost</th>':'')+'<th class="n">Sell</th>'+(A?'<th class="n">Margin</th>':'')+
    '<th class="n">On hand</th><th class="n">Reorder at</th>'+(A?'<th class="n">Stock value</th>':'')+
    '<th class="act">Actions</th></tr></thead><tbody>';
  for(i=from;i<to;i++){
    var t=rows[i],svc=UP(t.type||'STOCK')==='SERVICE',val=svc?0:num(t.qty)*num(t.cost);
    html+='<tr><td>'+esc(t.code)+'</td><td>'+esc(t.desc)+'</td>'+
      '<td>'+(svc?'<span class="tagsvc">LABOUR</span>':'STOCK')+'</td>'+
      '<td>'+esc(t.cat||'\u2014')+'</td><td>'+esc(t.sub||'\u2014')+'</td>'+
      (A?'<td class="n">'+plain(t.cost)+'</td>':'')+
      '<td class="n">'+plain(t.sell)+'</td>'+
      (A?'<td class="n">'+(num(t.sell)?Math.round((num(t.sell)-num(t.cost))/num(t.sell)*100)+'%':'\u2014')+'</td>':'')+
      '<td class="n'+((!svc&&num(t.qty)<=num(t.min))?' low':'')+'">'+(svc?'\u2014':plain(t.qty))+'</td>'+
      '<td class="n">'+(svc?'\u2014':plain(t.min))+'</td>'+
      (A?'<td class="n">'+(svc?'\u2014':plain(val))+'</td>':'')+
      '<td class="act">'+(A
        ? '<button class="act2" data-iedit="'+t.id+'">Edit</button>'+
          '<button class="act2" data-irec="'+t.id+'">Receive</button>'+
          '<button class="act2 dl" data-idel="'+t.id+'">Delete</button>'
        : '<span class="muted">view only</span>')+'</td></tr>';
  }
  html+='</tbody></table>';
  /* 8. the pager */
  var bar='';
  if(total>INVPAGE){
    bar='<div class="pager">'+
      '<button class="btn sec sm" id="inv_first"'+(invPage===0||showAll?' disabled':'')+'>&#8676; First</button>'+
      '<button class="btn sec sm" id="inv_pprev"'+(invPage===0||showAll?' disabled':'')+'>&#11013; Prev</button>'+
      '<span class="pgnow">'+(total?(from+1):0)+'&ndash;'+to+' of '+total+'</span>'+
      '<button class="btn sec sm" id="inv_pnext"'+(showAll||to>=total?' disabled':'')+'>Next &#10145;</button>'+
      '<button class="btn sec sm" id="inv_last"'+(showAll||to>=total?' disabled':'')+'>Last &#8677;</button>'+
      '<label class="chk"><input type="checkbox" id="inv_showall"'+(showAll?' checked':'')+'> '+
        'Show all '+total+' (slower)</label>'+
    '</div>';
  }
  $('#invlist').innerHTML=total?(bar+html+(total>INVPAGE?bar:'')):'<p class="muted">No items match.</p>';
  wireGrid('#invlist table.data','inv');
  $('#inv_count').textContent=total+' of '+db.items.length+' items'+
    (A?'  \u00b7  stock value '+money(tv):'');
  if($('#inv_first'))$('#inv_first').onclick=function(){invPage=0;renderInv(true);};
  if($('#inv_pprev'))$('#inv_pprev').onclick=function(){invPage--;renderInv(true);};
  if($('#inv_pnext'))$('#inv_pnext').onclick=function(){invPage++;renderInv(true);};
  if($('#inv_last'))$('#inv_last').onclick=function(){invPage=pages-1;renderInv(true);};
  if($('#inv_showall'))$('#inv_showall').onclick=function(){
    db.cfg.invall=$('#inv_showall').checked?1:0;save();invPage=0;renderInv(true);
  };
  wireInvActions();
}
/* 9. one listener for the whole table: the Edit / Receive / Delete buttons work no matter
   how many rows there are, and they can never be left unwired by a re-render */
function wireInvActions(){
  var box=$('#invlist');
  if(!box||box._act)return;
  box._act=1;
  box.addEventListener('click',function(ev){
    var el=ev.target;
    while(el&&el!==box){
      if(el.getAttribute){
        var a=el.getAttribute('data-iedit');if(a){openItemEdit(a);return;}
        var b=el.getAttribute('data-irec');if(b){receiveStock(b);return;}
        var c=el.getAttribute('data-idel');if(c){deleteItem(c);return;}
      }
      el=el.parentNode;
    }
  });
}
var recvId=null;
function suppliers(){
  var s={},i;for(i=0;i<db.receipts.length;i++){var v=String(db.receipts[i].supp||'').trim();if(v)s[v]=1;}
  return Object.keys(s).sort();
}
function gVal(){
  var v=num($('#g_qty').value)*num($('#g_cost').value);
  $('#g_val').value=plain(v);
}
function receiveStock(id){
  var it=itemById(id);if(!it||!isAdmin())return;
  recvId=id;
  var sl='',s=suppliers(),i;
  for(i=0;i<s.length;i++)sl+='<option value="'+esc(s[i])+'"></option>';
  $('#supplist').innerHTML=sl;
  $('#g_title').textContent='Receive stock — '+it.code;
  $('#g_item').value=it.code+'  ·  '+it.desc+'   (on hand '+plain(it.qty)+')';
  $('#g_vno').value='';$('#g_vdate').value=today();$('#g_supp').value='';
  $('#g_qty').value=1;$('#g_cost').value=num(it.cost);$('#g_upd').value='Y';
  $('#g_note').value='';$('#g_msg').textContent='';
  gVal();
  $('#modal3').hidden=false;$('#g_vno').focus();
}
$('#g_qty').addEventListener('input',gVal);
$('#g_cost').addEventListener('input',gVal);
$('#g_cancel').onclick=function(){$('#modal3').hidden=true;recvId=null;};
$('#g_ok').onclick=function(){
  var it=itemById(recvId);if(!it)return;
  var vno=$('#g_vno').value.trim(),vd=$('#g_vdate').value,q=num($('#g_qty').value);
  if(!vno){$('#g_msg').textContent='Voucher / GRN number is required.';return;}
  if(!vd){$('#g_msg').textContent='Voucher date is required.';return;}
  if(q<=0){$('#g_msg').textContent='Quantity must be more than zero.';return;}
  var dup=false,i;
  for(i=0;i<db.receipts.length;i++)
    if(db.receipts[i].item===recvId && String(db.receipts[i].vno).toUpperCase()===vno.toUpperCase()) dup=true;
  function post(){
    var cost=r2($('#g_cost').value);
    db.receipts.push({id:uid(),date:vd,vno:UP(vno),supp:UP($('#g_supp').value).trim(),
      item:recvId,code:it.code,desc:it.desc,qty:q,cost:cost,
      value:r2(q*cost),note:UP($('#g_note').value).trim(),by:role,entered:today()});
    it.qty=r2(num(it.qty)+q);
    if($('#g_upd').value==='Y') it.cost=cost;
    save();
    $('#modal3').hidden=true;recvId=null;
    renderInv();draw();
  }
  if(!dup){post();return;}
  ask('Voucher '+vno+' has already been received against this item.\nReceive it again anyway?',post,{yes:'Receive again'});
};
function deleteItem(id){
  var it=itemById(id);if(!it)return;
  var used=0,i,j;
  for(i=0;i<db.invoices.length;i++)
    for(j=0;j<db.invoices[i].lines.length;j++)
      if(db.invoices[i].lines[j].item===id)used++;
  var msg='Delete '+it.code+' — '+it.desc+'?';
  if(used) msg+='\n\nIt appears on '+used+' saved invoice line(s). Those invoices keep their '+
    'description and price, but the item will no longer be in inventory.';
  ask(msg,function(){
    db.items=db.items.filter(function(x){return x.id!==id;});
    save();renderInv();draw();
    if(window.CLOUD&&CLOUD.on&&CLOUD.on())
      CLOUD.pushDeleted('items',[it]).catch(function(){});
  },{yes:'Delete',danger:true});
}
$('#inv_find').addEventListener('input',function(){saveInvFilters();renderInv();});
$('#cus_find').addEventListener('input',renderCus);
$('#inv_cat').addEventListener('change',function(){
  /* 10. a new category means the old sub-category no longer applies */
  $('#inv_sub').value='';saveInvFilters();renderInv();});
$('#inv_sub').addEventListener('change',function(){saveInvFilters();renderInv();});
$('#inv_only').addEventListener('change',function(){saveInvFilters();renderInv();});
function renderCus(){
  var A=isAdmin(),q=($('#cus_find').value||'').toLowerCase(),rows=[],i;
  for(i=0;i<db.customers.length;i++){
    var c=db.customers[i];
    var hay=(c.name+' '+(c.phone||'')+' '+(c.email||'')+' '+(c.veh||'')+' '+
             (c.addr||'')+' '+(c.town||'')).toLowerCase();
    if(q&&hay.indexOf(q)<0)continue;
    rows.push(c);
  }
  var html='<table class="data"><tr><th>Name</th><th>Address</th><th>Town / City</th>'+
    '<th>Phone</th><th>Email</th><th>Vehicle / reg</th>'+
    '<th class="n">Invoices</th>'+(A?'<th class="n">Total spend</th><th class="n">Outstanding</th>':'')+
    '<th class="act"></th></tr>';
  for(i=0;i<rows.length;i++){
    var c2=rows[i],n=0,s=0,ow=0,j;
    for(j=0;j<db.invoices.length;j++){var v=db.invoices[j];
      if(v.cust!==c2.id)continue;n++;s+=num(v.total);
      var d=num(v.total)-num(v.paid);if(d>0)ow+=d;}
    html+='<tr><td>'+esc(c2.name)+'</td><td>'+esc(c2.addr||'—')+'</td><td>'+esc(c2.town||'—')+'</td>'+
      '<td>'+esc(c2.phone||'')+'</td>'+
      '<td>'+(c2.email?'<a href="mailto:'+esc(c2.email)+'">'+esc(c2.email)+'</a>':'—')+'</td>'+
      '<td>'+esc(c2.veh||'')+'</td><td class="n">'+n+'</td>'+
      (A?'<td class="n">'+plain(s)+'</td><td class="n'+(ow>0?' low':'')+'">'+plain(ow)+'</td>':'')+
      '<td class="act"><button class="act2" data-cedit="'+c2.id+'">Edit</button>'+
      (A?'<button class="act2 dl" data-cdel="'+c2.id+'">Delete</button>':'')+'</td></tr>';
  }
  html+='</table>';
  $('#cuslist').innerHTML=rows.length?html:'<p class="muted">No customers match.</p>';
  wireGrid('#cuslist table.data','cus');
  $('#cus_count').textContent=rows.length+' of '+db.customers.length+' customers';
  $$('#cuslist [data-cedit]').forEach(function(el){
    el.onclick=function(){openCustModal(el.getAttribute('data-cedit'));};});
  $$('#cuslist [data-cdel]').forEach(function(el){
    el.onclick=function(){deleteCust(el.getAttribute('data-cdel'));};});
}

/* ---------------- 3. Excel-like grids: no wrapping, draggable columns ----------------
   Wide tables get nowrap cells plus a drag handle on every heading. Widths are
   remembered per table, so each screen stays the way the user set it. */
function tblw(key){
  db.cfg.tblw=db.cfg.tblw||{};
  db.cfg.tblw[key]=db.cfg.tblw[key]||{};
  return db.cfg.tblw[key];
}
/* some lists write a bare heading row, others use <thead> - handle both */
function headCells(t){
  var ths=t.querySelectorAll('thead th');
  if(ths.length)return ths;
  var rows=t.querySelectorAll('tr');
  return rows.length?rows[0].querySelectorAll('th'):[];
}
function applyGrid(sel,key){
  var t=document.querySelector(sel);if(!t)return;
  var w=tblw(key),ths=headCells(t),i,px,any=false;
  t.classList.add('grid');
  for(i=0;i<ths.length;i++)if(num(w[i])>0)any=true;
  /* fixed layout is what lets a set width actually shrink a column: with the
     browser's automatic layout the content keeps forcing it back open */
  if(any)t.classList.add('fixw'); else t.classList.remove('fixw');
  for(i=0;i<ths.length;i++){
    px=num(w[i]);
    if(px>0){ths[i].style.width=px+'px';ths[i].style.minWidth=px+'px';}
    else{ths[i].style.width='';ths[i].style.minWidth='';}
  }
}
function wireGrid(sel,key){
  var t=document.querySelector(sel);if(!t)return;
  applyGrid(sel,key);
  var ths=headCells(t),i;
  for(i=0;i<ths.length;i++)(function(th,ix){
    if(th.querySelector('.colgrip'))return;
    var g=document.createElement('span');
    g.className='colgrip';g.title='Drag to resize \u2014 double-click to reset';
    th.appendChild(g);
    g.onmousedown=function(ev){
      if(ev.preventDefault)ev.preventDefault();
      if(ev.stopPropagation)ev.stopPropagation();
      var x0=ev.clientX,w0=th.offsetWidth||120;
      document.body.classList.add('colsizing');
      function mv(e2){
        /* 3. a column may be squeezed right down to a sliver, so a wide list can be
           pulled left far enough to bring the far right-hand column into view */
        var px=Math.max(18,w0+(e2.clientX-x0));
        th.style.width=px+'px';th.style.minWidth=px+'px';tblw(key)[ix]=px;
        t.classList.add('fixw');   /* 3. so the new width actually holds */
      }
      function up(){
        document.removeEventListener('mousemove',mv);
        document.removeEventListener('mouseup',up);
        document.body.classList.remove('colsizing');save();
      }
      document.addEventListener('mousemove',mv);
      document.addEventListener('mouseup',up);
    };
    g.ondblclick=function(ev){
      if(ev.preventDefault)ev.preventDefault();
      delete tblw(key)[ix];th.style.width='';th.style.minWidth='';save();
    };
  })(ths[i],i);
}
function resetGrids(){ db.cfg.tblw={};save();renderInv();renderCus();renderKat();renderJobs();
  if(lastReport.rows.length)runReport();
  say('All column widths reset.','ok'); }

var lastReport={title:'',head:[],rows:[],foot:null};
function invLines(from,to){
  var out=[],i,j;
  for(i=0;i<db.invoices.length;i++){
    var v=db.invoices[i];
    if(from&&v.date<from)continue;
    if(to&&v.date>to)continue;
    for(j=0;j<v.lines.length;j++) out.push({inv:v,l:v.lines[j]});
  }
  return out;
}
/* quotations are never takings, so they are filtered out of the sales figures */
function invsIn(from,to){
  return db.invoices.filter(function(v){
    return !isQuote(v)&&(!from||v.date>=from)&&(!to||v.date<=to);})
    .sort(function(x,y){return num(x.no)-num(y.no);});
}
function quotesIn(from,to){
  return db.invoices.filter(function(v){
    return isQuote(v)&&(!from||v.date>=from)&&(!to||v.date<=to);})
    .sort(function(x,y){return num(x.no)-num(y.no);});
}
var repKind='sales';
function getRepKind(){return repKind;}
function setRepKind(k){repKind=k||'sales';}
var REPORTS=[
  {k:'sales',    n:'Sales by Date Range',   g:'Sales'},
  {k:'daily',    n:'Daily Takings Summary', g:'Sales'},
  {k:'bycust',   n:'Sales by Customer',     g:'Sales'},
  {k:'topitems', n:'Top Selling Items',     g:'Sales'},
  {k:'unpaid',   n:'Unpaid / Part-paid',    g:'Sales'},
  {k:'credits',  n:'Credit Notes',          g:'Documents'},
  {k:'quotes',   n:'Quotations',            g:'Documents'},
  {k:'jobs',     n:'Job Cards',             g:'Documents'},
  {k:'cashup',   n:'Cash-up / End of Day',  g:'Day end'},
  {k:'invcat',   n:'Inventory by Category', g:'Stock'},
  {k:'reorder',  n:'Reorder List',          g:'Stock'},
  {k:'valuation',n:'Stock Valuation',       g:'Stock', admin:1},
  {k:'receipts', n:'Stock Receipts',        g:'Stock'}
];
function renderRepMenu(){
  var box=$('#r_menu');if(!box)return;
  var cur2=getRepKind(),h='',g=null,i;
  for(i=0;i<REPORTS.length;i++){
    var R=REPORTS[i];
    if(R.admin&&!isAdmin())continue;
    if(R.g!==g){g=R.g;h+='<div class="rgrp">'+esc(g)+'</div>';}
    h+='<button class="rbtn'+(R.k===cur2?' on':'')+'" data-rep="'+R.k+'">'+esc(R.n)+
       (SALESREPS[R.k]&&!can('salesrep')?' <span class="lockico">&#128274;</span>':'')+'</button>';
  }
  box.innerHTML=h;
  $$('#r_menu [data-rep]').forEach(function(el){
    el.onclick=function(){
      setRepKind(el.getAttribute('data-rep'));
      renderRep();runReport();
    };
  });
}
function renderRep(){
  var A=isAdmin(),kind=getRepKind();
  if(!kind){kind='sales';setRepKind(kind);}
  var meta=null;for(var z=0;z<REPORTS.length;z++)if(REPORTS[z].k===kind)meta=REPORTS[z];
  $('#r_head').textContent=meta?meta.n:'Reports';
  renderRepMenu();
  var needsDate=(kind==='sales'||kind==='daily'||kind==='topitems'||kind==='bycust'||kind==='receipts'||kind==='credits'||kind==='quotes'||kind==='jobs'||kind==='cashup');
  var needsCat=(kind==='invcat');
  $('#r_dates').style.display=needsDate?'':'none';
  $('#r_dates2').style.display=needsDate?'':'none';
  $('#r_catwrap').style.display=needsCat?'':'none';
  if(needsCat) fillSel('#r_cat',cats(),'All categories');
  if(!$('#r_from').value||!$('#r_to').value){
    var t=today();$('#r_from').value=t.slice(0,8)+'01';$('#r_to').value=t;
  }
  if(!A&&(kind==='valuation')){ setRepKind('sales'); return renderRep(); }
  showRepLock(kind);
}
var SALESREPS={sales:1,daily:1,valuation:1,topitems:1,bycust:1,credits:1,unpaid:1,quotes:1,jobs:1,cashup:1};
var repUnlocked=false;
function repLocked(kind){return !!SALESREPS[kind] && !can('salesrep') && !repUnlocked;}
function showRepLock(kind){
  var box=$('#r_lock');if(!box)return;
  if(!repLocked(kind)){box.hidden=true;return;}
  box.hidden=false;$('#r_out').innerHTML='';
  $('#r_lmsg').textContent='';
}
if($('#r_unlock')) $('#r_unlock').onclick=function(){
  var pin=$('#r_pin').value.trim(),ok=null,i;
  for(i=0;i<db.users.length;i++)
    if(String(db.users[i].pin)===pin&&permsOf(db.users[i]).salesrep) ok=db.users[i];
  $('#r_pin').value='';
  if(!ok){$('#r_lmsg').textContent='That PIN may not view sales figures.';$('#r_lmsg').className='msg err';return;}
  repUnlocked=true;$('#r_lock').hidden=true;
  $('#r_lmsg').textContent='';
  runReport();
};
if($('#r_pin')) $('#r_pin').addEventListener('keydown',function(e){if(e.key==='Enter')$('#r_unlock').click();});
function runReport(){
  var A=isAdmin(),kind=getRepKind(),from=$('#r_from').value,to=$('#r_to').value;
  if(repLocked(kind)){showRepLock(kind);return;}
  var head=[],rows=[],foot=null,title='',extra='',i,j;
  var dr=' ('+from+' to '+to+')';

  if(kind==='sales'){
    title='Sales Report by Date Range'+dr;
    head=['Doc no','Date','Type','Job card','Till','By','Customer','Subtotal',(C().taxlbl||'VAT'),'Total','Paid','Status'];
    var vs=invsIn(from,to),tS=0,tT=0,tX=0,tP=0,nInv=0,nCr=0;
    for(i=0;i<vs.length;i++){var v=vs[i],c=custById(v.cust),sg=docSign(v);
      if(sg<0)nCr++;else nInv++;
      tS+=num(v.sub)*sg;tX+=num(v.tax)*sg;tT+=num(v.total)*sg;tP+=num(v.paid)*sg;
      rows.push([fmtNo(v),v.date,sg<0?'CREDIT':'INVOICE',UP(v.job||''),v.mode==='workshop'?'Workshop':'Counter',
        UP(v.savedBy||''),c?c.name:'',plain(num(v.sub)*sg),plain(num(v.tax)*sg),
        plain(num(v.total)*sg),plain(num(v.paid)*sg),v.status]);}
    foot=['Net totals','','','','','','',plain(tS),plain(tX),plain(tT),plain(tP),
      nInv+' invoices, '+nCr+' credits'];

  }else if(kind==='daily'){
    title='Daily Takings Summary'+dr;
    head=['Date','Docs','Counter','Workshop','Credits','Net total',(A?'Gross profit':'Cash / Card / Transfer / Account')];
    var by={},vs2=invsIn(from,to);
    for(i=0;i<vs2.length;i++){var v2=vs2[i],k=v2.date,sg=docSign(v2);
      by[k]=by[k]||{n:0,c:0,w:0,cr:0,t:0,g:0,pay:{}};
      by[k].n++;by[k].t+=num(v2.total)*sg;
      if(sg<0)by[k].cr+=num(v2.total);
      else by[k][v2.mode==='workshop'?'w':'c']+=num(v2.total);
      by[k].g+=(num(v2.total)-num(v2.tax)-num(v2.cogs))*sg;
      by[k].pay[v2.pay]=(by[k].pay[v2.pay]||0)+num(v2.total)*sg;}
    var ks=Object.keys(by).sort(),gt=0,gc=0;
    for(i=0;i<ks.length;i++){var d=by[ks[i]];gt+=d.t;gc+=d.cr;
      rows.push([ks[i],d.n,plain(d.c),plain(d.w),plain(d.cr),plain(d.t),
        A?plain(d.g):['CASH','CARD','TRANSFER','ACCOUNT'].map(function(p){return plain(d.pay[p]||0);}).join(' / ')]);}
    foot=['Totals','','','',plain(gc),plain(gt),''];

  }else if(kind==='invcat'){
    title='Inventory by Category';
    var fc=$('#r_cat').value;
    head=['Category','Sub-category','Code','Description','On hand','Reorder at'].concat(A?['Cost','Sell','Stock value']:['Sell']);
    var its=db.items.slice().filter(function(x){return !fc||String(x.cat||'').trim()===fc;});
    its.sort(function(x,y){
      var c1=String(x.cat||'~').localeCompare(String(y.cat||'~'));if(c1)return c1;
      var s1=String(x.sub||'~').localeCompare(String(y.sub||'~'));if(s1)return s1;
      return String(x.code).localeCompare(String(y.code));});
    var tv=0,lastCat=null,lastSub=null,catV=0;
    for(i=0;i<its.length;i++){var t2=its[i],v3=num(t2.qty)*num(t2.cost);tv+=v3;
      if(A&&lastCat!==null&&String(t2.cat||'')!==lastCat){
        rows.push(['','','','','','','','Subtotal '+lastCat,plain(catV)]);catV=0;}
      catV+=v3;
      rows.push([String(t2.cat||'—')===lastCat?'':String(t2.cat||'—'),
                 (String(t2.cat||'')===lastCat&&String(t2.sub||'')===lastSub)?'':String(t2.sub||'—'),
                 t2.code,t2.desc,plain(t2.qty),plain(t2.min)]
                 .concat(A?[plain(t2.cost),plain(t2.sell),plain(v3)]:[plain(t2.sell)]));
      lastCat=String(t2.cat||'—');lastSub=String(t2.sub||'—');}
    if(A&&its.length) rows.push(['','','','','','','','Subtotal '+lastCat,plain(catV)]);
    foot=A?['Total','','','','','','','',plain(tv)]:['Total','','','','',''];

  }else if(kind==='reorder'){
    title='Reorder List';
    head=['Code','Description','Category','On hand','Reorder at','Shortfall'].concat(A?['Cost','Order value']:[]);
    var low=db.items.filter(function(x){return num(x.qty)<=num(x.min);}),tot=0;
    low.sort(function(x,y){return (num(x.qty)-num(x.min))-(num(y.qty)-num(y.min));});
    for(i=0;i<low.length;i++){var t3=low[i];
      var need=Math.max(num(t3.min)*2-num(t3.qty),num(t3.min)-num(t3.qty),0);
      var ov=need*num(t3.cost);tot+=ov;
      rows.push([t3.code,t3.desc,t3.cat||'—',plain(t3.qty),plain(t3.min),plain(need)]
        .concat(A?[plain(t3.cost),plain(ov)]:[]));}
    foot=A?['Totals','','','','','','',plain(tot)]:null;
    if(!low.length) rows.push(['—','Everything is above its reorder level','','','','']);

  }else if(kind==='valuation'){
    if(!A){say('You do not have rights to see cost figures.');return;}
    title='Stock Valuation';
    head=['Code','Description','Category','On hand','Cost','Stock value','Sell','Retail value','Margin'];
    var its2=db.items.slice().sort(function(x,y){
      return num(y.qty)*num(y.cost)-num(x.qty)*num(x.cost);});
    var sv=0,rv=0;
    for(i=0;i<its2.length;i++){var t4=its2[i],c4=num(t4.qty)*num(t4.cost),r4=num(t4.qty)*num(t4.sell);
      sv+=c4;rv+=r4;
      rows.push([t4.code,t4.desc,t4.cat||'—',plain(t4.qty),plain(t4.cost),plain(c4),
        plain(t4.sell),plain(r4),num(t4.sell)?Math.round((num(t4.sell)-num(t4.cost))/num(t4.sell)*100)+'%':'—']);}
    foot=['Totals','','','','',plain(sv),'',plain(rv),
      rv?Math.round((rv-sv)/rv*100)+'%':'—'];

  }else if(kind==='topitems'){
    title='Top Selling Items'+dr;
    head=['Code','Description','Category','Qty sold','Sales value'].concat(A?['Cost of sales','Gross profit']:[]);
    var agg={},ls=invLines(from,to);
    for(i=0;i<ls.length;i++){var L=ls[i].l,sgx=docSign(ls[i].inv),key=L.item||('x'+L.code);
      agg[key]=agg[key]||{code:L.code,desc:L.desc,q:0,v:0,c:0};
      agg[key].q+=num(L.qty)*sgx;agg[key].v+=num(L.qty)*num(L.price)*sgx;
      agg[key].c+=num(L.qty)*num(L.cost)*sgx;}
    var arr=Object.keys(agg).map(function(k){return agg[k];})
      .sort(function(x,y){return y.v-x.v;});
    var tq=0,tvv=0,tc=0;
    for(i=0;i<arr.length;i++){var e=arr[i],it5=itemByCode(e.code);
      tq+=e.q;tvv+=e.v;tc+=e.c;
      rows.push([e.code,e.desc,it5?(it5.cat||'—'):'—',plain(e.q),plain(e.v)]
        .concat(A?[plain(e.c),plain(e.v-e.c)]:[]));}
    foot=['Totals','','',plain(tq),plain(tvv)].concat(A?[plain(tc),plain(tvv-tc)]:[]);

  }else if(kind==='bycust'){
    title='Sales by Customer'+dr;
    head=['Customer','Phone','Email','Invoices','Total','Paid','Outstanding'];
    var agg2={},vs3=invsIn(from,to);
    for(i=0;i<vs3.length;i++){var v5=vs3[i],sg5=docSign(v5);
      agg2[v5.cust]=agg2[v5.cust]||{n:0,t:0,p:0};
      agg2[v5.cust].n++;agg2[v5.cust].t+=num(v5.total)*sg5;agg2[v5.cust].p+=num(v5.paid)*sg5;}
    var arr2=Object.keys(agg2).map(function(k){var c=custById(k)||{name:'(deleted)'};
      return {c:c,d:agg2[k]};}).sort(function(x,y){return y.d.t-x.d.t;});
    var tt=0,tp=0;
    for(i=0;i<arr2.length;i++){var e2=arr2[i];tt+=e2.d.t;tp+=e2.d.p;
      rows.push([e2.c.name,e2.c.phone||'',e2.c.email||'',e2.d.n,
        plain(e2.d.t),plain(e2.d.p),plain(Math.max(e2.d.t-e2.d.p,0))]);}
    foot=['Totals','','','',plain(tt),plain(tp),plain(Math.max(tt-tp,0))];

  }else if(kind==='receipts'){
    title='Stock Receipts by Date Range'+dr;
    head=['Voucher','Voucher date','Supplier','Code','Description','Qty']
      .concat(A?['Unit cost','Line value']:[]).concat(['Received by','Note']);
    var rs=db.receipts.filter(function(x){
      return (!from||x.date>=from)&&(!to||x.date<=to);})
      .sort(function(x,y){var c=String(x.date).localeCompare(String(y.date));
        return c?c:String(x.vno).localeCompare(String(y.vno));});
    var tq=0,tv2=0;
    for(i=0;i<rs.length;i++){var g=rs[i];tq+=num(g.qty);tv2+=num(g.value);
      rows.push([g.vno,g.date,g.supp||'—',g.code,g.desc,plain(g.qty)]
        .concat(A?[plain(g.cost),plain(g.value)]:[])
        .concat([g.by==='admin'?'Admin':'Teller1',g.note||'']));}
    foot=['Totals','','','','',plain(tq)].concat(A?['',plain(tv2)]:[]).concat(['','']);
    if(!rs.length) rows.push(['—','No stock received in that range','','','','']
      .concat(A?['','']:[]).concat(['','']));

  }else if(kind==='credits'){
    title='Credit Notes by Date Range'+dr;
    head=['Credit note','Date','TRTYPE','Customer','Subtotal',(C().taxlbl||'VAT'),'Credit total','Refunded','Status','By'];
    var cs=db.invoices.filter(function(v){return isCredit(v)&&(!from||v.date>=from)&&(!to||v.date<=to);})
      .sort(function(x,y){return num(x.no)-num(y.no);});
    var cS=0,cX=0,cT=0,cR=0;
    for(i=0;i<cs.length;i++){var cv=cs[i],cc=custById(cv.cust);
      cS+=num(cv.sub);cX+=num(cv.tax);cT+=num(cv.total);cR+=num(cv.paid);
      rows.push([fmtNo(cv),cv.date,cv.pay,cc?cc.name:'',plain(cv.sub),plain(cv.tax),
        plain(cv.total),plain(cv.paid),cv.status,UP(cv.savedBy||'')]);}
    foot=['Totals','','','',plain(cS),plain(cX),plain(cT),plain(cR),cs.length+' credit notes',''];
    if(!cs.length) rows.push(['—','No credit notes in that range','','','','','','','','']);

  }else if(kind==='quotes'){
    title='Quotations by Date Range'+dr;
    head=['Quotation','Date','Job card','Customer','Phone','Subtotal',(C().taxlbl||'VAT'),
          'Quoted total','Status','Invoice','By'];
    var qs=quotesIn(from,to),qT=0,qW=0,qL=0;
    for(i=0;i<qs.length;i++){var qv=qs[i],qc=custById(qv.cust)||{name:'',phone:''};
      qT+=num(qv.total);
      if(qv.convertedTo!=null)qW+=num(qv.total);else qL+=num(qv.total);
      rows.push([fmtNo(qv),qv.date,UP(qv.job||''),qc.name,qc.phone||'',
        plain(qv.sub),plain(qv.tax),plain(qv.total),
        qv.convertedTo!=null?'Invoiced':'Open',
        qv.convertedTo!=null?((C().ipre||'')+padNo(qv.convertedTo,C().ipad)):'',
        UP(qv.savedBy||'')]);}
    foot=['Totals','','','','','','',plain(qT),
      qs.length+' quotation(s): '+plain(qW)+' invoiced, '+plain(qL)+' still open','',''];

  }else if(kind==='cashup'){
    /* 10. Cash-up: what should be in the drawer for one day, by payment type.
       The 'From' date is the day being cashed up; 'To' is ignored. */
    var day=from||today();
    title='Cash-up / End of Day \u2014 '+day;
    head=['Payment type','Documents','Takings','Of which refunded','Net'];
    var byType={},order=[],dayDocs=0,net=0,cashNet=0,i2,j2;
    for(i2=0;i2<db.invoices.length;i2++){
      var dv=db.invoices[i2];
      if(isQuote(dv)||dv.date!==day)continue;
      var ty=UP(dv.pay||'CASH'),sg2=docSign(dv);
      if(!byType[ty]){byType[ty]={n:0,take:0,ref:0};order.push(ty);}
      byType[ty].n++;dayDocs++;
      var amt=num(dv.paid)*sg2;
      if(sg2<0)byType[ty].ref+=Math.abs(amt);else byType[ty].take+=amt;
      net+=amt;
      if(ty.indexOf('CASH')>=0)cashNet+=amt;
    }
    order.sort();
    for(i2=0;i2<order.length;i2++){
      var T=byType[order[i2]];
      rows.push([order[i2],T.n,plain(T.take),T.ref?plain(T.ref):'\u2014',plain(T.take-T.ref)]);
    }
    if(!order.length)rows.push(['No documents on this date','','','','']);
    foot=['Net takings',dayDocs,'','',plain(net)];
    /* the counting slip: cash expected vs cash counted */
    extra='<div class="cashup">'+
      '<div class="cuhd">Drawer count</div>'+
      '<table class="data cu"><tbody>'+
      '<tr><td>Cash takings expected</td><td class="n"><b>'+plain(cashNet)+'</b></td></tr>'+
      '<tr><td>Opening float</td><td class="n"><input id="cu_float" class="cui" value="'+
        plain(num(db.cfg.cufloat))+'"></td></tr>'+
      '<tr><td>Cash counted in the drawer</td><td class="n"><input id="cu_count" class="cui" value=""></td></tr>'+
      '<tr class="tot"><td>Difference (over / short)</td><td class="n" id="cu_var" data-exp="'+cashNet+'">\u2014</td></tr>'+
      '</tbody></table>'+
      '<p class="muted">Enter what you counted. A minus figure means the drawer is short. '+
      'Non-cash types above are for reconciling against the card machine and bank.</p>'+
      '</div>';

  }else if(kind==='jobs'){
    title='Job Cards'+dr;
    head=['Job card','Doc no','Type','Date','Customer','Vehicle','Lines','Labour','Parts','Total','Status'];
    var js=db.invoices.filter(function(v){
      return UP(v.job||'')!==''&&(!from||v.date>=from)&&(!to||v.date<=to);})
      .sort(function(x,y){var c=UP(x.job).localeCompare(UP(y.job));return c?c:num(x.no)-num(y.no);});
    var jL=0,jP=0,jT=0;
    for(i=0;i<js.length;i++){
      var jv=js[i],jc=custById(jv.cust)||{name:'',veh:''},jsg=docSign(jv);
      var lab=0,par=0;
      for(j=0;j<jv.lines.length;j++){
        var jl=jv.lines[j],jlc=lineCalc(jl);
        if(jl.item&&isService(jl.item))lab+=jlc.total*jsg;else par+=jlc.total*jsg;
      }
      if(!isQuote(jv)){jL+=lab;jP+=par;jT+=num(jv.total)*jsg;}
      rows.push([UP(jv.job),fmtNo(jv),docWord(jv),jv.date,jc.name,UP(jc.veh||''),
        jv.lines.length,plain(lab),plain(par),plain(num(jv.total)*jsg),jv.status]);
    }
    foot=['Totals (excluding quotations)','','','','','',js.length,plain(jL),plain(jP),plain(jT),''];

  }else if(kind==='unpaid'){
    title='Unpaid / Part-paid Invoices';
    head=['Invoice','Date','Job card','Customer','Phone','Total','Paid','Outstanding','Status'];
    var out=db.invoices.filter(function(v){return !isCredit(v)&&!isQuote(v)&&num(v.paid)<num(v.total)-0.005;})
      .sort(function(x,y){return String(x.date).localeCompare(String(y.date));});
    var tо=0;
    for(i=0;i<out.length;i++){var v6=out[i],c6=custById(v6.cust)||{name:''},d6=num(v6.total)-num(v6.paid);
      tо+=d6;
      rows.push([fmtNo(v6),v6.date,UP(v6.job||''),c6.name,c6.phone||'',
        plain(v6.total),plain(v6.paid),plain(d6),v6.status]);}
    foot=['Totals','','','','','',plain(tо),out.length+' invoices'];
    if(!out.length) rows.push(['—','Nothing outstanding','','','','','','']);
  }

  lastReport={title:title,head:head,rows:rows,foot:foot};
  /* keep the user's sort when they just change dates / re-run the SAME report;
     only a genuinely different report (different columns) starts fresh */
  if(kind!==lastRepKind){repSort={col:-1,dir:1};lastRepKind=kind;}
  paintReport(extra);
}
/* ---------------- 7. reports sort on a heading click ----------------
   Click a heading once for smallest/A-Z, again for largest/Z-A. Numbers sort as
   numbers, so 9 does not come after 10, and the totals line stays at the bottom. */
var repSort={col:-1,dir:1};
var lastRepKind=null;

var NUMHEAD=/^(Sub|Tax|VAT|Total|Paid|Cost|Sell|Qty|Stock|Retail|Order|Gross|Outstanding|Shortfall|On hand|Reorder|Invoices|Margin|Sales|Counter|Workshop)/i;
function repNum(v){
  var t=String(v==null?'':v).replace(/[^0-9.\-]/g,'');
  if(t===''||t==='-'||t==='.')return null;
  var n=parseFloat(t);
  return isNaN(n)?null:(/\(/.test(String(v))?-n:n);
}
/* an ISO date (2026-08-15) is all-digits-and-dashes, so the generic numeric
   scan below used to grab it and parseFloat() would stop at the first dash -
   every date in the same year collapsed to one number. Detect date columns
   up front and sort them as plain strings, which already puts them in
   chronological order. */
function repIsDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(String(v==null?'':v).trim());}
function sortedRepRows(){
  var rows=lastReport.rows.slice(),c=repSort.col;
  if(c<0||c>=lastReport.head.length)return rows;
  var allNum=true,allDate=true,i;
  for(i=0;i<rows.length;i++){
    var v=rows[i][c],vs=String(v==null?'':v).trim();
    if(vs===''||vs==='\u2014')continue;
    if(repNum(v)===null)allNum=false;
    if(!repIsDate(v))allDate=false;
  }
  rows.sort(function(x,y){
    var a=x[c],b=y[c],r;
    if(allDate) r=String(a==null?'':a).localeCompare(String(b==null?'':b));
    else if(allNum){var na=repNum(a),nb=repNum(b);
      na=(na===null)?-Infinity:na;nb=(nb===null)?-Infinity:nb;r=na-nb;}
    else r=String(a==null?'':a).localeCompare(String(b==null?'':b),undefined,{numeric:true});
    return r*repSort.dir;
  });
  return rows;
}
function paintReport(extra){
  var head=lastReport.head,foot=lastReport.foot,rows=sortedRepRows(),i,j;
  var html='<div class="rephead">'+esc(lastReport.title)+'</div>';
  if(!rows.length){ html+='<p class="muted">Nothing to report for that selection.</p>'; }
  else{
    html+='<table class="data sortable"><tr>';
    for(i=0;i<head.length;i++){
      var arrow=(repSort.col===i)?'<span class="sarw">'+(repSort.dir>0?'\u25b2':'\u25bc')+'</span>':'';
      html+='<th'+(i>=1&&NUMHEAD.test(head[i])?' class="n"':'')+
        ' data-rsort="'+i+'" title="Click to sort">'+esc(head[i])+arrow+'</th>';
    }
    html+='</tr>';
    for(i=0;i<rows.length;i++){html+='<tr>';
      for(j=0;j<rows[i].length;j++){
        var isN=j>=1&&/^[\d\s,.\-()%\/]*$/.test(String(rows[i][j]))&&String(rows[i][j])!=='';
        html+='<td'+(isN?' class="n"':'')+'>'+esc(rows[i][j])+'</td>';}
      html+='</tr>';}
    if(foot){html+='<tr class="tot">';
      for(j=0;j<foot.length;j++) html+='<td'+(j>=1?' class="n"':'')+'>'+esc(foot[j])+'</td>';
      html+='</tr>';}
    html+='</table>';
  }
  $('#r_out').innerHTML=html+(extra||'');
  if(extra)wireCashup();
  wireGrid('#r_out table.data','rep:'+repKind);   /* 3. no wrapping, drag to resize */
  $$('#r_out [data-rsort]').forEach(function(th){
    th.addEventListener('click',function(ev){
      /* the drag handle lives in the heading too - resizing must not re-sort */
      if(ev.target&&ev.target.className==='colgrip')return;
      var c=+th.getAttribute('data-rsort');
      if(repSort.col===c)repSort.dir=-repSort.dir; else {repSort.col=c;repSort.dir=1;}
      paintReport(extra);
    });
  });
}
/* the drawer-count boxes on the cash-up report */
function wireCashup(){
  var f=$('#cu_float'),c=$('#cu_count'),v=$('#cu_var');
  if(!f||!c||!v)return;
  function calcVar(){
    var expected=num(f.value)+num((v.getAttribute('data-exp')||0));
    var counted=num(c.value);
    if(String(c.value).trim()===''){v.textContent='\u2014';v.className='n';return;}
    var d=r2(counted-expected);
    v.textContent=(d>0?'+':'')+plain(d);
    v.className='n'+(Math.abs(d)>=0.005?' low':'');
  }
  v.setAttribute('data-exp',v.getAttribute('data-exp')||'0');
  f.addEventListener('input',function(){db.cfg.cufloat=num(f.value);save();calcVar();});
  c.addEventListener('input',calcVar);
  calcVar();
}

$('#r_run').onclick=runReport;
if($('#r_xls')) $('#r_xls').onclick=function(){
  if(!lastReport.rows.length){say('Run a report first.','err');return;}
  var rows=[lastReport.head].concat(sortedRepRows());
  if(lastReport.foot)rows.push(lastReport.foot);
  var name=lastReport.title.replace(/[^A-Za-z0-9]+/g,'-').toLowerCase();
  var xml='<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" '+
    'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+sheetXML('Report',rows)+'</Workbook>';
  dlFile(name+'.xls',xml,'application/vnd.ms-excel');
  say('Excel file downloaded.','ok');
};
$('#r_csv').onclick=function(){
  if(!lastReport.rows.length){say('Run a report first.');return;}
  var rows=[[lastReport.title],[],lastReport.head].concat(sortedRepRows());
  if(lastReport.foot)rows.push(lastReport.foot);
  var csv=rows.map(function(r){return r.map(function(v){
    return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(',');}).join('\n');
  var a2=document.createElement('a');
  a2.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a2.download=lastReport.title.replace(/[^A-Za-z0-9]+/g,'-').toLowerCase()+'.csv';a2.click();
};
function reportHTML(){
  var i,j,h='<table><thead><tr>';
  for(i=0;i<lastReport.head.length;i++)h+='<th>'+esc(lastReport.head[i])+'</th>';
  h+='</tr></thead><tbody>';
  var prows=sortedRepRows();
  for(i=0;i<prows.length;i++){h+='<tr>';
    for(j=0;j<prows[i].length;j++)h+='<td>'+esc(prows[i][j])+'</td>';
    h+='</tr>';}
  if(lastReport.foot){h+='<tr class="t">';
    for(j=0;j<lastReport.foot.length;j++)h+='<td>'+esc(lastReport.foot[j])+'</td>';h+='</tr>';}
  h+='</tbody></table>';
  return '<html><head><meta charset="utf-8"><title>'+esc(lastReport.title)+'</title><style>'+
    'body{font:12px "Segoe UI",Arial;padding:16px;color:#111}h1{font-size:16px;margin:0}'+
    'h2{font-size:13px;font-weight:600;margin:2px 0 12px;color:#14536E}'+
    'table{width:100%;border-collapse:collapse}'+
    'th{background:#CFE9F5;text-align:left;padding:5px;border:1px solid #7FBFD8;font-size:11px;white-space:nowrap}'+
    'td{border:1px solid #d3dde3;padding:4px 5px;white-space:nowrap}'+
    'tr.t td{font-weight:700;background:#EAF6FC}'+
    '@page{size:A4 landscape;margin:10mm}'+
    '</style></head><body><h1>'+esc(C().name)+'</h1><h2>'+esc(lastReport.title)+
    '</h2><div style="font-size:11px;color:#666;margin-bottom:8px">Printed '+today()+
    ' \u00b7 '+esc(ME?ME.name:'')+'</div>'+h+'</body></html>';
}
/* 5. reports print through the hidden frame, so no pop-up is ever needed */
$('#r_print').onclick=function(){
  if(!lastReport.rows.length){say('Run a report first.','err');return;}
  var html=reportHTML();
  if(printViaFrame(html,1))return;
  var w=window.open('','_blank','width=900,height=1000');
  if(!w){say('Your browser blocked the print window.','err');return;}
  w.document.write(html.replace('</body>','<scr'+'ipt>window.print()</scr'+'ipt></body>'));
  w.document.close();
};


/* ---------------- PAID entry: till-style overwrite ----------------
   Landing in the box puts the cursor at the end. The first keystroke replaces
   whatever was pre-filled (the total due), then typing carries on normally. */
(function(){
  var el=$('#t_paid');if(!el)return;
  var fresh=false;
  function caretEnd(){try{el.setSelectionRange(el.value.length,el.value.length);}catch(e){}}
  el.addEventListener('focus',function(){fresh=true;setTimeout(caretEnd,0);});
  el.addEventListener('mouseup',function(){if(fresh)setTimeout(caretEnd,0);});
  el.addEventListener('keydown',function(e){
    if(!fresh)return;
    if(e.key&&e.key.length===1&&/[0-9.]/.test(e.key)){
      el.value='';fresh=false;   /* first digit wipes the pre-filled amount */
    }else if(e.key==='Backspace'||e.key==='Delete'){
      fresh=false;
    }
  });
  el.addEventListener('blur',function(){fresh=false;});
})();

/* ---------------- users & permissions ---------------- */
var PORDER=['pos','inv','cus','cat','rep','salesrep','recv','del','cost','oversell','set','users'];
function renderUsers(){
  var box=$('#userlist');if(!box)return;
  if(!can('users')){
    $('#userscard').style.display='none';return;
  }
  $('#userscard').style.display='';
  var h='<table class="data"><thead><tr><th>Name</th><th>PIN</th><th>Preset</th>';
  for(var p=0;p<PORDER.length;p++) h+='<th class="pm" title="'+esc(PERMLABEL[PORDER[p]])+'">'+
    esc(PERMLABEL[PORDER[p]].split(' ')[0])+'</th>';
  h+='<th class="act">&nbsp;</th></tr></thead><tbody>';
  for(var i=0;i<db.users.length;i++){
    var u=db.users[i],pm=permsOf(u),mine=(ME&&u.id===ME.id);
    h+='<tr'+(mine?' class="me"':'')+'><td><b>'+esc(u.name)+'</b>'+(mine?' <span class="muted">(you)</span>':'')+'</td>'+
       '<td><input data-upin="'+u.id+'" value="'+esc(u.pin)+'" size="6" inputmode="numeric"></td>'+
       '<td><select data-urole="'+u.id+'">'+
         ['admin','manager','teller'].map(function(r){
           return '<option value="'+r+'"'+(u.role===r?' selected':'')+'>'+r.toUpperCase()+'</option>';}).join('')+
       '</select></td>';
    for(var q=0;q<PORDER.length;q++){
      var k=PORDER[q];
      h+='<td class="pm"><input type="checkbox" data-uperm="'+u.id+'" data-k="'+k+'"'+
         (pm[k]?' checked':'')+(mine&&k==='users'?' disabled title="You cannot remove your own user admin rights"':'')+'></td>';
    }
    h+='<td class="act">'+(mine?'<span class="muted">signed in</span>':
        '<a href="#" data-udel="'+u.id+'">Delete</a>')+'</td></tr>';
  }
  box.innerHTML=h+'</tbody></table>';

  box.querySelectorAll('[data-upin]').forEach(function(el){
    el.onchange=function(){
      var u=userById(el.getAttribute('data-upin')),v=el.value.replace(/\D/g,'');
      if(v.length<4){el.value=u.pin;umsg('PINs must be at least 4 digits.','err');return;}
      for(var i=0;i<db.users.length;i++)
        if(db.users[i].id!==u.id&&db.users[i].pin===v){el.value=u.pin;umsg('That PIN is already used by '+db.users[i].name+'.','err');return;}
      u.pin=v;save();umsg('PIN changed for '+u.name+'.','ok');
    };
  });
  box.querySelectorAll('[data-urole]').forEach(function(el){
    el.onchange=function(){
      var u=userById(el.getAttribute('data-urole'));
      u.role=el.value;u.perms=null;save();
      umsg(u.name+' set to '+el.value.toUpperCase()+' preset.','ok');
      if(ME&&u.id===ME.id){ME=u;applyRole();}
      renderUsers();
    };
  });
  box.querySelectorAll('[data-uperm]').forEach(function(el){
    el.onchange=function(){
      var u=userById(el.getAttribute('data-uperm')),k=el.getAttribute('data-k');
      var pm=permsOf(u);u.perms=u.perms||{};
      for(var kk in pm) if(u.perms[kk]===undefined) u.perms[kk]=pm[kk];
      u.perms[k]=el.checked?1:0;
      if(k==='users'&&!el.checked&&!anyUserAdmin(u.id)){
        el.checked=true;u.perms[k]=1;umsg('At least one user must keep user admin rights.','err');return;
      }
      save();umsg(PERMLABEL[k]+(el.checked?' allowed for ':' blocked for ')+u.name+'.','ok');
      if(ME&&u.id===ME.id){ME=u;applyRole();draw();}
    };
  });
  box.querySelectorAll('[data-udel]').forEach(function(el){
    el.onclick=function(ev){
      ev.preventDefault();
      var u=userById(el.getAttribute('data-udel'));
      if(!u)return;
      ask('Delete user '+u.name+'?\nDocuments they saved keep their name.',function(){
        db.users=db.users.filter(function(x){return x.id!==u.id;});
        save();renderUsers();umsg(u.name+' deleted.','ok');
      },{yes:'Delete',danger:true});
    };
  });
}
function anyUserAdmin(exceptId){
  for(var i=0;i<db.users.length;i++){
    var u=db.users[i];if(u.id===exceptId)continue;
    if(permsOf(u).users)return true;
  }
  return false;
}
function umsg(t,k){
  var el=$('#u_msg');if(!el)return;
  el.textContent=t;el.className='msg '+(k||'');
  setTimeout(function(){if(el.textContent===t)el.textContent='';},4000);
}
if($('#u_add')) $('#u_add').onclick=function(){
  if(!can('users'))return;
  var n=UP($('#u_name').value).trim(),p=$('#u_pin').value.replace(/\D/g,''),r=$('#u_role').value;
  if(!n){umsg('Enter a name.','err');return;}
  if(p.length<4){umsg('PIN must be at least 4 digits.','err');return;}
  for(var i=0;i<db.users.length;i++){
    if(db.users[i].name===n){umsg('A user called '+n+' already exists.','err');return;}
    if(db.users[i].pin===p){umsg('That PIN is already used by '+db.users[i].name+'.','err');return;}
  }
  db.users.push({id:uid(),name:n,pin:p,role:r,perms:null});
  save();$('#u_name').value='';$('#u_pin').value='';
  renderUsers();umsg(n+' added. They can sign in with that PIN now.','ok');
};
function fillGateUsers(){
  var sel=$('#gate_role');if(!sel)return;
  var keep=sel.value,h='';
  for(var i=0;i<db.users.length;i++)
    h+='<option value="'+db.users[i].id+'">'+esc(db.users[i].name)+' ('+String(db.users[i].role).toUpperCase()+')</option>';
  sel.innerHTML=h;
  if(keep) sel.value=keep;
  if(!sel.value&&db.users.length) sel.value=db.users[0].id;
}

/* ---------------- settings ---------------- */
function fillSettings(){
  var c=C();
  $('#s_name').value=c.name||'';$('#s_addr').value=c.addr||'';$('#s_extra').value=c.extra||'';
  $('#s_email').value=c.email||'';$('#s_taxon').value=c.taxon||'Y';$('#s_taxlbl').value=c.taxlbl||'VAT';
  $('#s_taxpc').value=num(c.taxpc);$('#s_incl').value=c.incl||'N';
  $('#s_markup').value=c.markup!==undefined?num(c.markup):'';
  $('#s_thanks').value=c.thanks||'';$('#s_rate').value=num(c.rate);
  $('#s_ipre').value=c.ipre||'';$('#s_nextno2').value=num(c.nextno);$('#s_ipad').value=num(c.ipad)||6;
  $('#s_cpre').value=c.cpre||'';$('#s_cnext').value=num(c.cnext)||1;$('#s_cpad').value=num(c.cpad)||6;
  $('#s_psize').value=String(c.psize||'80');$('#s_sf1').value=c.sf1||'';$('#s_sf2').value=c.sf2||'';
  $('#s_vatno').value=c.vatno||'';$('#s_coregno').value=c.coregno||'';
  $('#s_pwidth').value=num(c.pwidth)||72;$('#s_pmargin').value=num(c.pmargin);
  $('#s_pfont').value=num(c.pfont)||9;$('#s_copies').value=num(c.copies)||1;$('#s_pcompact').value=UP(c.pcompact||'Y')==='N'?'N':'Y';
  numPreview();renderUsers();
  if($('#keyhelp'))$('#keyhelp').innerHTML=shortcutsHTML();
  if($('#fs_auto'))$('#fs_auto').checked=(c.fsauto!==0);
  fsState();
}
$('#s_save').onclick=function(){
  if(!can('set'))return;
  db.cfg.name=$('#s_name').value;db.cfg.addr=$('#s_addr').value;db.cfg.extra=$('#s_extra').value;
  db.cfg.email=$('#s_email').value.trim();db.cfg.taxon=$('#s_taxon').value;db.cfg.taxlbl=$('#s_taxlbl').value;
  db.cfg.taxpc=num($('#s_taxpc').value);db.cfg.incl=$('#s_incl').value;
  db.cfg.markup=num($('#s_markup').value);
  db.cfg.thanks=UP($('#s_thanks').value);
  db.cfg.nextno=Math.max(1,num($('#s_nextno2').value));
  db.cfg.ipre=UP($('#s_ipre').value).trim();db.cfg.ipad=Math.min(10,Math.max(1,num($('#s_ipad').value)||6));
  db.cfg.cpre=UP($('#s_cpre').value).trim();db.cfg.cnext=Math.max(1,num($('#s_cnext').value));
  db.cfg.cpad=Math.min(10,Math.max(1,num($('#s_cpad').value)||6));
  db.cfg.pwidth=Math.min(112,Math.max(40,num($('#s_pwidth').value)||72));
  db.cfg.pmargin=Math.min(10,Math.max(0,num($('#s_pmargin').value)));
  db.cfg.pfont=Math.min(14,Math.max(6,num($('#s_pfont').value)||9));
  db.cfg.copies=Math.min(5,Math.max(1,num($('#s_copies').value)||1));
  db.cfg.pcompact=UP($('#s_pcompact').value)==='N'?'N':'Y';
  db.cfg.psize=$('#s_psize').value;db.cfg.sf1=UP($('#s_sf1').value);db.cfg.sf2=UP($('#s_sf2').value);
  db.cfg.vatno=UP($('#s_vatno').value).trim();
  db.cfg.name=UP(db.cfg.name);db.cfg.addr=UP(db.cfg.addr);db.cfg.extra=UP(db.cfg.extra);
  db.cfg.vatno=UP($('#s_vatno').value).trim();db.cfg.coregno=UP($('#s_coregno').value).trim();
  db.cfg.rate=num($('#s_rate').value);
  save();draw();say('Settings saved.','ok');
  if($('#s_saved'))$('#s_saved').textContent='Saved '+new Date().toTimeString().slice(0,5)+'.';
};
function numPreview(){
  var el=$('#numprev');if(!el)return;
  var ip=UP($('#s_ipre').value).trim(),iw=Math.min(10,Math.max(1,num($('#s_ipad').value)||6));
  var cp=UP($('#s_cpre').value).trim(),cw=Math.min(10,Math.max(1,num($('#s_cpad').value)||6));
  el.textContent='Next invoice will be  '+ip+padNo($('#s_nextno2').value,iw)+
    '     ·     next credit note will be  '+cp+padNo($('#s_cnext').value,cw);
}
['#s_ipre','#s_nextno2','#s_ipad','#s_cpre','#s_cnext','#s_cpad'].forEach(function(s){
  var el=$(s);if(el)el.addEventListener('input',numPreview);
});
$('#s_exp').onclick=function(){
  var a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));
  a.download='garageshop-backup-'+today()+'.json';a.click();
};
$('#s_imp').addEventListener('change',function(e){
  var f=e.target.files[0];if(!f)return;var r=new FileReader();
  r.onload=function(){try{var o=JSON.parse(r.result);if(!o.items)throw 0;
    db=o;save();idx=-1;cur=blank();fillSettings();draw();renderInv();renderCus();renderRep();
    notFresh();save();
    say('Backup restored.','ok');}catch(x){say('Not a valid backup file.');}};
  r.readAsText(f);
});


/* ================= export / import ================= */
function dlFile(name,text,type){
  var b=new Blob([text],{type:type||'text/plain;charset=utf-8'});
  var el=document.createElement('a');
  el.href=URL.createObjectURL(b);el.download=name;el.click();
}
function csvOf(rows){
  return rows.map(function(r){return r.map(function(v){
    return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(',');}).join('\r\n');
}
function stamp(){return today().replace(/-/g,'');}
function invRows(){
  var r=[['CODE','DESCRIPTION','TYPE','CATEGORY','SUBCATEGORY','COST','SELL','QTY','REORDER_LEVEL']],i;
  for(i=0;i<db.items.length;i++){var t=db.items[i];
    r.push([t.code,t.desc,UP(t.type||'STOCK'),t.cat||'',t.sub||'',
            num(t.cost),num(t.sell),num(t.qty),num(t.min)]);}
  return r;
}
function cusRows(){
  var r=[['NAME','ADDRESS','TOWN','PHONE','EMAIL','VEHICLE']],i;
  for(i=0;i<db.customers.length;i++){var c=db.customers[i];
    r.push([c.name,c.addr||'',c.town||'',c.phone||'',c.email||'',c.veh||'']);}
  return r;
}
function salesRows(){
  var r=[['DOC_NO','TYPE','DATE','JOB_CARD','TRTYPE','CUSTOMER','CODE','DESCRIPTION','QTY','PRICE','LINE_TOTAL','LINE_COST','DOC_SUBTOTAL','DOC_TAX','DOC_TOTAL','PAID','STATUS','SERVED_BY']],i,j;
  for(i=0;i<db.invoices.length;i++){var v=db.invoices[i],c=custById(v.cust),sg=docSign(v);
    for(j=0;j<v.lines.length;j++){var l=v.lines[j];
      r.push([fmtNo(v),docWord(v),v.date,UP(v.job||''),v.pay,c?c.name:'',
        l.code,l.desc,num(l.qty),num(l.price),r2(num(l.qty)*num(l.price)*sg),
        r2(num(l.qty)*num(l.cost)*sg),
        j===0?r2(num(v.sub)*sg):'',j===0?r2(num(v.tax)*sg):'',j===0?r2(num(v.total)*sg):'',
        j===0?r2(num(v.paid)*sg):'',j===0?v.status:'',j===0?UP(v.savedBy||''):'']);}}
  return r;
}
function recRows(){
  var r=[['VOUCHER','VOUCHER_DATE','SUPPLIER','CODE','DESCRIPTION','QTY','UNIT_COST','LINE_VALUE','NOTE','RECEIVED_BY']],i;
  for(i=0;i<db.receipts.length;i++){var g=db.receipts[i];
    r.push([g.vno,g.date,g.supp||'',g.code,g.desc,num(g.qty),num(g.cost),num(g.value),g.note||'',UP(g.by||'')]);}
  return r;
}
function catRows(){
  var r=[['CATEGORY','SUBCATEGORY','ITEMS']],i;
  for(i=0;i<db.cats.length;i++){var k=db.cats[i];
    r.push([UP(k.cat),UP(k.sub),catUsage(k.cat,k.sub)]);}
  return r;
}
$('#x_csv_inv').onclick=function(){dlFile('inventory-'+stamp()+'.csv',csvOf(invRows()),'text/csv');};
$('#x_csv_cus').onclick=function(){dlFile('customers-'+stamp()+'.csv',csvOf(cusRows()),'text/csv');};
$('#x_csv_sales').onclick=function(){dlFile('sales-lines-'+stamp()+'.csv',csvOf(salesRows()),'text/csv');};

/* Excel: multi-sheet SpreadsheetML 2003 - opens natively in Excel */
function sheetXML(name,rows){
  var s='<Worksheet ss:Name="'+esc(name)+'"><Table>',i,j;
  for(i=0;i<rows.length;i++){s+='<Row>';
    for(j=0;j<rows[i].length;j++){var v=rows[i][j];
      var isNum=(typeof v==='number')||(v!==''&&v!=null&&/^-?\d+(\.\d+)?$/.test(String(v))&&i>0);
      s+='<Cell><Data ss:Type="'+(isNum?'Number':'String')+'">'+
         esc(String(v==null?'':v))+'</Data></Cell>';}
    s+='</Row>';}
  return s+'</Table></Worksheet>';
}
function xlsBook(which){
  which=which||'all';
  var x='<?xml version="1.0"?>'+
   '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" '+
   'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">';
  if(which==='all'||which==='inv') x+=sheetXML('Inventory',invRows());
  if(which==='all'||which==='cus') x+=sheetXML('Customers',cusRows());
  if(which==='all'||which==='cat') x+=sheetXML('Categories',catRows());
  if(which==='all'){x+=sheetXML('Sales Lines',salesRows())+sheetXML('Documents',docRows())+
                       sheetXML('Stock Receipts',recRows());}
  return x+'</Workbook>';
}
function docRows(){
  var r=[['DOC_NO','TYPE','DATE','JOB_CARD','TRTYPE','CUSTOMER','SUBTOTAL','TAX','TOTAL','PAID','STATUS','SERVED_BY']],i;
  for(i=0;i<db.invoices.length;i++){var v=db.invoices[i],c=custById(v.cust),sg=docSign(v);
    r.push([fmtNo(v),docWord(v),v.date,UP(v.job||''),v.pay,c?c.name:'',
      r2(num(v.sub)*sg),r2(num(v.tax)*sg),r2(num(v.total)*sg),r2(num(v.paid)*sg),
      v.status,UP(v.savedBy||'')]);}
  return r;
}
/* SQL string literal: single quotes doubled, newlines flattened, NULL for nothing */
function sq(v){
  if(v===null||v===undefined||v==='')return "''";
  return "'"+String(v).replace(/'/g,"''").replace(/[\r\n]+/g,' ')+"'";
}
function sqlDump(which){
  which=which||'all';
  var L=[],i,j;
  var A=(which==='all');
  L.push('-- '+UP(C().name)+' data export  '+today());
  L.push('-- Generated by Garage Shop POS');L.push('');
  if(A||which==='inv'){L.push('DROP TABLE IF EXISTS items;');}
  if(A){L.push('DROP TABLE IF EXISTS invoice_lines;');L.push('DROP TABLE IF EXISTS invoices;');
        L.push('DROP TABLE IF EXISTS stock_receipts;');}
  if(A||which==='cus'){L.push('DROP TABLE IF EXISTS customers;');}
  if(A||which==='cat'){L.push('DROP TABLE IF EXISTS categories;');}
  L.push('');
  if(A||which==='cat')
    L.push('CREATE TABLE categories (category VARCHAR(60), subcategory VARCHAR(60));');
  if(A||which==='cus')
    L.push('CREATE TABLE customers (id VARCHAR(40) PRIMARY KEY, name VARCHAR(120), address VARCHAR(60), town VARCHAR(40), phone VARCHAR(40), email VARCHAR(120), vehicle VARCHAR(80));');
  if(A||which==='inv')
    L.push('CREATE TABLE items (id VARCHAR(40) PRIMARY KEY, code VARCHAR(40), description VARCHAR(160), item_type VARCHAR(10), category VARCHAR(60), subcategory VARCHAR(60), cost DECIMAL(12,2), sell DECIMAL(12,2), qty DECIMAL(12,2), reorder_level DECIMAL(12,2));');
  if(A){
    L.push('CREATE TABLE invoices (id VARCHAR(40) PRIMARY KEY, doc_no VARCHAR(30), doc_type VARCHAR(12), doc_date DATE, job_card VARCHAR(10), trtype VARCHAR(20), customer_id VARCHAR(40), subtotal DECIMAL(12,2), tax DECIMAL(12,2), total DECIMAL(12,2), paid DECIMAL(12,2), status VARCHAR(20), served_by VARCHAR(20));');
    L.push('CREATE TABLE invoice_lines (invoice_id VARCHAR(40), line_no INT, item_id VARCHAR(40), code VARCHAR(40), description VARCHAR(160), qty DECIMAL(12,2), price DECIMAL(12,2), cost DECIMAL(12,2), vat_flag CHAR(1), vat_amount DECIMAL(12,2), line_total DECIMAL(12,2));');
    L.push('CREATE TABLE stock_receipts (id VARCHAR(40) PRIMARY KEY, voucher_no VARCHAR(40), voucher_date DATE, supplier VARCHAR(120), item_id VARCHAR(40), code VARCHAR(40), qty DECIMAL(12,2), unit_cost DECIMAL(12,2), line_value DECIMAL(12,2), note VARCHAR(200), received_by VARCHAR(20));');
  }
  L.push('');
  if(A||which==='cat'){
    for(i=0;i<db.cats.length;i++)
      L.push('INSERT INTO categories VALUES ('+sq(UP(db.cats[i].cat))+','+sq(UP(db.cats[i].sub))+');');
    L.push('');
  }
  if(A||which==='cus'){
    for(i=0;i<db.customers.length;i++){var c=db.customers[i];
      L.push('INSERT INTO customers VALUES ('+[sq(c.id),sq(c.name),sq(c.addr||''),sq(c.town||''),
        sq(c.phone),sq(c.email),sq(c.veh)].join(',')+');');}
    L.push('');
  }
  if(A||which==='inv'){
    for(i=0;i<db.items.length;i++){var t=db.items[i];
      L.push('INSERT INTO items VALUES ('+[sq(t.id),sq(t.code),sq(t.desc),sq(UP(t.type||'STOCK')),
        sq(t.cat),sq(t.sub),num(t.cost),num(t.sell),num(t.qty),num(t.min)].join(',')+');');}
    L.push('');
  }
  if(A){
    for(i=0;i<db.invoices.length;i++){var v=db.invoices[i],sg=docSign(v);
      L.push('INSERT INTO invoices VALUES ('+[sq(v.id),sq(fmtNo(v)),sq(docWord(v)),
        sq(v.date),sq(UP(v.job||'')),sq(v.pay),sq(v.cust),r2(num(v.sub)*sg),r2(num(v.tax)*sg),
        r2(num(v.total)*sg),r2(num(v.paid)*sg),sq(v.status),sq(UP(v.savedBy||''))].join(',')+');');
      for(j=0;j<v.lines.length;j++){var l=v.lines[j],lc=lineCalc(l);
        L.push('INSERT INTO invoice_lines VALUES ('+[sq(v.id),(j+1),sq(l.item),sq(l.code),sq(l.desc),
          num(l.qty),num(l.price),num(l.cost),sq(lineVatOn(l)?'Y':'N'),r2(lc.vat*sg),
          r2(lc.total*sg)].join(',')+');');}}
    L.push('');
    for(i=0;i<db.receipts.length;i++){var g=db.receipts[i];
      L.push('INSERT INTO stock_receipts VALUES ('+[sq(g.id),sq(g.vno),sq(g.date),sq(g.supp),
        sq(g.item),sq(g.code),num(g.qty),num(g.cost),num(g.value),sq(g.note),sq(UP(g.by))].join(',')+');');}
    L.push('');
  }
  return L.join('\n');
}
function xlsName(w){return 'garage-shop-'+(w==='all'?'all':w)+'-'+stamp()+'.xls';}
$('#x_xls').onclick=function(){dlFile(xlsName('all'),xlsBook('all'),'application/vnd.ms-excel');};
$('#x_sql').onclick=function(){dlFile('garage-shop-'+stamp()+'.sql',sqlDump('all'),'text/plain');};
/* per-screen export buttons (10) */
[['inv','inv'],['cus','cus'],['cat','cat']].forEach(function(pair){
  var id=pair[0],w=pair[1];
  var bx=$('#x_xls_'+id);if(bx)bx.onclick=function(){dlFile(xlsName(w),xlsBook(w),'application/vnd.ms-excel');};
  var bs=$('#x_sql_'+id);if(bs)bs.onclick=function(){dlFile('garage-shop-'+w+'-'+stamp()+'.sql',sqlDump(w),'text/plain');};
});

/* ---- customer import / export (10) ---- */
$('#x_tmpl_cus').onclick=function(){
  dlFile('customers-template.csv',
    csvOf([['NAME','ADDRESS','TOWN','PHONE','EMAIL','VEHICLE'],
           ['MARY JANE','12 SAPRE ROAD','SAPRE TOWN','086-08998900','mary@example.com','ABC 123 GP']]),'text/csv');
};
$('#x_imp_cus').addEventListener('change',function(e){
  if(!can('cus')){say('You do not have rights to do that.','err');return;}
  var f=e.target.files[0];if(!f)return;
  var rd=new FileReader();
  rd.onload=function(){
    var rows=parseCSV(rd.result),box=$('#impout_cus');
    if(rows.length<1){box.innerHTML='<p class="msg">That file is empty.</p>';e.target.value='';return;}
    var head=rows[0].map(function(x){return UP(x).trim().replace(/_/g,' ');});
    function find(names){for(var k=0;k<head.length;k++)if(names.indexOf(head[k])>=0)return k;return -1;}
    var ni=find(['NAME','CUSTOMER','CUSTOMER NAME']),
        ai=find(['ADDRESS','ADDR','STREET']),ti=find(['TOWN','CITY','TOWN CITY','TOWN/CITY']),
        pi=find(['PHONE','TEL','TELEPHONE','MOBILE','CELL']),
        ei=find(['EMAIL','E MAIL','EMAIL ADDRESS']),
        vi=find(['VEHICLE','REG','REGISTRATION','VEHICLE REG','CAR']);
    var start=1;
    if(ni<0){ni=0;start=0;}                       /* headerless: first column is the name */
    var added=0,updated=0,bad=0,i;
    for(i=start;i<rows.length;i++){
      var r=rows[i],nm=UP(r[ni]||'').trim();
      if(!nm){bad++;continue;}
      var rec={name:nm,
        addr:ai>=0?UP(r[ai]||'').trim().slice(0,40):'',
        town:ti>=0?UP(r[ti]||'').trim().slice(0,20):'',
        phone:pi>=0?String(r[pi]||'').trim():'',
        email:ei>=0?String(r[ei]||'').trim():'',
        veh:vi>=0?UP(r[vi]||'').trim():''};
      var ex=null;
      for(var z=0;z<db.customers.length;z++) if(UP(db.customers[z].name)===nm){ex=db.customers[z];break;}
      if(ex){
        /* only fill what the file actually supplied, never blank out good data */
        if(rec.addr)ex.addr=rec.addr; if(rec.town)ex.town=rec.town;
        if(rec.phone)ex.phone=rec.phone; if(rec.email)ex.email=rec.email;
        if(rec.veh)ex.veh=rec.veh;
        updated++;
      }else{
        rec.id=uid();db.customers.push(rec);added++;
      }
    }
    save();renderCus();draw();
    box.innerHTML='<p class="okmsg">'+added+' customer(s) added'+
      (updated?', '+updated+' updated':'')+
      (bad?', '+bad+' row(s) skipped for a blank name':'')+'.</p>';
    e.target.value='';
  };
  rd.readAsText(f);
});

/* ---- category import / export ---- */
$('#x_tmpl_cat').onclick=function(){
  dlFile('categories-template.csv',
    csvOf([['CATEGORY','SUBCATEGORY'],['BRAKES','SHOES & PADS'],['BRAKES','DISCS'],
           ['LABOUR','SERVICING']]),'text/csv');
};
$('#x_csv_cat').onclick=function(){dlFile('categories-'+stamp()+'.csv',csvOf(catRows()),'text/csv');};
$('#x_imp_cat').addEventListener('change',function(e){
  if(!can('cat')){say('You do not have rights to do that.','err');return;}
  var f=e.target.files[0];if(!f)return;
  var rd=new FileReader();
  rd.onload=function(){
    var rows=parseCSV(rd.result);
    if(!rows.length){$('#impout_cat').innerHTML='<p class="msg">That file is empty.</p>';e.target.value='';return;}
    var head=rows[0].map(function(x){return UP(x).trim().replace(/_/g,' ');});
    var ci=-1,si=-1,k;
    for(k=0;k<head.length;k++){
      if(ci<0&&['CATEGORY','CAT','GROUP'].indexOf(head[k])>=0)ci=k;
      if(si<0&&['SUBCATEGORY','SUB CATEGORY','SUB-CATEGORY','SUB','SUBGROUP'].indexOf(head[k])>=0)si=k;
    }
    var start=1;
    if(ci<0){ci=0;si=rows[0].length>1?1:-1;start=0;}   /* headerless two-column file */
    var added=0,dup=0,bad=0,i;
    for(i=start;i<rows.length;i++){
      var c=UP(rows[i][ci]||'').trim(),sb=si>=0?UP(rows[i][si]||'').trim():'';
      if(!c||!sb){bad++;continue;}                     /* blanks are refused, as on screen */
      var known=false,z;
      for(z=0;z<db.cats.length;z++)
        if(UP(db.cats[z].cat).trim()===c&&UP(db.cats[z].sub).trim()===sb){known=true;break;}
      if(known){dup++;continue;}
      db.cats.push({id:uid(),cat:c,sub:sb});added++;
    }
    save();renderKat();renderInv();draw();
    $('#impout_cat').innerHTML='<p class="okmsg">'+added+' category pairing(s) added'+
      (dup?', '+dup+' already on file':'')+
      (bad?', '+bad+' row(s) skipped for a blank category or sub-category':'')+'.</p>';
    e.target.value='';
  };
  rd.readAsText(f);
});

/* ---- inventory import ---- */
$('#x_tmpl').onclick=function(){
  dlFile('inventory-template.csv',
    csvOf([['CODE','DESCRIPTION','TYPE','CATEGORY','SUBCATEGORY','COST','SELL','QTY','REORDER_LEVEL'],
           ['TR6878','BRAKE SHOES HG677','STOCK','BRAKES','SHOES & PADS','40.00','64.00','12','4'],
           ['LAB01','LABOUR - MINOR SERVICE','SERVICE','LABOUR','SERVICING','0.00','600.00','0','0']]),'text/csv');
};
/* Which character separates the columns? Judged on the heading line alone, because a
   comma inside a description must not decide it for the whole file. Excel writes ';'
   in any region whose list separator is a semicolon, and tab for "Text (Tab delimited)". */
function sniffDelim(txt){
  var line=String(txt).replace(/^\uFEFF/,'').split(/\r?\n/)[0]||'';
  var out='',best=0,cand=[',',';','\t','|'],i,n,q=false,j,ch;
  for(i=0;i<cand.length;i++){
    n=0;q=false;
    for(j=0;j<line.length;j++){
      ch=line[j];
      if(ch==='"')q=!q;
      else if(!q&&ch===cand[i])n++;
    }
    if(n>best){best=n;out=cand[i];}
  }
  return out||',';
}
function parseCSV(txt,delim){
  var rows=[],row=[],cell='',q=false,i,ch;
  txt=String(txt).replace(/^\uFEFF/,'');
  var D=delim||sniffDelim(txt);
  for(i=0;i<txt.length;i++){ch=txt[i];
    if(q){
      if(ch==='"'){ if(txt[i+1]==='"'){cell+='"';i++;} else q=false; }
      else cell+=ch;
    }else{
      if(ch==='"')q=true;
      else if(ch===D){row.push(cell);cell='';}
      else if(ch==='\n'){row.push(cell);cell='';rows.push(row);row=[];}
      else if(ch==='\r'){}
      else cell+=ch;
    }
  }
  if(cell!==''||row.length){row.push(cell);rows.push(row);}
  return rows.filter(function(r){return r.join('').trim()!=='';});
}
function colIdx(head){
  var m={},i,h;
  var want={code:['CODE','ITEM CODE','PART','PART NO','PARTNO','SKU','STOCK CODE'],
            desc:['DESCRIPTION','DESC','NAME','ITEM','ITEM DESCRIPTION'],
            cat:['CATEGORY','CAT','GROUP'],
            sub:['SUBCATEGORY','SUB CATEGORY','SUB-CATEGORY','SUB','SUBGROUP'],
            cost:['COST','COST PRICE','BUY','BUY PRICE','PURCHASE'],
            sell:['SELL','SELL PRICE','PRICE','RETAIL','SELLING PRICE'],
            qty:['QTY','QUANTITY','ON HAND','STOCK','SOH','QTY ON HAND'],
            min:['REORDER_LEVEL','REORDER LEVEL','REORDER','MIN','MINIMUM','REORDER AT'],
            type:['TYPE','ITEM TYPE','KIND']};
  for(i=0;i<head.length;i++){
    h=UP(head[i]).replace(/^\uFEFF/,'').replace(/["']/g,'')
       .replace(/[_\-.]+/g,' ').replace(/\s+/g,' ').trim();
    for(var k in want) if(want[k].indexOf(h)>=0 && m[k]===undefined) m[k]=i;
  }
  return m;
}
$('#x_imp_inv').addEventListener('change',function(e){
  if(!can('inv')){say('You do not have rights to do that.','err');return;}
  var f=e.target.files[0];if(!f)return;
  var rd=new FileReader();
  rd.onload=function(){
    var rows=parseCSV(rd.result);
    if(rows.length<2){$('#impout').innerHTML='<p class="msg">That file has no data rows.</p>';return;}
    var map=colIdx(rows[0]);
    if(map.code===undefined||map.desc===undefined){
      $('#impout').innerHTML='<p class="msg">Could not find a CODE and DESCRIPTION column. '+
        'Found: '+esc(rows[0].join(', '))+'. Download the template to see the expected headings.</p>';
      e.target.value='';return;
    }
    var add=[],upd=[],bad=[],seen={},i;
    for(i=1;i<rows.length;i++){
      var r=rows[i];
      var code=UP(r[map.code]||'').trim(), desc=UP(r[map.desc]||'').trim();
      if(!code){bad.push([i+1,'no code']);continue;}
      if(seen[code]){bad.push([i+1,code+' appears more than once in the file']);continue;}
      seen[code]=1;
      var rec={code:code,desc:desc,
        cat:UP(map.cat!==undefined?r[map.cat]:'').trim(),
        sub:UP(map.sub!==undefined?r[map.sub]:'').trim(),
        cost:map.cost!==undefined?r2(String(r[map.cost]).replace(/[^0-9.\-]/g,'')):0,
        sell:map.sell!==undefined?r2(String(r[map.sell]).replace(/[^0-9.\-]/g,'')):0,
        qty:map.qty!==undefined?num(String(r[map.qty]).replace(/[^0-9.\-]/g,'')):0,
        min:map.min!==undefined?num(String(r[map.min]).replace(/[^0-9.\-]/g,'')):0,
        type:/^(SERVICE|LABOUR|LAB)/.test(UP(map.type!==undefined?r[map.type]:'').trim())
             ||/^LAB/.test(code) ? 'SERVICE':'STOCK'};
      if(rec.type==='SERVICE'){rec.qty=0;rec.min=0;}
      if(itemByCode(code))upd.push(rec);else add.push(rec);
    }
    pendingImport={add:add,upd:upd};
    var h='<div class="impbox"><b>Ready to import from '+esc(f.name)+'</b>'+
      '<div class="muted">'+add.length+' new item(s) · '+upd.length+' existing item(s) will be updated'+
      (bad.length?' · '+bad.length+' row(s) skipped':'')+'</div>';
    if(bad.length){h+='<div class="msg">Skipped: '+bad.slice(0,6).map(function(b){
      return 'row '+b[0]+' ('+esc(b[1])+')';}).join(', ')+(bad.length>6?'…':'')+'</div>';}
    var prev=add.concat(upd).slice(0,8);
    h+='<table class="data" style="margin-top:8px"><tr><th>Code</th><th>Description</th><th>Category</th><th>Sub</th>'+
       '<th class="n">Cost</th><th class="n">Sell</th><th class="n">Qty</th><th class="n">Reorder</th><th></th></tr>';
    for(i=0;i<prev.length;i++){var p=prev[i];
      h+='<tr><td>'+esc(p.code)+'</td><td>'+esc(p.desc)+'</td><td>'+esc(p.cat)+'</td><td>'+esc(p.sub)+'</td>'+
        '<td class="n">'+plain(p.cost)+'</td><td class="n">'+plain(p.sell)+'</td>'+
        '<td class="n">'+plain(p.qty)+'</td><td class="n">'+plain(p.min)+'</td>'+
        '<td>'+(itemByCode(p.code)?'update':'new')+'</td></tr>';}
    h+='</table>';
    if(add.concat(upd).length>8) h+='<p class="muted">…and '+(add.concat(upd).length-8)+' more.</p>';
    /* 8. append to what is on file, or replace the table outright */
    h+='<div class="impmode"><div class="iolbl">How should this file be applied?</div>'+
      '<label class="chk"><input type="radio" name="impmode" id="imp_append" value="append" checked> '+
        '<b>Append &amp; update</b> \u2014 add the new codes, refresh the ones already on file</label>'+
      '<label class="chk"><input type="radio" name="impmode" id="imp_over" value="over"> '+
        '<b>Overwrite the table</b> \u2014 replace inventory with just this file'+
        (usedCount()?' <span class="warn2">(items used on saved invoices are kept)</span>':'')+'</label>'+
      '</div>';
    h+='<div class="row" style="margin-top:10px">'+
       '<div class="nogrow"><label class="chk"><input type="checkbox" id="imp_qty" checked> Also update quantity on hand</label></div>'+
       '<div class="nogrow"><button class="btn pri" id="imp_go">Import now</button></div>'+
       '<div class="nogrow"><button class="btn sec" id="imp_no">Cancel</button></div></div></div>';
    $('#impout').innerHTML=h;
    $('#imp_no').onclick=function(){pendingImport=null;$('#impout').innerHTML='';};
    $('#imp_go').onclick=doImport;
    e.target.value='';
  };
  rd.readAsText(f);
});
var pendingImport=null;
/* how many inventory items are referenced by a saved document? those are never dropped */
function usedCount(){
  var used={},i,j;
  for(i=0;i<db.invoices.length;i++)
    for(j=0;j<db.invoices[i].lines.length;j++)
      if(db.invoices[i].lines[j].item)used[db.invoices[i].lines[j].item]=1;
  var n=0;for(var k in used)n++;
  return n;
}
function impMode(){
  /* read the radio directly - a ":checked" selector is not worth relying on */
  return ($('#imp_over')&&$('#imp_over').checked)?'over':'append';
}
function doImport(){
  if(!pendingImport)return;
  notFresh();                     /* a real catalogue - no longer a bare install */
  var doQty=$('#imp_qty')?$('#imp_qty').checked:true;
  if(impMode()==='over'){
    ask('Replace the whole inventory with this file?\n'+
        'Codes in the file are kept or updated, everything else is removed \u2014 except items '+
        'that appear on a saved document, which are always kept.',
      function(){runImport(doQty,true);},{yes:'Replace inventory',danger:true});
    return;
  }
  runImport(doQty,false);
}
function runImport(doQty,over){
  var a2=pendingImport.add,u2=pendingImport.upd,i,newCats=0,dropped=0;
  if(over){
    /* keep anything the file mentions, plus anything a saved document depends on */
    var keep={},j,k2;
    for(i=0;i<db.invoices.length;i++)
      for(j=0;j<db.invoices[i].lines.length;j++)
        if(db.invoices[i].lines[j].item)keep[db.invoices[i].lines[j].item]=1;
    var infile={};
    for(i=0;i<u2.length;i++)infile[u2[i].code]=1;
    var before=db.items.length;
    var removed=db.items.filter(function(it){return !(infile[UP(it.code)]||keep[it.id]);});
    db.items=db.items.filter(function(it){
      return infile[UP(it.code)]||keep[it.id];
    });
    dropped=before-db.items.length;
    if(removed.length&&window.CLOUD&&CLOUD.on&&CLOUD.on())
      CLOUD.pushDeleted('items',removed).catch(function(){});
  }
  for(i=0;i<a2.length;i++){var r=a2[i];
    db.items.push({id:uid(),code:r.code,desc:r.desc,cat:r.cat,sub:r.sub,
      type:r.type||'STOCK',cost:r.cost,sell:r.sell,qty:r.qty,min:r.min});}
  for(i=0;i<u2.length;i++){var r2r=u2[i],it=itemByCode(r2r.code);
    if(!it)continue;
    it.desc=r2r.desc||it.desc;
    if(r2r.cat)it.cat=r2r.cat;
    if(r2r.sub)it.sub=r2r.sub;
    if(r2r.cost)it.cost=r2r.cost;
    if(r2r.sell)it.sell=r2r.sell;
    if(r2r.min)it.min=r2r.min;
    if(r2r.type)it.type=r2r.type;
    if(doQty&&UP(it.type||'STOCK')!=='SERVICE')it.qty=r2r.qty;}
  /* register any category pairings the file introduced */
  var all=a2.concat(u2);
  for(i=0;i<all.length;i++){var c=all[i].cat,s=all[i].sub;
    if(!c)continue;
    var known=false,z;
    for(z=0;z<db.cats.length;z++) if(UP(db.cats[z].cat)===c&&UP(db.cats[z].sub)===s){known=true;break;}
    if(!known){db.cats.push({id:uid(),cat:c,sub:s});newCats++;}}
  save();
  var msg=a2.length+' item(s) added, '+u2.length+' updated'+
    (dropped?', '+dropped+' removed':'')+
    (newCats?', '+newCats+' new category pairing(s)':'')+'.';
  pendingImport=null;
  $('#impout').innerHTML='<p class="okmsg">'+esc(msg)+'</p>';
  renderInv();renderKat();draw();
}


/* ---------------- 11/12. data files on disk ----------------
   A browser cannot open a database on its own, but Chrome and Edge can be granted
   a real folder. Once you pick one, every save writes garage-shop.json (the live
   books), garage-shop.sql and garage-shop.xls beside it, so the data lives in your
   own files rather than only in the browser. The browser copy is still written as
   an instant-recovery cache. Firefox and Safari have no such API - there the
   buttons explain that and the manual exports remain. */
var FSDIR=null,FSNAME='',fsBusy=false,fsDirty=false;
function fsOK(){return typeof window!=='undefined'&&typeof window.showDirectoryPicker==='function';}
var IDB_K='gs_dirhandle';
function idb(cb){
  if(!window.indexedDB){cb(null);return;}
  var rq=indexedDB.open('garageshop',1);
  rq.onupgradeneeded=function(){rq.result.createObjectStore('kv');};
  rq.onsuccess=function(){cb(rq.result);};
  rq.onerror=function(){cb(null);};
}
function fsRemember(h){
  idb(function(d){ if(!d)return;
    try{d.transaction('kv','readwrite').objectStore('kv').put(h,IDB_K);}catch(e){} });
}
function fsForget(){
  idb(function(d){ if(!d)return;
    try{d.transaction('kv','readwrite').objectStore('kv').delete(IDB_K);}catch(e){} });
}
function fsRestore(){
  if(!fsOK())return;
  idb(function(d){
    if(!d)return;
    var rq;
    try{rq=d.transaction('kv','readonly').objectStore('kv').get(IDB_K);}catch(e){return;}
    rq.onsuccess=function(){
      var h=rq.result;if(!h)return;
      h.queryPermission({mode:'readwrite'}).then(function(p){
        if(p==='granted'){FSDIR=h;FSNAME=h.name;fsState();}
        else{FSNAME=h.name;FSDIR=null;fsState('reconnect',h);}
      }).catch(function(){});
    };
  });
}
function fsState(mode,handle){
  var el=$('#fs_state');if(!el)return;
  if(!fsOK()){
    el.innerHTML='This browser cannot write to a folder. <b>Chrome</b> or <b>Edge</b> can. '+
      'Your data is safe in this browser meanwhile &mdash; use the export buttons to take copies.';
    ['#fs_pick','#fs_now','#fs_load','#fs_off','#fs_auto'].forEach(function(q){
      var b=$(q);if(b)b.disabled=true;});
    return;
  }
  if(FSDIR){
    el.innerHTML='Writing to folder <b>'+esc(FSNAME)+'</b> &mdash; garage-shop.json, .sql and .xls are kept up to date there.';
  }else if(mode==='reconnect'){
    el.innerHTML='Folder <b>'+esc(esc(FSNAME))+'</b> was used before. Press <b>Choose a data folder</b> and pick it again to reconnect (browsers ask each session).';
  }else{
    el.innerHTML='Not connected. Your data is in this browser only. Pick a folder to keep real files on your PC.';
  }
}
function fsWrite(name,text,type){
  return FSDIR.getFileHandle(name,{create:true}).then(function(fh){
    return fh.createWritable();
  }).then(function(w){
    return w.write(new Blob([text],{type:type||'text/plain'})).then(function(){return w.close();});
  });
}
function fsSaveAll(quiet){
  if(!FSDIR)return Promise.resolve(false);
  if(fsBusy){fsDirty=true;return Promise.resolve(false);}
  fsBusy=true;
  var payload=JSON.stringify({app:'garage-shop',version:13,saved:new Date().toISOString(),db:db},null,1);
  return fsWrite('garage-shop.json',payload,'application/json')
    .then(function(){return fsWrite('garage-shop.sql',sqlDump('all'),'text/plain');})
    .then(function(){return fsWrite('garage-shop.xls',xlsBook('all'),'application/vnd.ms-excel');})
    .then(function(){
      fsBusy=false;
      if(!quiet)fsMsg('Files written to '+FSNAME+'.','ok');
      if(fsDirty){fsDirty=false;fsSaveAll(true);}
      return true;
    })
    .catch(function(err){
      fsBusy=false;
      fsMsg('Could not write to the folder: '+(err&&err.message?err.message:err)+
            '  Your data is still safe in this browser.','err');
      return false;
    });
}
function fsMsg(t,k){
  var el=$('#fs_msg');if(!el)return;
  el.textContent=t;el.className='msg '+(k||'');
  setTimeout(function(){if(el.textContent===t)el.textContent='';},6000);
}
/* ---------------- 9. backups ----------------
   One button, three destinations. The download always works; the folder options
   need Chrome or Edge. A backup is a dated copy, never overwritten. */
function backupName(){
  var d=new Date(),p=function(n){return (n<10?'0':'')+n;};
  return 'garage-shop-backup-'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+
         '-'+p(d.getHours())+p(d.getMinutes())+'.json';
}
function backupPayload(){
  return JSON.stringify({app:'garage-shop',version:11,
    saved:new Date().toISOString(),db:db},null,1);
}
function backupDownload(){
  dlFile(backupName(),backupPayload(),'application/json');
  fsMsg('Backup downloaded to your Downloads folder.','ok');
}
function backupToDir(h,label){
  var nm=backupName();
  return h.getFileHandle(nm,{create:true})
    .then(function(fh){return fh.createWritable();})
    .then(function(w){return w.write(new Blob([backupPayload()],{type:'application/json'}))
      .then(function(){return w.close();});})
    .then(function(){fsMsg('Backup written to '+label+' as '+nm+'.','ok');})
    .catch(function(e){fsMsg('Could not write the backup: '+(e&&e.message?e.message:e),'err');});
}
function backupElsewhere(){
  if(!fsOK()){backupDownload();return;}
  window.showDirectoryPicker({mode:'readwrite'}).then(function(h){
    return h.requestPermission({mode:'readwrite'}).then(function(p){
      if(p!=='granted'){fsMsg('Permission was not granted.','err');return;}
      return backupToDir(h,h.name);
    });
  }).catch(function(e){if(e&&e.name!=='AbortError')fsMsg(String(e.message||e),'err');});
}
/* The chooser is drawn inside the Data file card, because the notice bar lives on
   the till screen and would not be visible from Settings. */
if($('#fs_backup')) $('#fs_backup').onclick=function(){
  var box=$('#fs_choose');if(!box)return;
  if(!box.hidden){box.hidden=true;return;}
  var opts=[];
  if(FSDIR)opts.push({t:'Into the data folder ('+FSNAME+')',f:function(){backupToDir(FSDIR,FSNAME);}});
  if(fsOK())opts.push({t:'Choose another folder...',f:backupElsewhere});
  opts.push({t:'Download a file',f:backupDownload});
  box.innerHTML='<div class="chq">Where should this backup go?</div>';
  opts.forEach(function(o,i){
    var b=document.createElement('button');
    b.className='btn '+(i===0?'pri':'sec')+' sm';
    b.textContent=o.t;
    b.onclick=function(){box.hidden=true;o.f();};
    box.appendChild(b);
  });
  var c=document.createElement('button');
  c.className='btn sm';c.textContent='Cancel';
  c.onclick=function(){box.hidden=true;};
  box.appendChild(c);
  box.hidden=false;
};
/* ---------------- 4. panels the user can drag wider or narrower ----------------
   Width only: the height of every panel already follows its content. The width is kept
   in a CSS variable so the grid picks it up, and remembered per browser. */
var PANELS={
  pos:{grip:'#pos_grip',v:'--railw',cfg:'railw',def:232,min:150,max:520,grow:-1},
  rep:{grip:'#rep_grip',v:'--repw', cfg:'repw', def:230,min:150,max:480,grow:1}
};
function panelW(k){
  var p=PANELS[k],w=num(db.cfg&&db.cfg[p.cfg]);
  return w>=p.min&&w<=p.max?w:p.def;
}
function applyPanels(){
  var k;
  for(k in PANELS){
    var p=PANELS[k];
    document.body.style.setProperty(p.v,panelW(k)+'px');
  }
}
function wirePanels(){
  var k;
  for(k in PANELS)(function(key){
    var p=PANELS[key],g=$(p.grip);
    if(!g||g._wired)return;
    g._wired=1;
    g.onmousedown=function(ev){
      if(ev.preventDefault)ev.preventDefault();
      var x0=ev.clientX,w0=panelW(key);
      document.body.classList.add('colsizing');
      function mv(e2){
        /* the rail sits to the RIGHT of its handle, so dragging left widens it */
        var d=(e2.clientX-x0)*(p.grow<0?-1:1);
        var w=Math.max(p.min,Math.min(p.max,w0+d));
        db.cfg[p.cfg]=w;
        document.body.style.setProperty(p.v,w+'px');
      }
      function up(){
        document.removeEventListener('mousemove',mv);
        document.removeEventListener('mouseup',up);
        document.body.classList.remove('colsizing');save();
      }
      document.addEventListener('mousemove',mv);
      document.addEventListener('mouseup',up);
    };
    g.ondblclick=function(){
      db.cfg[p.cfg]=PANELS[key].def;save();applyPanels();
    };
  })(k);
}
if($('#s_panelreset')) $('#s_panelreset').onclick=function(){
  var k;for(k in PANELS)db.cfg[PANELS[k].cfg]=PANELS[k].def;
  save();applyPanels();say('Panel widths reset.','ok');
};

/* ---------------- 6. settings sub-tabs ---------------- */
function setPane(k){
  $$('#settabs .stab').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-sp')===k);});
  $$('.setpane').forEach(function(p){p.classList.toggle('on',p.getAttribute('data-sp')===k);});
  db.cfg.setpane=k;save();
}
$$('#settabs .stab').forEach(function(b){
  b.onclick=function(){setPane(b.getAttribute('data-sp'));};
});
/* ---------------- 9. start fresh ----------------
   Deleting the .json file on disk does nothing on its own, because the working copy of
   the books lives in this browser's own storage. These buttons empty that copy. */
function wipeDocs(){
  var oldInv=db.invoices.slice(),oldJobs=db.jobs.slice(),oldRec=db.receipts.slice();
  db.invoices=[];db.jobs=[];db.receipts=[];db.locks={};
  db.cfg.nextno=1;db.cfg.cnext=1;db.cfg.qnext=1;db.cfg.jnext=1;
  idx=-1;cur=blank();resetDraft();
  save();
  draw();renderInv();renderCus();renderRep();renderJobs();fillSettings();
  say('All documents cleared. Numbering starts again at 1.','ok');
  /* tell the cloud too, or the next sync brings every one of these straight
     back. Best-effort: local wipe already happened and does not wait on this. */
  if(window.CLOUD&&CLOUD.on&&CLOUD.on()){
    Promise.all([
      CLOUD.pushDeleted('invoices',oldInv.filter(function(v){return v.no!=null;})),
      CLOUD.pushDeleted('jobs',oldJobs),
      CLOUD.pushDeleted('receipts',oldRec)
    ]).catch(function(){say('Cleared locally, but the cloud copy could not be reached - it may come back on the next sync. Try again once you are online.','err');});
  }
}
function wipeAll(){
  var users=db.users,cfg=db.cfg;
  var oldInv=db.invoices.slice(),oldJobs=db.jobs.slice(),oldRec=db.receipts.slice(),
      oldItems=db.items.slice(),oldCust=db.customers.slice(),oldCats=db.cats.slice();
  db.invoices=[];db.jobs=[];db.receipts=[];db.locks={};
  db.items=[];db.customers=[];db.cats=[];
  cfg.nextno=1;cfg.cnext=1;cfg.qnext=1;cfg.jnext=1;
  db.users=users;db.cfg=cfg;
  /* a document needs somebody to bill, so keep one walk-in customer */
  db.customers=[{id:uid(),name:'CASH SALE',phone:'',email:'',addr:'',town:'',veh:''}];
  idx=-1;cur=blank();resetDraft();
  save();
  draw();renderInv();renderCus();renderKat();renderRep();renderJobs();fillSettings();
  say('Every table is empty. Your users and settings were kept.','ok');
  /* same as above - tell the cloud these are gone, not just cleared here */
  if(window.CLOUD&&CLOUD.on&&CLOUD.on()){
    Promise.all([
      CLOUD.pushDeleted('invoices',oldInv.filter(function(v){return v.no!=null;})),
      CLOUD.pushDeleted('jobs',oldJobs),
      CLOUD.pushDeleted('receipts',oldRec),
      CLOUD.pushDeleted('items',oldItems),
      CLOUD.pushDeleted('customers',oldCust),
      CLOUD.pushDeleted('cats',oldCats)
    ]).catch(function(){say('Cleared locally, but the cloud copy could not be reached - it may come back on the next sync. Try again once you are online.','err');});
  }
}
if($('#s_wipe_docs')) $('#s_wipe_docs').onclick=function(){
  if(!can('set')){say('You do not have rights to do that.','err');return;}
  ask('Clear every invoice, credit note, quotation, job card and stock receipt?\n'+
      'Inventory, customers and settings are kept. This cannot be undone.',
    wipeDocs,{yes:'Clear documents',danger:true,title:'START FRESH'});
};
if($('#s_wipe_all')) $('#s_wipe_all').onclick=function(){
  if(!can('set')){say('You do not have rights to do that.','err');return;}
  ask('Empty every table \u2014 documents, inventory, customers and categories?\n'+
      'Only your users, PINs and settings are kept. This cannot be undone.',
    function(){
      ask('Last check. Everything except your users and settings will be gone.',
        wipeAll,{yes:'Yes, empty everything',danger:true,title:'ARE YOU SURE?'});
    },{yes:'Continue',danger:true,title:'START FRESH'});
};
if($('#s_demo')) $('#s_demo').onclick=function(){
  if(!can('set')){say('You do not have rights to do that.','err');return;}
  ask('Load the demo inventory and customers again?\nAnything with the same code is left alone.',
    function(){
      var d=seed(),n=0,i;
      for(i=0;i<d.items.length;i++) if(!itemByCode(d.items[i].code)){
        db.items.push(JSON.parse(JSON.stringify(d.items[i])));n++;}
      for(i=0;i<d.cats.length;i++){
        var f=false,z;
        for(z=0;z<db.cats.length;z++)
          if(UP(db.cats[z].cat)===UP(d.cats[i].cat)&&UP(db.cats[z].sub)===UP(d.cats[i].sub))f=true;
        if(!f)db.cats.push(JSON.parse(JSON.stringify(d.cats[i])));
      }
      save();renderInv();renderKat();draw();
      say(n+' demo item(s) put back.','ok');
    },{yes:'Load demo data'});
};
/* ---------------- 11. cloud controls ---------------- */
function cmsg(t,k){var el=$('#cl_msg');if(el){el.textContent=t||'';el.className='msg '+(k||'');}}
/* The project URL and key are shop-wide and travel with the books. The till number
   and the cloud sign-in belong to THIS PC, so signing in as another user no longer
   turns till 1 into till 2, and the two tills keep their own document numbers. */
function fillCloud(){
  if(!window.CLOUD)return;
  var c=CLOUD.cfg(),d=CLOUD.dev();
  if($('#cl_url'))$('#cl_url').value=c.url||'';
  if($('#cl_key'))$('#cl_key').value=c.key||'';
  if($('#cl_email'))$('#cl_email').value=d.email||'';
  if($('#cl_till'))$('#cl_till').value=String(d.till||1);
  if($('#cl_on'))$('#cl_on').checked=!!c.on;
  CLOUD.paint();
}
function readCloud(){
  if(!window.CLOUD)return null;
  var c=CLOUD.cfg();
  c.url=($('#cl_url').value||'').trim();
  c.key=($('#cl_key').value||'').trim();
  c.on=$('#cl_on').checked?1:0;
  CLOUD.setDev({
    email:($('#cl_email').value||'').trim(),
    till:($('#cl_till').value==='2')?2:1
  });
  save();
  return {url:c.url,key:c.key,on:c.on,email:CLOUD.dev().email,till:CLOUD.till()};
}
if($('#cl_on')) $('#cl_on').onclick=function(){
  var c=readCloud();
  if(c.on){CLOUD.alignSeries();CLOUD.seedFP();}
  CLOUD.paint();
  cmsg(c.on?'Cloud switched on for this till.':'Cloud switched off. The till carries on as normal.','ok');
};
['#cl_url','#cl_key','#cl_email','#cl_till'].forEach(function(id){
  var el=$(id);if(el)el.addEventListener('change',function(){readCloud();CLOUD.paint();});
});
if($('#cl_signin')) $('#cl_signin').onclick=function(){
  if(!window.CLOUD){cmsg('cloud.js is not loaded.','err');return;}
  var c=readCloud(),pw=$('#cl_pass').value;
  if(!c.url||!c.key){cmsg('Fill in the project URL and the publishable key first.','err');return;}
  if(!c.email||!pw){cmsg('Enter the email and password for this till.','err');return;}
  cmsg('Signing in\u2026');
  CLOUD.signIn(c.email,pw).then(function(){
    $('#cl_pass').value='';
    CLOUD.cfg().on=1;if($('#cl_on'))$('#cl_on').checked=true;
    CLOUD.alignSeries();CLOUD.seedFP();save();
    cmsg('Connected. Sending everything up for the first time\u2026','ok');
    return CLOUD.sync(true);
  }).then(function(){
    if(window.CLOUD)cmsg('Connected and up to date. This is till '+CLOUD.till()+'.','ok');
  }).catch(function(e){
    cmsg('Could not connect: '+CLOUD.readErr(e&&e.message||e),'err');
  });
};
if($('#cl_sync')) $('#cl_sync').onclick=function(){
  if(!window.CLOUD||!CLOUD.on()){cmsg('Switch the cloud on first.','err');return;}
  cmsg('Syncing\u2026');
  CLOUD.sync(true).then(function(){
    var st=CLOUD.state();
    cmsg(st.err?('Sync failed: '+CLOUD.readErr(st.err)):
      ('Up to date \u2014 nothing waiting. This PC is till '+CLOUD.till()+'.'),
      st.err?'err':'ok');
  });
};
if($('#cl_forget')) $('#cl_forget').onclick=function(){
  ask('Forget this cloud connection?\nThe books on this PC are not touched.',function(){
    db.cfg.cloud={url:'',key:'',on:0};
    db.outbox=[];db.dirty={};
    CLOUD.setDev({email:'',rt:'',at:'',till:CLOUD.till()});
    save();fillCloud();CLOUD.paint();cmsg('Connection forgotten. This PC is still till '+CLOUD.till()+'.','ok');
  },{yes:'Forget it',danger:true});
};
if($('#cl_resend')) $('#cl_resend').onclick=function(){
  if(!window.CLOUD||!CLOUD.on()){cmsg('Switch the cloud on first.','err');return;}
  ask('Send every record on this PC up to the cloud again?\n'+
      'Nothing is deleted \u2014 matching rows are simply written over, so this is the fix '+
      'if a till looks out of step.',function(){
    CLOUD.markAllDirty();save();cmsg('Sending '+CLOUD.pending()+' record(s)\u2026');
    CLOUD.sync(true).then(function(){
      var st=CLOUD.state();
      cmsg(st.err?('Sync failed: '+CLOUD.readErr(st.err)):'All records sent.',st.err?'err':'ok');
    });
  },{yes:'Send everything'});
};
if($('#cl_check')) $('#cl_check').onclick=function(){
  if(!window.CLOUD||!CLOUD.on()){cmsg('Switch the cloud on first.','err');return;}
  cmsg('Counting both sides\u2026');
  CLOUD.healthCheck().then(function(h){
    cmsg(h.words,h.short>0?'err':'ok');
  }).catch(function(e){cmsg('Could not check: '+CLOUD.readErr(e&&e.message||e),'err');});
};
if($('#cl_refetch')) $('#cl_refetch').onclick=function(){
  if(!window.CLOUD||!CLOUD.on()){cmsg('Switch the cloud on first.','err');return;}
  ask('Fetch the whole set of books down from the cloud again?\n'+
      'Anything missing on this till is added. Nothing is removed and nothing is sent up, '+
      'so this is the safe thing to press if a till looks short of stock lines.',function(){
    cmsg('Fetching \u2014 a big catalogue takes a few seconds\u2026');
    CLOUD.refetchAll().then(function(h){
      renderInv();renderCus();draw();
      cmsg(h.words,h.short>0?'err':'ok');
    }).catch(function(e){
      cmsg('Could not fetch: '+CLOUD.readErr(e&&e.message||e),'err');
    });
  },{yes:'Fetch it all'});
};
if($('#cl_rematch')) $('#cl_rematch').onclick=function(){
  if(!window.CLOUD||!CLOUD.on()){cmsg('Switch the cloud on first.','err');return;}
  ask('Match this till\u2019s stock items to the ones already in the cloud?\n'+
      'Parts are matched on their CODE. Where the same code exists on both sides under '+
      'different references, they are joined into one and every sale, movement and receipt '+
      'is pointed at the joined part.\n'+
      'If this till holds two rows with one code between them, they are merged and their '+
      'on-hand figures added together \u2014 you will be told which codes those were.',
    function(){
      cmsg('Matching\u2026');
      CLOUD.reconcile().then(function(r){
        var t=CLOUD.reconWords();
        cmsg(t||'Nothing needed matching \u2014 this till already agrees with the cloud.','ok');
        renderInv();draw();
        return CLOUD.sync(true);
      }).catch(function(e){
        cmsg('Could not match: '+CLOUD.readErr(e&&e.message||e),'err');
      });
    },{yes:'Match them up'});
};
if($('#cl_schema')) $('#cl_schema').onclick=function(){
  var box=$('#cl_sql');if(!box)return;
  box.hidden=!box.hidden;
  if(box.hidden){box.innerHTML='';return;}
  box.innerHTML='<p class="note">Open your Supabase project, go to <b>SQL Editor &rarr; New query</b>, '+
    'paste in the file <b>schema.sql</b> that came with the app, and press RUN. Then add one user '+
    'per till under <b>Authentication &rarr; Users</b>.</p>'+
    '<div class="btnrow"><button class="btn sec sm" id="cl_dl">Download schema.sql</button></div>';
  if($('#cl_dl'))$('#cl_dl').onclick=function(){
    if(typeof CLOUDSQL==='string'&&CLOUDSQL)
      dlFile('schema.sql',CLOUDSQL,'text/plain');
    else cmsg('Use the schema.sql file in the app folder.','err');
  };
};
if($('#s_gridreset')) $('#s_gridreset').onclick=function(){resetGrids();};
if($('#s_colreset')) $('#s_colreset').onclick=function(){resetColWidths();};
if($('#fs_pick')) $('#fs_pick').onclick=function(){
  if(!fsOK())return;
  window.showDirectoryPicker({mode:'readwrite'}).then(function(h){
    return h.requestPermission({mode:'readwrite'}).then(function(p){
      if(p!=='granted'){fsMsg('Permission was not granted.','err');return;}
      FSDIR=h;FSNAME=h.name;fsRemember(h);fsState();
      return fsSaveAll().then(function(){fsMsg('Connected to '+h.name+' and files written.','ok');});
    });
  }).catch(function(e){ if(e&&e.name!=='AbortError')fsMsg(String(e.message||e),'err'); });
};
if($('#fs_now')) $('#fs_now').onclick=function(){
  if(!FSDIR){fsMsg('Pick a folder first.','err');return;}
  fsSaveAll();
};
if($('#fs_off')) $('#fs_off').onclick=function(){
  FSDIR=null;FSNAME='';fsForget();fsState();fsMsg('Stopped. The browser copy is still there.','ok');
};
if($('#fs_load')) $('#fs_load').onclick=function(){
  if(!FSDIR){fsMsg('Pick a folder first.','err');return;}
  askNotice('Load garage-shop.json from '+FSNAME+'? Everything currently in this browser is replaced.',
    function(){
      FSDIR.getFileHandle('garage-shop.json').then(function(fh){return fh.getFile();})
        .then(function(f){return f.text();})
        .then(function(txt){
          var o=JSON.parse(txt);var nd=o&&o.db?o.db:o;
          if(!nd||!nd.items){fsMsg('That file does not look like a Garage Shop backup.','err');return;}
          db=nd;save();idx=-1;cur=blank();
          fillSettings();draw();renderInv();renderCus();renderKat();renderRep();
          fsMsg('Loaded from '+FSNAME+'.','ok');
        })
        .catch(function(e){fsMsg('Could not read garage-shop.json: '+(e.message||e),'err');});
    },'Yes, load it');
};
if($('#fs_auto')) $('#fs_auto').onchange=function(){
  db.cfg.fsauto=$('#fs_auto').checked?1:0;save();
};


/* ---------------- 8. job cards ----------------
   A job card is the workshop's record of a vehicle in for repair. It exists
   before there is anything to bill, carries the vehicle details and what is wrong,
   and is turned into an invoice in one press when the work is done. */
var JSTATUS=['BOOKED','IN PROGRESS','AWAITING PARTS','READY','INVOICED'];
var editJob=null;
function jobsAll(){db.jobs=db.jobs||[];return db.jobs;}
function jobNoNext(){return 'JC'+padNo(num(db.cfg.jnext)||1,5);}
function jobById(id){var a=jobsAll();for(var i=0;i<a.length;i++)if(a[i].id===id)return a[i];return null;}
function jobByNo(no){var a=jobsAll(),n=UP(no||'');for(var i=0;i<a.length;i++)if(UP(a[i].no)===n)return a[i];return null;}
/* what has been billed against a card, read straight off the invoices */
function jobBilled(no){
  var out={docs:[],total:0,labour:0,parts:0},n=UP(no||''),i,j;
  if(!n)return out;
  for(i=0;i<db.invoices.length;i++){
    var v=db.invoices[i];
    if(UP(v.job||'')!==n||isQuote(v))continue;
    var sg=docSign(v);out.docs.push(v);out.total+=num(v.total)*sg;
    for(j=0;j<v.lines.length;j++){
      var l=v.lines[j],t=lineCalc(l).total*sg;
      if(l.item&&isService(l.item))out.labour+=t;else out.parts+=t;
    }
  }
  return out;
}
function jmsg(t,k){
  var el=$('#j_msg');if(!el)return;
  el.textContent=t;el.className='msg '+(k||'');
  setTimeout(function(){if(el.textContent===t)el.textContent='';},5000);
}
function renderJobs(){
  var box=$('#joblist');if(!box)return;
  var f=$('#j_filter')?$('#j_filter').value:'open';
  var q=UP($('#j_find')?$('#j_find').value:'').trim(),m=buildMatcher(q);
  var a=jobsAll().slice().sort(function(x,y){
    return String(y.no).localeCompare(String(x.no));});
  var rows='',n=0,i;
  jobShown=[];
  jobFilterLabel=(f==='open'?'OPEN JOBS':(f==='all'?'ALL JOBS':UP(f)))+
    (q?' \u2014 matching "'+q+'"':'');
  for(i=0;i<a.length;i++){
    var j=a[i],c=custById(j.cust);
    if(f==='open'&&UP(j.status)==='INVOICED')continue;
    if(f!=='open'&&f!=='all'&&UP(j.status)!==f)continue;
    if(m&&!m(UP([j.no,c?c.name:'',j.veh,j.reg,j.fault,j.diag].join(' '))))continue;
    var b=jobBilled(j.no);
    n++;
    jobShown.push([j.no,j.date,j.status,c?c.name:'',UP(j.veh||''),UP(j.reg||''),
      num(j.odo)||'',j.fault||'',j.diag||'',b.total?plain(b.total):'',
      b.docs.map(function(v){return fmtNo(v);}).join(' ')]);
    rows+='<tr><td><b>'+esc(j.no)+'</b></td><td>'+esc(j.date)+'</td>'+
      '<td><span class="jst s'+esc(UP(j.status).replace(/[^A-Z]/g,''))+'">'+esc(j.status)+'</span></td>'+
      '<td>'+esc(c?c.name:'')+'</td>'+
      '<td>'+esc(UP(j.veh||''))+(j.reg?' <span class="muted">'+esc(UP(j.reg))+'</span>':'')+'</td>'+
      '<td>'+esc(j.fault||'')+'</td>'+
      '<td class="n">'+(b.total?plain(b.total):'&mdash;')+'</td>'+
      '<td>'+(b.docs.length?b.docs.map(function(v){return esc(fmtNo(v));}).join(', '):'&mdash;')+'</td>'+
      '<td class="act"><button class="act2" data-jedit="'+j.id+'">Open</button>'+
      (UP(j.status)==='INVOICED'?'':'<button class="act2" data-jbill="'+j.id+'">Invoice</button>')+
      '</td></tr>';
  }
  box.innerHTML=n
    ? '<table class="data"><thead><tr><th>Job no</th><th>Date in</th><th>Status</th><th>Customer</th>'+
      '<th>Vehicle</th><th>Reported fault</th><th class="n">Billed</th><th>Invoice</th><th class="act">&nbsp;</th>'+
      '</tr></thead><tbody>'+rows+'</tbody></table>'
    : '<p class="muted">No job cards to show. Press <b>New job card</b> when a vehicle comes in.</p>';
  wireGrid('#joblist table.data','jobs');            /* 3. resizable columns */
  $$('#joblist [data-jedit]').forEach(function(el){
    el.onclick=function(){openJob(el.getAttribute('data-jedit'));};});
  $$('#joblist [data-jbill]').forEach(function(el){
    el.onclick=function(){billJob(el.getAttribute('data-jbill'));};});
}
/* 4. print or export the job list exactly as it is filtered on screen */
var jobShown=[],jobFilterLabel='';
var JOBHEAD=['Job no','Date in','Status','Customer','Vehicle','Reg','Odometer',
  'Reported fault','Work done','Billed','Invoice'];
function jobListHTML(){
  var i,j,h='<table><thead><tr>';
  for(i=0;i<JOBHEAD.length;i++)h+='<th>'+esc(JOBHEAD[i])+'</th>';
  h+='</tr></thead><tbody>';
  for(i=0;i<jobShown.length;i++){h+='<tr>';
    for(j=0;j<jobShown[i].length;j++)h+='<td>'+esc(jobShown[i][j])+'</td>';
    h+='</tr>';}
  h+='</tbody></table>';
  return '<html><head><meta charset="utf-8"><title>Job cards</title><style>'+
    'body{font:12px "Segoe UI",Arial;padding:16px;color:#111}h1{font-size:16px;margin:0}'+
    'h2{font-size:13px;font-weight:600;margin:2px 0 12px;color:#14536E}'+
    'table{width:100%;border-collapse:collapse}'+
    'th{background:#CFE9F5;text-align:left;padding:5px;border:1px solid #7FBFD8;font-size:11px;white-space:nowrap}'+
    'td{border:1px solid #d3dde3;padding:4px 5px;white-space:nowrap}'+
    '@page{size:A4 landscape;margin:10mm}'+
    '</style></head><body><h1>'+esc(C().name)+'</h1><h2>JOB CARDS \u2014 '+esc(jobFilterLabel)+
    '</h2><div style="font-size:11px;color:#666;margin-bottom:8px">'+jobShown.length+
    ' card(s) \u00b7 printed '+today()+'</div>'+h+'</body></html>';
}
if($('#j_print')) $('#j_print').onclick=function(){
  if(!jobShown.length){jmsg('Nothing to print - no cards match the filter.','err');return;}
  var html=jobListHTML();
  if(printViaFrame(html,1)){jmsg(jobShown.length+' card(s) sent to the printer.','ok');return;}
  var w=window.open('','_blank','width=900,height=1000');
  if(!w){jmsg('Your browser blocked the print window.','err');return;}
  w.document.write(html.replace('</body>','<scr'+'ipt>window.print()</scr'+'ipt></body>'));
  w.document.close();
};
if($('#j_csv')) $('#j_csv').onclick=function(){
  if(!jobShown.length){jmsg('Nothing to export - no cards match the filter.','err');return;}
  dlFile('job-cards-'+stamp()+'.csv',csvOf([JOBHEAD].concat(jobShown)),'text/csv');
  jmsg(jobShown.length+' card(s) exported.','ok');
};
function fillJobCusts(sel){
  var h='',i;
  for(i=0;i<db.customers.length;i++)
    h+='<option value="'+db.customers[i].id+'">'+esc(db.customers[i].name)+'</option>';
  $('#j_cust').innerHTML=h;
  if(sel)$('#j_cust').value=sel;
}
function openJob(id){
  var j=id?jobById(id):null;
  editJob=j?j.id:null;
  $('#j_title').textContent=j?('Job card '+j.no):'New job card';
  $('#j_no').value=j?j.no:jobNoNext();
  $('#j_date').value=j?j.date:today();
  fillJobCusts(j?j.cust:(db.customers[0]||{}).id);
  $('#j_status').value=j?UP(j.status):'BOOKED';
  $('#j_veh').value=j?UP(j.veh||''):'';
  $('#j_reg').value=j?UP(j.reg||''):'';
  $('#j_odo').value=j?(num(j.odo)||''):'';
  $('#j_fault').value=j?UP(j.fault||''):'';
  $('#j_diag').value=j?UP(j.diag||''):'';
  $('#j_del').style.display=j?'':'none';
  $('#j_bill').style.display=(j&&UP(j.status)!=='INVOICED')?'':'none';
  $('#j_emsg').textContent='';
  $('#modal4').hidden=false;$('#j_veh').focus();
}
function closeJob(){$('#modal4').hidden=true;editJob=null;}
function saveJob(){
  var veh=UP($('#j_veh').value).trim();
  if(!veh){$('#j_emsg').textContent='Enter the vehicle.';$('#j_emsg').className='msg err';return null;}
  var j=editJob?jobById(editJob):null;
  var vals={date:$('#j_date').value||today(),cust:$('#j_cust').value,
    status:UP($('#j_status').value),veh:veh,reg:UP($('#j_reg').value).trim(),
    odo:num($('#j_odo').value),fault:UP($('#j_fault').value).trim(),
    diag:UP($('#j_diag').value).trim()};
  if(j){for(var k in vals)j[k]=vals[k];}
  else{
    vals.id=uid();vals.no=jobNoNext();vals.by=ME?ME.name:'';
    db.cfg.jnext=(num(db.cfg.jnext)||1)+1;
    jobsAll().push(vals);j=vals;
  }
  save();renderJobs();
  return j;
}
if($('#j_filter')) $('#j_filter').addEventListener('change',renderJobs);
if($('#j_find')) $('#j_find').addEventListener('input',renderJobs);
if($('#j_new')) $('#j_new').onclick=function(){
  if(db.customers.length===0){jmsg('Add a customer first.','err');return;}
  openJob(null);
};
if($('#j_ok')) $('#j_ok').onclick=function(){
  var j=saveJob();if(!j)return;
  closeJob();jmsg('Job card '+j.no+' saved.','ok');
};
if($('#j_cancel')) $('#j_cancel').onclick=closeJob;
if($('#j_x')) $('#j_x').onclick=closeJob;
if($('#j_del')) $('#j_del').onclick=function(){
  var j=editJob?jobById(editJob):null;if(!j)return;
  if(jobBilled(j.no).docs.length){
    $('#j_emsg').textContent='That job has been invoiced, so the card is kept as the record.';
    $('#j_emsg').className='msg err';return;
  }
  ask('Delete job card '+j.no+'?',function(){
    db.jobs=jobsAll().filter(function(x){return x.id!==j.id;});
    save();closeJob();renderJobs();jmsg('Job card deleted.','ok');
  },{yes:'Delete',danger:true});
};
if($('#j_bill')) $('#j_bill').onclick=function(){
  var j=saveJob();if(!j)return;
  closeJob();billJob(j.id);
};
/* take the card to the till, pre-filled, so the work can be priced up */
function billJob(id){
  var j=jobById(id);if(!j)return;
  if(!can('pos')){jmsg('You do not have rights to raise invoices.','err');return;}
  idx=-1;cur=blank();
  cur.doc='INVOICE';cur.cust=j.cust;cur.job=j.no;cur.mode='workshop';
  cur.jobRef=j.id;
  if(j.diag)cur.note=j.diag;
  $('#mode').value='workshop';
  resetDraft();
  tabByKey('pos');
  applyMode();draw();
  notice('Job card '+j.no+' ('+UP(j.veh||'')+') is on the till. Add the labour and parts, then CHECKOUT.','ok');
  focusDraft();
}
/* once an invoice carrying a job number is filed, mark that card invoiced */
function markJobInvoiced(v){
  if(!v||isQuote(v))return;
  var j=jobByNo(v.job);if(!j)return;
  if(UP(j.status)!=='INVOICED'){j.status='INVOICED';save();renderJobs();}
}

/* ---------------- 14. user-adjustable column widths ----------------
   Drag the divider in any heading of the invoice grid. Widths are remembered per
   browser, and Settings has a Reset button. */
var COLKEYS=['code','desc','qty','pr','vat','vamt','tot'];
var COLDEF={code:150,desc:0,qty:96,pr:90,vat:42,vamt:80,tot:96};   /* desc 0 = take the rest */
var COLMIN={code:60,desc:120,qty:60,pr:60,vat:34,vamt:60,tot:70};
function colw(){db.cfg.colw=db.cfg.colw||{};return db.cfg.colw;}
function applyColWidths(){
  var w=colw(),i,el;
  for(i=0;i<COLKEYS.length;i++){
    var k=COLKEYS[i];
    el=document.querySelector('table.lines col.lc_'+k);
    if(!el)continue;
    if(k==='desc'){el.style.width='';continue;}          /* description always flexes */
    el.style.width=(num(w[k])>0?num(w[k]):COLDEF[k])+'px';
  }
}
function resetColWidths(){db.cfg.colw={};save();applyColWidths();say('Column widths reset.','ok');}
function wireColResize(){
  var ths=document.querySelectorAll('table.lines thead th');
  if(!ths.length)return;
  var order=['code','desc','qty','pr','vat','vamt','tot'];
  for(var i=0;i<ths.length&&i<order.length;i++){
    (function(th,key){
      if(th.querySelector('.colgrip'))return;
      if(key==='tot')return;                              /* last sized column has no grip */
      var g=document.createElement('span');
      g.className='colgrip';g.title='Drag to resize';
      th.appendChild(g);
      g.addEventListener('mousedown',function(ev){
        ev.preventDefault();ev.stopPropagation();
        var startX=ev.clientX;
        var col=document.querySelector('table.lines col.lc_'+key);
        var startW=col?col.getBoundingClientRect?0:0:0;
        var thW=th.getBoundingClientRect().width;
        document.body.classList.add('colsizing');
        function mv(e){
          var d=e.clientX-startX;
          var nw=Math.max(COLMIN[key]||50,Math.round(thW+d));
          colw()[key]=nw;applyColWidths();
        }
        function up(){
          document.removeEventListener('mousemove',mv);
          document.removeEventListener('mouseup',up);
          document.body.classList.remove('colsizing');
          save();
        }
        document.addEventListener('mousemove',mv);
        document.addEventListener('mouseup',up);
      });
    })(ths[i],order[i]);
  }
}

/* ---------------- 1. document locking ----------------
   Whoever saves a document owns it. Anyone else opens it read-only, so two
   people cannot quietly overwrite each other's work. A user holding the
   'del' right (owner/manager by default) can always override. */
/* ---------------- 11. one editor at a time ----------------
   When a document is opened for editing the app claims it in db.locks. Anyone who
   opens the same document while that claim is alive is blocked - read only, with the
   name of whoever holds it. The claim is refreshed while the document stays open and
   dropped when the user leaves it, so a browser that crashes cannot lock a document
   for ever: a claim older than LOCK_MINS is treated as abandoned. Once the books live
   on a server this is the mechanism that stops two tills overwriting each other. */
var LOCK_MINS=10;
function lockKey(v){return v&&v.no!=null?(isQuote(v)?'Q':(isCredit(v)?'C':'I'))+v.no:'';}
function locks(){db.locks=db.locks||{};return db.locks;}
function lockAge(l){
  if(!l||!l.at)return 1e9;
  return (Date.now()-Date.parse(l.at))/60000;
}
function heldByOther(v){
  var k=lockKey(v);if(!k||!ME)return null;
  var l=locks()[k];
  if(!l||l.user===ME.id)return null;
  if(lockAge(l)>LOCK_MINS)return null;       /* stale - whoever had it is long gone */
  return l;
}
function claimDoc(v){
  var k=lockKey(v);if(!k||!ME)return;
  locks()[k]={user:ME.id,name:UP(ME.name||''),at:new Date().toISOString()};
  save();
}
function releaseDoc(v){
  var k=lockKey(v);if(!k||!ME)return;
  var l=locks()[k];
  if(l&&l.user===ME.id){delete locks()[k];save();}
}
/* keep the claim warm while the document sits open on screen */
function touchLock(){
  if(!ME||!cur||cur.no==null)return;
  var l=locks()[lockKey(cur)];
  if(l&&l.user===ME.id){l.at=new Date().toISOString();save();}
}
if(typeof setInterval==="function")setInterval(touchLock,120000);
function lockName(v){return UP((v&&(v.savedByName||v.savedBy))||'');}
function lockedAgainstMe(v){
  if(!v||v.no==null)return false;              /* an unsaved draft is always yours */
  var who=lockName(v);
  if(!who)return false;                        /* legacy documents have no owner */
  if(ME&&UP(ME.name)===who)return false;        /* your own document */
  return !can('del');                          /* managers/owner may override */
}
function lockBanner(){
  var el=$('#lockbar');if(!el)return;
  if(busyBy){
    el.hidden=false;el.className='lockbar busy';
    el.innerHTML='&#128274; <b>In use.</b> '+esc(docWord(cur))+' '+esc(fmtNo(cur))+
      ' is open on <b>'+esc(busyBy)+'</b>\u2019s screen. Read only until they leave it.';
    return;
  }
  if(cur&&cur.no!=null&&lockName(cur)&&!lockedAgainstMe(cur)&&ME&&UP(ME.name)!==lockName(cur)){
    el.hidden=false;el.className='lockbar over';
    el.innerHTML='<b>'+esc(docWord(cur))+' '+esc(fmtNo(cur))+'</b> was raised by <b>'+esc(lockName(cur))+
      '</b>. You are overriding their document because you have manager rights.';
    return;
  }
  if(lockedAgainstMe(cur)){
    el.hidden=false;el.className='lockbar';
    el.innerHTML='&#128274; <b>Read only.</b> '+esc(docWord(cur))+' '+esc(fmtNo(cur))+
      ' belongs to <b>'+esc(lockName(cur))+'</b>. Ask them, or someone with manager rights, to change it.';
    return;
  }
  el.hidden=true;
}
var busyBy='';
/* every route off a document goes through here so a claim is never left behind */
function leaveDoc(){ if(cur&&cur.no!=null)releaseDoc(cur); busyBy=''; }
function readOnly(){return !!busyBy||lockedAgainstMe(cur);}
/* one gate every editing action funnels through */
function editGuard(){
  if(busyBy){
    notice(docWord(cur)+' '+fmtNo(cur)+' is being worked on by '+busyBy+
      '. Press Clear to start your own document.','err');
    return false;
  }
  if(!readOnly())return true;
  notice(docWord(cur)+' '+fmtNo(cur)+' belongs to '+lockName(cur)+
    ' and is read only for you. Press Clear Invoice to start your own.','err');
  return false;
}

/* ---------------- 8. keyboard shortcuts ----------------
   The till is meant to be workable with no mouse at all. Function keys are used
   because they never collide with typing into a field. */
var SHORTCUTS=[
  ['F2', 'Checkout / save the document'],
  ['Ctrl+Enter','Checkout (if your keyboard steals F2)'],
  ['Shift+F5','Print and checkout'],
  ['F3', 'Search documents'],
  ['F4', 'Search for a customer'],
  ['F6', 'Jump to the code box (new line)'],
  ['F7', 'Paid amount'],
  ['F8', 'Print'],
  ['F9', 'New / clear document'],
  ['Alt+1..6','Switch tab: POS, Quotations, Inventory, Customers, Reports, Settings'],
  ['Alt+N','Add a new customer'],
  ['Alt+L','Saved documents list'],
  ['Esc', 'Close a popup, or clear the search box']
];
function shortcutsHTML(){
  var h='<table class="data keys"><tbody>';
  for(var i=0;i<SHORTCUTS.length;i++)
    h+='<tr><td class="kk"><kbd>'+esc(SHORTCUTS[i][0])+'</kbd></td><td>'+esc(SHORTCUTS[i][1])+'</td></tr>';
  return h+'</tbody></table>';
}
function tabByKey(k){
  var el=document.querySelector('.tab[data-v="'+k+'"]');
  if(el&&el.style.display!=='none')el.click();
}
function posOn(){var p=document.getElementById('pos');return !!(p&&p.classList.contains('on'));}
/* Esc, the X and a click on the backdrop must all shut the same dialog. The cancel
   button of each modal is the single place that knows how to close it properly. */
var MODALS=[['#modal7','#p_no'],['#modal5',null],['#modal6',null],['#modal4','#j_cancel'],
            ['#modal3','#g_cancel'],['#modal2','#n_cancel'],['#modal','#m_cancel']];
function closeTopModal(){
  var i;
  for(i=0;i<MODALS.length;i++){
    var box=$(MODALS[i][0]);
    if(!box||box.hidden)continue;
    if(MODALS[i][0]==='#modal5'){askClose();return true;}
    if(MODALS[i][0]==='#modal6'){showBrowse(false);return true;}
    var btn=MODALS[i][1]?$(MODALS[i][1]):null;
    if(btn&&!btn.disabled)btn.click(); else box.hidden=true;
    return true;
  }
  return false;
}
/* clicking the dark surround closes any dialog - but only a click that both
   STARTS and ENDS on the backdrop counts. Selecting text by dragging (e.g.
   dragging across a number field to highlight it before typing over it) can
   overshoot the field's edge before you let go; if only the release point
   were checked, that overshoot looked exactly like "clicked outside" and
   silently closed the dialog mid-edit. */
MODALS.forEach(function(m){
  var box=$(m[0]);
  if(box&&!box._bd){box._bd=1;
    var downOnBackdrop=false;
    box.addEventListener('mousedown',function(ev){downOnBackdrop=(ev.target===box);});
    box.addEventListener('click',function(ev){
      if(downOnBackdrop&&ev.target===box)closeTopModal();
      downOnBackdrop=false;
    });
  }
});
function onShortcut(ev){
  if(!ME||!$('#gate').classList.contains('off'))return;
  var k=ev.key;

  if(ev.altKey&&!ev.ctrlKey){
    /* ev.code is checked first: with Alt held, ev.key is unreliable on several
       keyboard layouts (it can arrive as a symbol, or as "Dead") */
    var byCode={Digit1:'pos',Digit2:'quo',Digit3:'inv',Digit4:'cus',Digit5:'rep',Digit6:'set'};
    var byKey={'1':'pos','2':'quo','3':'inv','4':'cus','5':'rep','6':'set'};
    var want=byCode[ev.code]||byKey[k];
    if(want){ev.preventDefault();tabByKey(want);return;}
    if(UP(k)==='N'||ev.code==='KeyN'){ev.preventDefault();if($('#i_newcust'))$('#i_newcust').click();return;}
    if(UP(k)==='L'||ev.code==='KeyL'){ev.preventDefault();
      showBrowse($('#modal6')?$('#modal6').hidden:true);return;}
  }
  /* Ctrl+Enter is the fallback for keyboards whose F-keys are claimed by the
     laptop for volume and brightness */
  if(ev.ctrlKey&&(k==='Enter'||ev.code==='Enter'||ev.code==='NumpadEnter')){
    ev.preventDefault();
    if(!posOn())tabByKey('pos');
    if(!$('#i_save').disabled)$('#i_save').click();
    else notice('Add at least one line before checking out.','warn');
    return;
  }

  if(k==='Escape'){
    if($('#modal7')&&!$('#modal7').hidden){askTextClose();return;}
    if($('#modal5')&&!$('#modal5').hidden){askClose();return;}
    if($('#modal6')&&!$('#modal6').hidden){showBrowse(false);return;}
    if($('#modal4')&&!$('#modal4').hidden){closeJob();return;}
    if(closeTopModal())return;
    if(!$('#acbox').hidden){acClose();return;}
    if(!$('#notice').hidden){hideNotice();return;}
    var a=document.activeElement;
    if(a&&a.value!==undefined&&/find/i.test(a.id||'')){a.value='';a.dispatch?0:0;
      var evt=new Event('input',{bubbles:true});a.dispatchEvent(evt);return;}
    return;
  }

  /* function keys only make sense on the till screen */
  if(k==='F2'){ev.preventDefault();
    if(!posOn())tabByKey('pos');
    if(!$('#i_save').disabled)$('#i_save').click(); else notice('Add at least one line before checking out.','warn');
    return;}
  if(k==='F3'){ev.preventDefault();if(!posOn())tabByKey('pos');$('#i_find').focus();$('#i_find').select();return;}
  if(k==='F4'){ev.preventDefault();if(!posOn())tabByKey('pos');
    var cf=$('#i_cusfind')||$('#i_cust');cf.focus();if(cf.select)cf.select();return;}
  if(k==='F6'){ev.preventDefault();if(!posOn())tabByKey('pos');focusDraft();return;}
  if(k==='F7'){ev.preventDefault();if(!posOn())tabByKey('pos');$('#t_paid').focus();return;}
  if(k==='F8'){ev.preventDefault();if(!posOn())tabByKey('pos');
    if(!$('#i_print').disabled)$('#i_print').click();return;}
  if(k==='F9'){ev.preventDefault();if(!posOn())tabByKey('pos');$('#i_clear').click();return;}
  if(k==='F5'&&ev.shiftKey){ev.preventDefault();
    if(!posOn())tabByKey('pos');
    if($('#i_saveprint')&&!$('#i_saveprint').disabled)$('#i_saveprint').click();
    else notice('Add at least one line first.','warn');
    return;}
}
/* capture on window runs before anything else can swallow the key; the document
   binding is a belt-and-braces fallback */
try{window.addEventListener('keydown',onShortcut,true);}catch(e){}
document.addEventListener('keydown',onShortcut);

/* ---------------- tabs & sign-in ---------------- */
$$('.tab[data-v]').forEach(function(b){
  b.onclick=function(){
    var k=b.getAttribute('data-v');
    $$('.tab[data-v]').forEach(function(x){x.classList.toggle('on',x===b);});
    /* POS, QUOTATIONS and CREDIT RETURNS are one screen with a different document type */
    var showPos=(k==='pos'||k==='quo'||k==='cred');
    $$('.view').forEach(function(v){v.classList.toggle('on', showPos?(v.id==='pos'):(v.id===k));});
    if(showPos){
      var wantQuote=(k==='quo'),wantCred=(k==='cred');
      setBrowseKind(wantQuote?'quote':'invoice');
      /* an untouched blank document follows the tab you are on */
      if(cur&&cur.no==null&&!cur.lines.length){
        cur.doc=wantQuote?'QUOTATION':'INVOICE';
        cur.pay=wantCred?'CREDIT RETURN':(isCredit(cur)?'CASH':UP(cur.pay||'CASH'));
        cur.paidTouched=false;
      }
      draw();
    }
    if(k==='job')renderJobs();
    if(k==='inv'){restoreInvFilters();renderInv();}
    if(k==='cus')renderCus();
    if(k==='cat')renderKat();
    if(k==='rep'){renderRep();runReport();}
    if(k==='set'){fillSettings();fillCloud();}
  };
});
function applyRole(){
  var b=document.body;
  b.classList.toggle('teller1',!can('cost'));
  ['pos','quo','cred','job','inv','cus','cat','rep','set'].forEach(function(k){
    var t=document.querySelector('.tab[data-v="'+k+'"]');
    var need=(k==='quo'||k==='cred'||k==='job')?'pos':k;
    if(t) t.style.display=can(need)?'':'none';
  });
  $('#whoami').textContent=ME?ME.name+' \u00b7 '+String(ME.role).toUpperCase():'';
  var on=document.querySelector('.tab.on');
  var onk=on?on.getAttribute('data-v'):null;
  if(on&&!can((onk==='quo'||onk==='cred'||onk==='job')?'pos':onk)){
    var first=null;
    ['pos','inv','cus','rep','cat','set'].forEach(function(k){
      if(!first&&can(k))first=document.querySelector('.tab[data-v="'+k+'"]');});
    if(first)first.click();
  }
  renderUsers();
}
function signIn(u){
  ME=u;role=u.name;sessionStorage.setItem('gs_uid',u.id);
  $('#gate_pin').value='';$('#gate_msg').textContent='';$('#gate_err').textContent='';
  $('#gate').classList.add('off');
  repUnlocked=false;
  idx=-1;cur=blank();applyRole();applyMode();fillSettings();applyBrowsePref();draw();renderInv();renderCus();renderRep();
  focusDraft();
}
var badTries=0;
$('#gate_go').onclick=function(){
  var pin=$('#gate_pin').value.trim();
  var u=null,i;
  /* the PIN alone identifies the user; the picker is only a convenience */
  for(i=0;i<db.users.length;i++) if(String(db.users[i].pin)===pin) u=db.users[i];
  if(!u){
    badTries++;
    $('#gate_msg').textContent='Incorrect PIN.'+(badTries>=3?' ('+badTries+' attempts)':'');
    if(badTries>=5){
      $('#gate_err').innerHTML='Forgotten the PIN? <a href="#" id="pinreset">Reset the owner PIN to 1234</a> '+
        '&mdash; your invoices, stock and customers are not touched.';
      var lnk=$('#pinreset');
      if(lnk) lnk.onclick=function(ev){
        ev.preventDefault();
        var a=null;
        for(var j=0;j<db.users.length;j++) if(permsOf(db.users[j]).users){a=db.users[j];break;}
        if(!a){a={id:uid(),name:'ADMIN',pin:'1234',role:'admin',perms:null};db.users.push(a);}
        a.pin='1234';save();fillGateUsers();
        badTries=0;$('#gate_err').textContent='';
        $('#gate_msg').textContent='Reset. Sign in as '+a.name+' with 1234, then change it in Settings.';
      };
    }
    return;
  }
  badTries=0;signIn(u);
};
$('#gate_pin').addEventListener('keydown',function(e){if(e.key==='Enter')$('#gate_go').click();});
$('#signout').onclick=function(){
  leaveDoc();
  ME=null;role=null;sessionStorage.removeItem('gs_uid');cur=null;idx=-1;repUnlocked=false;
  fillGateUsers();
  $('#gate').classList.remove('off');$('#gate_pin').focus();
};

/* ---------------- 9. force caps on text entry ---------------- */
var CAPFIELDS=['#m_code','#m_desc','#m_cat','#m_sub','#n_name','#n_veh',
  '#g_vno','#g_supp','#g_note','#p_val','#s_name','#s_addr','#s_extra',
  '#s_thanks','#s_taxlbl','#s_sf1','#s_sf2','#s_vatno','#s_coregno','#s_ipre','#s_cpre','#u_name',
  '#p_name','#inv_find','#i_find','#cus_find','#n_addr','#n_town'];
CAPFIELDS.forEach(function(s){
  var el=$(s);if(!el)return;
  el.addEventListener('input',function(){
    var p=el.selectionStart,q=el.selectionEnd,v=UP(el.value);
    if(el.value!==v){el.value=v;try{el.setSelectionRange(p,q);}catch(e){}}
  });
});
/* the invoice line code box is created dynamically - handle it in wireLines */

/* ---------------- boot ---------------- */
$('#gate_shop').textContent=C().name||'The Garage Shop';
renderHead();
fillGateUsers();
var u0=userById(sessionStorage.getItem('gs_uid'));
if(u0){ME=u0;role=u0.name;$('#gate').classList.add('off');idx=-1;cur=blank();
  applyRole();applyMode();fillSettings();applyBrowsePref();draw();renderInv();renderCus();renderRep();}
fsRestore();
window.__bootOK=true;
window.GS={db:function(){return db;},cur:function(){return cur;},calc:calc,
  commitDraft:commitDraft,searchItems:searchItems,save:save,
  draft:function(){return draft;},
  setRole:function(r){
    var want=(r==='admin')?'admin':'teller',u=null;
    for(var i=0;i<db.users.length;i++) if(db.users[i].role===want){u=db.users[i];break;}
    if(!u){u={id:uid(),name:UP(r),pin:'0000',role:want,perms:null};db.users.push(u);}
    ME=u;role=u.name;applyRole();
  },
  users:function(){return db.users;},can:can,renderUsers:renderUsers,unlockRep:function(){repUnlocked=true;},
  loadInvoice:loadInvoice,idx:function(){return idx;},notice:notice,toast:toast,a4HTML:a4HTML,slipHTML:slipHTML,
  fmt2:fmt2,plain:plain,plain0:plain0,fmtNo:fmtNo,previewNo:previewNo,isQuote:isQuote,convertQuote:convertQuote,
  openItemModal:openItemModal,notFresh:notFresh,setMsg:setMsg,clearMsg:clearMsg,askText:askText,addKat:addKat,fillKatPickers:fillKatPickers,katF:katF,rowNums:rowNums,paintReport:paintReport,sortedRepRows:sortedRepRows,repSort:function(){return repSort;},fillCloud:fillCloud,readCloud:readCloud,seriesOf:seriesOf,isCredit:isCredit,isQuote:isQuote,me:function(){return ME;},bumpSeries:bumpSeries,postStock:postStock,seriesCfg:seriesCfg,showBrowse:showBrowse,applyDlg:applyDlg,resetDlg:resetDlg,dlgCfg:dlgCfg,wireDlg:wireDlg,renderStock:renderStock,renderInv:renderInv,invMatches:invMatches,restoreInvFilters:restoreInvFilters,invF:invF,addStockLine:addStockLine,fillCusts:fillCusts,pickCust:pickCust,custMatches:custMatches,jobUsedBy:jobUsedBy,wireGrid:wireGrid,tblw:tblw,ask:ask,heldByOther:heldByOther,claimDoc:claimDoc,releaseDoc:releaseDoc,leaveDoc:leaveDoc,setPane:setPane,jobShown:function(){return jobShown;},reportHTML:reportHTML,jobListHTML:jobListHTML,renderJobs:renderJobs,openJob:openJob,saveJob:saveJob,billJob:billJob,jobsAll:jobsAll,jobBilled:jobBilled,resetColWidths:resetColWidths,applyPanels:applyPanels,panelW:panelW,applyColWidths:applyColWidths,colw:colw,readOnly:readOnly,draw:draw,lastReport:function(){return lastReport;},setRepKind:setRepKind,getRepKind:getRepKind,runReport:runReport,sqlDump:sqlDump,xlsBook:xlsBook,renderBrowse:renderBrowse,browseKind:function(){return browseKind;},
  receiveStock:receiveStock,
  acOpen:acOpen,acPick:acPick,acList:function(){return acList;}};
})();
