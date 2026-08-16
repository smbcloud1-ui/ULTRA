/* ===========================================================================
   THE GARAGE SHOP - cloud sync (Supabase)

   Loaded after app.js. Everything goes through window.GS, so the till carries on
   exactly as before if this file is missing or the line is down.

   The rules, decided with the shop owner:
     * The till NEVER stops trading. Work is saved locally first; anything the
       server has not seen yet is remembered and sent when the line returns.
     * Two tills. Each mints its own document numbers (till 1 odd, till 2 even)
       so two tills trading offline can never create the same invoice number.
     * Stock travels as MOVEMENTS (sold 2, received 10), never as a total, so two
       tills selling the same part cannot overwrite each other's counts.
     * The till number belongs to the PC, not to the person signed in - so
       changing user never changes which till this is.
     * Books are shared: what one till files appears on the other within seconds.
   =========================================================================== */
(function(){
'use strict';
if(typeof window==='undefined'||!window.GS){return;}
var GS=window.GS;
var $=function(s){return document.querySelector(s);};
var POLL_MS=8000;          /* how often we look for the other till's work */
var TOKEN_MS=25*60*1000;   /* renew the session well before it can expire */

function db(){return GS.db();}
function n(v){var x=parseFloat(v);return isNaN(x)?0:x;}
function who(){var m=GS.me?GS.me():null;return m?String(m.name):'';}

/* ---------------- shop-wide settings (shared by both tills) ---------------- */
function cfg(){
  var c=db().cfg;
  c.cloud=c.cloud||{url:'',key:'',on:0};
  return c.cloud;
}

/* ---------------- this PC's own settings ----------------
   The till number and the cloud login belong to the machine, not to whoever is
   signed in. Keeping them in the books meant signing in as another user showed
   that user "Till 2" and somebody else's queue. They live in this browser only. */
var DEVKEY='gs_device_v1';
function dev(){
  var d={};
  try{d=JSON.parse(window.localStorage.getItem(DEVKEY)||'{}')||{};}catch(e){d={};}
  if(d.till!==1&&d.till!==2)d.till=1;
  return d;
}
function setDev(patch){
  var d=dev(),k;
  for(k in patch)d[k]=patch[k];
  try{window.localStorage.setItem(DEVKEY,JSON.stringify(d));}catch(e){}
  return d;
}
function till(){return dev().till===2?2:1;}
function on(){var c=cfg();return !!(c.on&&c.url&&c.key);}
function baseUrl(){
  var u=String(cfg().url||'').trim().replace(/\/+$/,'');
  if(!u)return '';
  /* a bare project ref is the commonest thing to paste, so accept it */
  if(!/^https?:\/\//i.test(u))u='https://'+u+(u.indexOf('.')<0?'.supabase.co':'');
  return u;
}

/* ---------------- state ---------------- */
var STATE={net:true,busy:false,err:'',errTbl:'',last:'',token:null,tokenAt:0,
           pulls:0,pushes:0,fails:0,recon:'',lastRead:0,pendingDraw:0,health:''};

/* ---------------- what we sync, and how the columns line up ----------------
   'desc' and 'min' are awkward names in SQL, so the remote columns differ. */
var MAPS={
  items:{tbl:'items',pk:'id',
    out:function(r){return {id:r.id,code:r.code,descr:r.desc,type:r.type||'STOCK',
      cat:r.cat||'',sub:r.sub||'',cost:n(r.cost),sell:n(r.sell),min_qty:n(r.min),
      vat:r.vat||'Y',markup:r.markup==='Y'?'Y':'N',updated_by:who(),deleted:false};},
    in:function(r){return {id:r.id,code:r.code,desc:r.descr,type:r.type||'STOCK',
      cat:r.cat||'',sub:r.sub||'',cost:n(r.cost),sell:n(r.sell),min:n(r.min_qty),
      vat:r.vat||'Y',markup:r.markup==='Y'?'Y':'N',qty:0};}},
  customers:{tbl:'customers',pk:'id',
    out:function(r){return {id:r.id,name:r.name,phone:r.phone||'',email:r.email||'',
      addr:r.addr||'',town:r.town||'',veh:r.veh||'',updated_by:who(),deleted:false};},
    in:function(r){return {id:r.id,name:r.name,phone:r.phone||'',email:r.email||'',
      addr:r.addr||'',town:r.town||'',veh:r.veh||''};}},
  cats:{tbl:'cats',pk:'id',
    out:function(r){return {id:r.id,cat:r.cat,sub:r.sub||'',updated_by:who(),deleted:false};},
    in:function(r){return {id:r.id,cat:r.cat,sub:r.sub||''};}},
  jobs:{tbl:'jobs',pk:'id',
    out:function(r){return {id:r.id,no:r.no,job_date:r.date||null,status:r.status||'',
      cust:r.cust||'',veh:r.veh||'',reg:r.reg||'',odo:String(r.odo||''),
      fault:r.fault||'',diag:r.diag||'',updated_by:who(),deleted:false};},
    in:function(r){return {id:r.id,no:r.no,date:r.job_date,status:r.status||'',
      cust:r.cust||'',veh:r.veh||'',reg:r.reg||'',odo:r.odo||'',
      fault:r.fault||'',diag:r.diag||''};}},
  receipts:{tbl:'receipts',pk:'id',
    out:function(r){return {id:r.id,item:r.item,vno:r.vno||'',rec_date:r.date||null,
      supp:r.supp||'',qty:n(r.qty),cost:n(r.cost),note:r.note||'',
      updated_by:who(),deleted:false};},
    in:function(r){return {id:r.id,item:r.item,vno:r.vno||'',date:r.rec_date,
      supp:r.supp||'',qty:n(r.qty),cost:n(r.cost),note:r.note||''};}},
  invoices:{tbl:'invoices',pk:'doc_key',
    out:function(r){return {doc_key:docKey(r),id:r.id,series:GS.seriesOf?GS.seriesOf(r):'i',
      no:n(r.no),doc_date:r.date||null,cust:r.cust||'',pay:r.pay||'',doc:r.doc||'',
      mode:r.mode||'',job:r.job||'',status:r.status||'',total:n(r.total),paid:n(r.paid),
      lines:r.lines||[],posted:r.posted||null,saved_by:r.savedByName||'',
      till:till(),updated_by:who(),deleted:false};},
    in:function(r){return {id:r.id,no:n(r.no),date:r.doc_date,cust:r.cust||'',
      pay:r.pay||'',doc:r.doc||'',mode:r.mode||'',job:r.job||'',status:r.status||'',
      total:n(r.total),paid:n(r.paid),lines:r.lines||[],posted:r.posted||null,
      savedByName:r.saved_by||''};}}
};
var KINDS=['items','customers','cats','jobs','receipts','invoices'];
function docKey(v){return (GS.seriesOf?GS.seriesOf(v):'i')+':'+n(v.no);}
function rowKey(kind,row){return kind+'|'+(kind==='invoices'?docKey(row):row.id);}

/* ---------------- what still needs sending ----------------
   We remember KEYS, never copies of rows. The old version stored a snapshot of
   each row, so a failed send left thousands of stale copies piling up in the
   books - which is exactly how the count climbed to 4000. Rows are read fresh
   from the books at the moment we send them. */
function dirty(){
  var d=db();
  if(!d.dirty||typeof d.dirty!=='object'||d.dirty instanceof Array)d.dirty={};
  /* tidy away the old outbox if this is an upgrade */
  if(d.outbox){delete d.outbox;}
  return d.dirty;
}
function markDirty(key){dirty()[key]=1;}
function pending(){
  if(!on())return 0;
  var k,c=0,dd=dirty();
  for(k in dd)c++;
  return c;
}
function rowsFor(kind){
  var d=db(),arr=(kind==='invoices')?d.invoices:(d[kind]||[]),out=[],i,dd=dirty();
  for(i=0;i<arr.length;i++){
    var r=arr[i];
    if(kind==='invoices'&&r.no==null)continue;
    if(dd[rowKey(kind,r)])out.push(r);
  }
  return out;
}

/* ---------------- change detection ----------------
   Wrapping GS.save does not work: the till calls its own internal save() directly,
   so a wrapper on the exported one misses nearly every change. We compare the data
   against a fingerprint instead, which nothing can bypass. */
var lastFP={};
function fp(row,kind){
  try{return JSON.stringify(MAPS[kind].out(row));}catch(e){return '';}
}
function scan(){
  if(!on())return 0;
  var d=db(),found=0,i,k;
  for(k=0;k<KINDS.length;k++){
    var kind=KINDS[k],arr=(kind==='invoices')?d.invoices:(d[kind]||[]);
    for(i=0;i<arr.length;i++){
      var r=arr[i];
      if(kind==='invoices'&&r.no==null)continue;
      var key=rowKey(kind,r),f=fp(r,kind);
      if(lastFP[key]!==f){lastFP[key]=f;markDirty(key);found++;}
    }
  }
  return found;
}
/* Called after a first successful sync, or when the cloud is switched on for a
   till that is already up to date, so existing rows are not all queued again. */
function seedFP(){
  lastFP={};
  var d=db(),i,k;
  for(k=0;k<KINDS.length;k++){
    var kind=KINDS[k],arr=(kind==='invoices')?d.invoices:(d[kind]||[]);
    for(i=0;i<arr.length;i++){
      var r=arr[i];
      if(kind==='invoices'&&r.no==null)continue;
      lastFP[rowKey(kind,r)]=fp(r,kind);
    }
  }
}
function markAllDirty(){
  lastFP={};
  var d=db(),i,k;
  for(k=0;k<KINDS.length;k++){
    var kind=KINDS[k],arr=(kind==='invoices')?d.invoices:(d[kind]||[]);
    for(i=0;i<arr.length;i++){
      var r=arr[i];
      if(kind==='invoices'&&r.no==null)continue;
      markDirty(rowKey(kind,r));
    }
  }
  GS.save();
}

/* ---------------- talking to Supabase ---------------- */
function headers(extra){
  var h={'Content-Type':'application/json','apikey':cfg().key,
         'Authorization':'Bearer '+(STATE.token||cfg().key)};
  if(extra)for(var k in extra)h[k]=extra[k];
  return h;
}
function raw(path,opts){
  var u=baseUrl();
  if(!u)return Promise.reject(new Error('No project URL set.'));
  if(typeof fetch!=='function')return Promise.reject(new Error('This browser cannot reach the internet.'));
  opts=opts||{};opts.headers=headers(opts.headers);
  return fetch(u+path,opts);
}
function body(res){
  if(res.status===204)return Promise.resolve(null);
  return res.json().catch(function(){return null;});
}
/* One retry after renewing the session: an expired token is the single commonest
   reason a till that was working quietly goes offline a few minutes later. */
function req(path,opts,retried){
  return raw(path,opts).then(function(res){
    if((res.status===401||res.status===403)&&!retried){
      STATE.token=null;
      return refresh().then(function(){return req(path,opts,true);});
    }
    if(res.status===401||res.status===403){
      STATE.token=null;
      return res.text().then(function(t){
        throw tag(new Error('The cloud login for this PC needs renewing. Open Settings \u2192 Cloud and sign in again.'),t);
      });
    }
    /* the friendly wording goes on the message, the server's own words are kept on the
       error itself - code elsewhere needs to recognise WHICH fault this was */
    if(!res.ok)return res.text().then(function(t){throw tag(new Error(readErr(t)),t);});
    return body(res);
  });
}
function tag(e,t){e.detail=t;return e;}
/* Turn the server's own wording into something the owner can act on. The text may
   arrive as JSON from PostgREST or as a bare sentence from our own status line, so
   the patterns are matched against whatever we were handed either way. */
function readErr(t){
  var j=null;
  try{j=JSON.parse(t);}catch(e){}
  var m=j?String(j.message||''):String(t||'');
  if(!j)j={};
  var col=m.match(/Could not find the '([^']+)' column of '([^']+)'/);
  if(col)return 'Your database is missing the "'+col[1]+'" column on "'+col[2]+'". '+
    'Run the setup file schema.sql again in Supabase (SQL Editor \u2192 New query) - it is safe to re-run.';
  if(j.code==='42P01')return 'Your database has no tables yet. Run schema.sql in Supabase first.';
  if(j.code==='42501'||/row-level security/i.test(m))
    return 'The database refused the write. Run schema.sql again so the access rules are in place.';
  if(j.code==='23505'&&/items_code_uniq/.test(m))
    return 'Two tills created a part with the same code before ever syncing with each other. '+
      'Sync again to have this till adopt the code that is already in the cloud.';
  if(/ON CONFLICT DO UPDATE command cannot affect row a second time/i.test(m))
    return 'The same record was about to be sent twice in one go. Sync again - it sorts itself out.';
  return m||String(t).slice(0,180);
}
function signIn(email,pass){
  return raw('/auth/v1/token?grant_type=password',
    {method:'POST',body:JSON.stringify({email:email,password:pass})})
  .then(function(res){
    if(!res.ok)return res.text().then(function(t){
      var j=null;try{j=JSON.parse(t);}catch(e){}
      throw new Error((j&&(j.error_description||j.msg||j.message))||'Sign-in failed.');
    });
    return body(res);
  })
  .then(function(j){
    if(!j||!j.access_token)throw new Error('Sign-in failed.');
    STATE.token=j.access_token;STATE.tokenAt=Date.now();STATE.err='';
    setDev({email:email,rt:j.refresh_token||''});
    paint();
    return j;
  });
}
function refresh(){
  var rt=dev().rt;
  if(!rt)return Promise.reject(new Error('This PC is not signed in to the cloud. Open Settings \u2192 Cloud.'));
  return raw('/auth/v1/token?grant_type=refresh_token',
    {method:'POST',body:JSON.stringify({refresh_token:rt})})
  .then(function(res){
    if(!res.ok)return res.text().then(function(){
      throw new Error('The cloud login for this PC needs renewing. Open Settings \u2192 Cloud and sign in again.');
    });
    return body(res);
  })
  .then(function(j){
    if(!j||!j.access_token)throw new Error('Could not renew the cloud session.');
    STATE.token=j.access_token;STATE.tokenAt=Date.now();
    if(j.refresh_token)setDev({rt:j.refresh_token});
    return j;
  });
}
function ensureToken(){
  if(STATE.token&&(Date.now()-STATE.tokenAt)<TOKEN_MS)return Promise.resolve();
  return refresh();
}
/* Postgres refuses a batch that names the same conflict key twice in one
   statement ("ON CONFLICT DO UPDATE command cannot affect row a second
   time") - it can't update the same row twice in a single command. That
   can happen honestly (e.g. reconcileByCode below folding two local rows
   onto one cloud id). Rather than let it wedge the whole sync, keep the
   LAST copy of each key - the most recently touched one - and send that. */
function dedupeByKey(rows,key){
  var seen={},out=[],i;
  for(i=rows.length-1;i>=0;i--){
    var k=rows[i][key];
    if(seen[k])continue;
    seen[k]=1;out.push(rows[i]);
  }
  out.reverse();
  return out;
}
function upsert(tbl,rows,pk){
  var key=pk||'id';
  rows=dedupeByKey(rows,key);
  if(!rows.length)return Promise.resolve();
  return req('/rest/v1/'+tbl+'?on_conflict='+key,
    {method:'POST',headers:{'Prefer':'resolution=merge-duplicates,return=minimal'},
     body:JSON.stringify(rows)});
}
/* ---------------- pushing real deletions ----------------
   Removing a row from the local array (a category, an item, "clear everything")
   was never actually told to the cloud - push() only ever looks at what is
   CURRENTLY in the array, so a row that is gone locally is invisible to it and
   simply sits alive in Supabase. The very next pull, from this till or another
   one, downloads it again as if it had never been deleted. This builds the
   full row (still needed for a Postgres upsert - a bare id is not enough) with
   deleted:true and sends that, the same way a normal save does, just with the
   flag flipped. Call this with the FULL rows BEFORE clearing them locally. */
function pushDeleted(kind,rows){
  if(!on()||!rows||!rows.length)return Promise.resolve();
  var m=MAPS[kind];
  var payload=rows.map(function(r){var o=m.out(r);o.deleted=true;return o;});
  var CH=400,chunks=[],i;
  for(i=0;i<payload.length;i+=CH)chunks.push(payload.slice(i,i+CH));
  return chunks.reduce(function(p,c){return p.then(function(){return upsert(m.tbl,c,m.pk);});},Promise.resolve());
}

/* ---------------- reconciling items built before this till ever connected ----------------
   If this till already had its own item list before signing in to the cloud (e.g. a big
   Pastel import done while offline), every item got its own id, made on this PC. If another
   till already sent the same part up under a different id, this till's copy fights over the
   CODE instead of updating that same row - which is what "duplicate key value violates
   unique constraint items_code_uniq" means. This pulls the cloud's current code -> id list
   once and re-points this till's matching items - and every invoice line, posted movement
   and receipt that names them - onto the cloud's id, so the next push updates the part that
   is already there instead of colliding with it. Runs once per till; the CLOUD.reconcile()
   entry point lets it be run again by hand after another big offline import. */
function remoteCodeMap(){
  var out={},pageSize=1000;
  function page(from){
    return raw('/rest/v1/items?select=id,code&deleted=is.false&order=code',
      {headers:{'Range':from+'-'+(from+pageSize-1)}})
      .then(function(res){return body(res).then(function(rows){
        rows=rows||[];var i;
        for(i=0;i<rows.length;i++)out[String(rows[i].code||'').toUpperCase()]=rows[i].id;
        return rows.length===pageSize?page(from+pageSize):out;
      });});
  }
  return page(0);
}
/* Point every reference at a new item id: invoice lines, the posted movements
   recorded on each document, and goods receipts. */
function repointRefs(remap){
  var d=db(),i,j,n=0;
  for(i=0;i<d.invoices.length;i++){
    var inv=d.invoices[i],ln=inv.lines||[],pl=inv.posted||[];
    for(j=0;j<ln.length;j++) if(remap[ln[j].item]){ln[j].item=remap[ln[j].item];n++;}
    for(j=0;j<pl.length;j++) if(remap[pl[j].item]){pl[j].item=remap[pl[j].item];n++;}
  }
  for(i=0;i<d.receipts.length;i++)
    if(remap[d.receipts[i].item]){d.receipts[i].item=remap[d.receipts[i].item];n++;}
  return n;
}
/* ---- two local rows carrying one code ----
   The cloud allows a code to appear once only, so two local rows sharing a code can
   never both go up. Folding them onto one cloud id without saying so would leave two
   rows in the books with the SAME id, and the second one unreachable - its stock
   stranded and its sales quietly credited to the first. So they are merged here first,
   deliberately: on-hand quantities are added together, the row the till already points
   at keeps the description and prices, every reference is moved across, and the codes
   merged are reported back so the owner can check them. */
function mergeDupCodes(){
  var d=db(),seen={},drop=[],remap={},codes=[],i;
  for(i=0;i<d.items.length;i++){
    var it=d.items[i],c=String(it.code||'').toUpperCase().trim();
    if(!c)continue;
    if(!seen[c]){seen[c]=it;continue;}
    var keep=seen[c];
    keep.qty=n(keep.qty)+n(it.qty);          /* nothing on hand is lost */
    if(!n(keep.min)&&n(it.min))keep.min=it.min;
    remap[it.id]=keep.id;drop.push(it.id);
    if(codes.indexOf(c)<0)codes.push(c);
  }
  if(!drop.length)return {merged:0,codes:[]};
  repointRefs(remap);
  d.items=d.items.filter(function(x){return drop.indexOf(x.id)<0;});
  return {merged:drop.length,codes:codes};
}
/* ---- movements already sent under the old id ----
   A movement's id is built from the item id, so re-pointing an item would make the
   same sale look like a brand new movement. Anything already sent is therefore deleted
   from the cloud under its old id and sent again under the new one - the stock figure
   stays exact either way, and nothing is counted twice. */
function staleMoveIds(remap){
  var d=db(),out=[],i,j;
  for(i=0;i<d.invoices.length;i++){
    var v=d.invoices[i];
    if(!v.cloudMoved||!v.posted||!v.posted.length)continue;
    for(j=0;j<v.posted.length;j++){
      var old=oldIdOf(remap,v.posted[j].item);
      if(old)out.push('t'+till()+'-'+docKey(v)+'-'+old);
    }
  }
  for(i=0;i<d.receipts.length;i++){
    var r=d.receipts[i];
    if(r.cloudMoved)continue;
    if(oldIdOf(remap,r.item))out.push('t'+till()+'-rec-'+r.id);
  }
  return out;
}
function oldIdOf(remap,newId){
  for(var k in remap) if(remap[k]===newId&&k!==newId)return k;
  return null;
}
function dropMoves(ids){
  if(!ids.length)return Promise.resolve(0);
  var chunk=ids.slice(0,200),rest=ids.slice(200);
  var list=chunk.map(function(x){return '"'+x+'"';}).join(',');
  return req('/rest/v1/stock_moves?id=in.('+encodeURIComponent(list)+')',{method:'DELETE'})
    .then(function(){return dropMoves(rest);})
    .then(function(more){return chunk.length+(more||0);});
}
function reconcileByCode(){
  var d=db(),merged=mergeDupCodes();
  return remoteCodeMap().then(function(map){
    var i,fixed=0,remap={};
    for(i=0;i<d.items.length;i++){
      var it=d.items[i],rid=map[String(it.code||'').toUpperCase()];
      if(rid&&rid!==it.id){remap[it.id]=rid;it.id=rid;fixed++;}
    }
    var stale=[];
    if(fixed){
      repointRefs(remap);
      stale=staleMoveIds(remap);
      /* those documents must go up again, now naming the cloud's item id */
      for(i=0;i<d.invoices.length;i++)
        if(stale.length&&d.invoices[i].cloudMoved)d.invoices[i].cloudMoved=0;
      seedFP();markAllDirty();
    }
    setDev({reconciled:1});GS.save();
    STATE.recon=reconWords(merged,fixed);
    return dropMoves(stale).then(function(gone){
      STATE.recon=reconWords(merged,fixed,gone);
      paint();
      return {fixed:fixed,merged:merged.merged,codes:merged.codes,movesRedone:gone};
    });
  });
}
/* said in plain words, because a silent merge is the one thing that must never happen */
function reconWords(merged,fixed,gone){
  var bits=[];
  if(merged&&merged.merged)
    bits.push(merged.merged+' duplicate item row(s) merged \u2014 one code can only exist once: '+
      merged.codes.slice(0,6).join(', ')+(merged.codes.length>6?' and more':'')+
      '. Their stock was added together, so please check those on-hand figures.');
  if(fixed)bits.push(fixed+' item(s) matched to the copy already in the cloud.');
  if(gone)bits.push(gone+' stock movement(s) re-sent under the matched item, so nothing is counted twice.');
  return bits.join(' ');
}
function needsReconcile(){return !dev().reconciled;}

/* ---------------- a brand new copy joining an existing cloud ----------------
   Opening the app at a new address (a web address instead of the C: drive, say) gives
   the browser a fresh, empty set of books, filled with the sample shop. Pushing that
   sample up would mix it into the real catalogue, so on a copy where nothing has ever
   been sold we look first: if the cloud already holds a catalogue, the samples are
   dropped and the real books are taken down instead. A genuinely new shop keeps them. */
function isFresh(){var d=db();return !!(d.cfg&&d.cfg.fresh)&&!d.invoices.length;}
function dropSeeded(){
  var d=db(),before=d.items.length+d.customers.length,dd=dirty(),i;
  /* forget any queued send for a sample row, or the count would report rows that no
     longer exist and never clear */
  for(i=0;i<d.items.length;i++)if(d.items[i].seeded)delete dd['items|'+d.items[i].id];
  for(i=0;i<d.customers.length;i++)if(d.customers[i].seeded)delete dd['customers|'+d.customers[i].id];
  d.items=d.items.filter(function(x){return !x.seeded;});
  d.customers=d.customers.filter(function(x){return !x.seeded;});
  d.cfg.fresh=0;
  return before-(d.items.length+d.customers.length);
}
function adoptCloud(){
  return req('/rest/v1/items?select=id&limit=1',{method:'GET'}).then(function(rows){
    var d=db();
    if(rows&&rows.length){
      var gone=dropSeeded();
      cfg().since='1970-01-01T00:00:00Z';     /* take the whole catalogue down */
      STATE.recon='This copy was empty, so the books were taken down from the cloud'+
        (gone?' and '+gone+' sample row(s) removed':'')+'. Nothing of yours was sent up.';
      seedFP();GS.save();
      return pull().then(function(){
        /* Fingerprints are re-taken so the rows we just pulled are not echoed straight
           back up. The queue itself is NOT emptied: a shop may well have typed in a few
           parts on this PC before ever switching the cloud on, and those must still go
           up rather than be quietly dropped. */
        seedFP();GS.save();
        STATE.recon='This copy was empty, so the books were taken down from the cloud'+
          (gone?' and '+gone+' sample row(s) removed':'')+
          ' \u2014 '+db().items.length+' stock items and '+db().customers.length+
          ' customers arrived. Nothing of yours was sent up.';
        paint();return true;
      });
    }
    d.cfg.fresh=0;GS.save();
    return false;
  });
}

/* ---------------- push ----------------
   Each table is sent on its own. If one table is refused, the others still go, and
   only the refused one stays waiting - one bad column can no longer wedge the whole
   queue the way it did before. */
function push(){
  scan();
  var kinds=KINDS.slice(),sent=0,firstErr=null;
  return kinds.reduce(function(p,kind){
    return p.then(function(){
      var rows=rowsFor(kind);
      if(!rows.length)return;
      var m=MAPS[kind],payload=rows.map(function(r){return m.out(r);});
      return upsert(m.tbl,payload,m.pk).then(function(){
        var dd=dirty(),i;
        for(i=0;i<rows.length;i++)delete dd[rowKey(kind,rows[i])];
        sent+=rows.length;
      }).catch(function(e){
        if(!firstErr){firstErr=e;STATE.errTbl=m.tbl;}
        /* A part typed in by hand whose code is already in the cloud under another
           reference is refused, and would stay refused for ever: the matching-up only
           runs the first time a till connects. So ask for it to run again on the next
           sync, which adopts the cloud's reference and lets the row through. Without
           this the owner is stuck with a red light until they delete their own work. */
        if(/items_code_uniq|duplicate key value/i.test(String((e&&e.detail)||'')+' '+String(e&&e.message||e)))
          setDev({reconciled:0});
        /* leave this table's keys waiting; carry on with the rest */
      });
    });
  },Promise.resolve())
  .then(pushMoves)
  .then(function(){
    GS.save();
    if(firstErr)throw firstErr;
    return sent;
  });
}
/* Stock movements come from each document's own posted list, which the till already
   keeps. The id is fixed for a given till+document+item, so sending the same
   movement twice can never double-count it. */
function moveRows(){
  var d=db(),out=[],i,j;
  for(i=0;i<d.invoices.length;i++){
    var v=d.invoices[i];
    if(v.no==null||!v.posted||!v.posted.length||v.cloudMoved)continue;
    for(j=0;j<v.posted.length;j++){
      var p=v.posted[j];
      out.push({id:'t'+till()+'-'+docKey(v)+'-'+p.item,item:p.item,delta:-n(p.qty),
        reason:(GS.isCredit&&GS.isCredit(v))?'CREDIT':'SALE',
        doc_key:docKey(v),till:till(),updated_by:who()});
    }
  }
  for(i=0;i<d.receipts.length;i++){
    var r=d.receipts[i];
    if(r.cloudMoved)continue;
    out.push({id:'t'+till()+'-rec-'+r.id,item:r.item,delta:n(r.qty),
      reason:'RECEIPT',doc_key:null,till:till(),updated_by:who()});
  }
  return out;
}
function pushMoves(){
  var rows=moveRows();
  if(!rows.length)return Promise.resolve();
  return upsert('stock_moves',rows,'id').then(function(){
    var d=db(),i;
    for(i=0;i<d.invoices.length;i++)
      if(d.invoices[i].posted&&d.invoices[i].posted.length)d.invoices[i].cloudMoved=1;
    for(i=0;i<d.receipts.length;i++)d.receipts[i].cloudMoved=1;
  }).catch(function(e){
    if(!STATE.errTbl){STATE.errTbl='stock_moves';}
    throw e;
  });
}

/* ---------------- pull ---------------- */
function since(){return cfg().since||'1970-01-01T00:00:00Z';}
/* ---------------- pull ----------------
   A table is read a page at a time until it runs dry, and only THEN is the "last seen"
   time moved forward.

   Reading one page and moving the clock on was a serious mistake, and it is worth
   spelling out so it is never repeated. A bulk send - 6,000 items going up in one go -
   writes every row at the same instant, so all 6,000 carry an identical timestamp. Take
   the first page, move the clock to that timestamp, and then ask for everything LATER
   than it, and the remaining thousands are never asked for again: they sit safely in the
   cloud and simply never arrive. Nothing looks broken; the till is just quietly short of
   stock. Pages are therefore drained in full, and the clock only moves once there is
   nothing left to fetch. */
var PAGE=1000;
function pullTable(kind,sinceVal,acc){
  var m=MAPS[kind],lastFirst=null;
  function page(off,newest){
    return req('/rest/v1/'+m.tbl+'?select=*&updated_at=gt.'+encodeURIComponent(sinceVal)+
               '&order=updated_at.asc,id.asc&limit='+PAGE+'&offset='+off,{method:'GET'})
    .then(function(rows){
      rows=rows||[];
      var d=db(),i;
      for(i=0;i<rows.length;i++){
        if(rows[i].updated_at&&rows[i].updated_at>newest)newest=rows[i].updated_at;
        if(mergeRow(kind,rows[i],d))acc.changed++;
      }
      acc.read+=rows.length;
      /* If a page comes back starting with the same row as the last one, the server is
         not honouring our position and paging again would fetch the same rows forever.
         Stop rather than spin. */
      var first=rows.length?String(rows[0].id||rows[0].doc_key||''):'';
      if(rows.length&&first&&first===lastFirst)return newest;
      lastFirst=first;
      /* a short page means the table is drained. A full one means there is more, even
         when every row shares the same timestamp - which is the case that was missed. */
      if(rows.length>=PAGE&&off+rows.length<200000)return page(off+rows.length,newest);
      return newest;
    });
  }
  return page(0,sinceVal);
}
function pull(){
  var acc={changed:0,read:0},newest=since();
  return KINDS.reduce(function(p,kind){
    return p.then(function(){
      return pullTable(kind,since(),acc).then(function(nw){
        if(nw&&nw>newest)newest=nw;
      });
    });
  },Promise.resolve()).then(function(){
    cfg().since=newest;                 /* only now that every table is drained */
    return pullStock();
  }).then(function(){
    GS.save();
    if(acc.changed)refreshScreen();
    STATE.lastRead=acc.read;
    return acc.changed;
  });
}
/* What the other till sends must show up straight away, wherever the user is. */
/* Is the user in the middle of something? Redrawing a screen while a form is open or a
   figure is half typed throws the cursor out and loses the entry - which is exactly what
   happened to the owner while filling in a Cost Price: the poll landed, the screen was
   rebuilt underneath them, and they were dropped back to the table. Anything arriving
   from the other till can wait a few seconds. */
function userBusy(){
  try{
    var i,m=['#modal','#modal2','#modal3','#modal4','#modal5','#modal6','#modal7'];
    for(i=0;i<m.length;i++){var b=document.querySelector(m[i]);if(b&&!b.hidden)return true;}
    var a=document.activeElement;
    if(a&&(a.tagName==='INPUT'||a.tagName==='SELECT'||a.tagName==='TEXTAREA'))return true;
  }catch(e){}
  return false;
}
function refreshScreen(){
  if(userBusy()){STATE.pendingDraw=1;return;}
  STATE.pendingDraw=0;
  try{
    if(GS.draw)GS.draw();
    var onTab=document.querySelector('.tab.on'),k=onTab?onTab.getAttribute('data-v'):'';
    if(k==='inv'&&GS.renderInv)GS.renderInv(true);
    if(k==='cus'&&GS.renderCus)GS.renderCus();
    if(k==='cat'&&GS.renderKat)GS.renderKat();
    if(k==='job'&&GS.renderJobs)GS.renderJobs();
    if(k==='rep'&&GS.runReport&&GS.lastReport&&GS.lastReport().rows.length)GS.runReport();
    if(GS.renderStock)GS.renderStock();
  }catch(e){}
}
function mergeRow(kind,raw2,d){
  var m=MAPS[kind],local=m.in(raw2),i;
  if(kind==='invoices'){
    var key=raw2.doc_key;
    for(i=0;i<d.invoices.length;i++){
      if(docKey(d.invoices[i])===key){
        if(raw2.deleted){d.invoices.splice(i,1);return 1;}
        /* never overwrite the document being worked on right now */
        var c=GS.cur?GS.cur():null;
        if(c&&c.no!=null&&docKey(c)===key)return 0;
        /* nor one of ours that has not been sent yet */
        if(dirty()['invoices|'+key])return 0;
        d.invoices[i]=merge(d.invoices[i],local);
        return 1;
      }
    }
    if(!raw2.deleted){local.cloudMoved=1;d.invoices.push(local);return 1;}
    return 0;
  }
  var arr=d[kind];if(!arr)return 0;
  for(i=0;i<arr.length;i++){
    if(arr[i].id===local.id){
      if(raw2.deleted){arr.splice(i,1);return 1;}
      if(dirty()[kind+'|'+local.id])return 0;   /* ours is newer and still waiting */
      arr[i]=merge(arr[i],local);
      return 1;
    }
  }
  if(!raw2.deleted){arr.push(local);return 1;}
  return 0;
}
function merge(oldRow,fresh){
  var out={},k;
  for(k in oldRow)out[k]=oldRow[k];
  for(k in fresh)out[k]=fresh[k];
  /* on-hand is never taken from another till - it is rebuilt from movements */
  if(oldRow.qty!==undefined)out.qty=oldRow.qty;
  return out;
}
/* The one true stock figure: the sum of every movement on the server. */
function pullStock(){
  return req('/rest/v1/item_stock?select=id,on_hand',{method:'GET'}).then(function(rows){
    if(!rows||!rows.length)return;
    var d=db(),by={},i;
    for(i=0;i<rows.length;i++)by[rows[i].id]=n(rows[i].on_hand);
    for(i=0;i<d.items.length;i++)
      if(by[d.items[i].id]!==undefined)d.items[i].qty=by[d.items[i].id];
  });
}

/* ---------------- the one call the app makes ---------------- */
function sync(quiet){
  if(!on()){paint();return Promise.resolve();}
  if(STATE.busy)return Promise.resolve();
  STATE.busy=true;STATE.err='';STATE.errTbl='';paint();
  return ensureToken()
    .then(function(){return isFresh()?adoptCloud():false;})
    .then(function(adopted){
      if(adopted)return null;                 /* the cloud's copy is now ours */
      return needsReconcile()?reconcileByCode():null;})
    .then(push)
    .then(pull)
    .then(function(){
      STATE.busy=false;STATE.net=true;STATE.pushes++;STATE.pulls++;
      STATE.last=new Date().toISOString();
      cfg().lastsync=STATE.last;GS.save();paint();
      if(!quiet&&GS.toast)GS.toast('Cloud up to date.','ok',3);
    })
    .catch(function(e){
      STATE.busy=false;STATE.fails++;
      STATE.err=String(e&&e.message||e);
      paint();
      if(!quiet&&GS.toast)GS.toast('Cloud: '+STATE.err,'err',9);
    });
}

/* ---------------- the status light ---------------- */
function netUp(){
  if(typeof navigator==='undefined'||navigator.onLine===undefined)return STATE.net;
  return navigator.onLine!==false;
}
function paint(){
  var el=$('#cloudlight'),p=pending(),c=cfg();
  STATE.net=netUp();
  var txt,cls,tip;
  if(!on()){cls='off';txt='CLOUD OFF';tip='Switch the cloud on in Settings \u2192 Cloud.';}
  else if(STATE.busy){cls='busy';txt='SYNCING\u2026';tip='Talking to the cloud.';}
  else if(!STATE.net){cls='bad';txt='OFFLINE'+(p?' \u00b7 '+p+' WAITING':'');
    tip='Carry on trading - it will catch up by itself.';}
  else if(STATE.err){cls='bad';txt='SYNC PROBLEM'+(p?' \u00b7 '+p+' WAITING':'');tip=readErr(STATE.err);}
  else {cls='good';txt='ONLINE \u00b7 TILL '+till()+(p?' \u00b7 '+p+' WAITING':'');
    tip='Till '+till()+' on this PC. Last synced '+
        (c.lastsync?String(c.lastsync).replace('T',' ').slice(0,16):'never');}
  if(el){el.className='cloudlight '+cls;el.textContent=txt;el.title=tip;}
  var s=$('#cl_state');if(s){s.textContent=txt;s.className='cl'+cls;}
  var m=$('#cl_detail');
  if(m&&on()&&STATE.recon){m.textContent=STATE.recon;return;}
  if(m)m.textContent=on()
    ? ('This PC is till '+till()+(dev().email?', signed in as '+dev().email:', not signed in yet')+
       '. '+(p?p+' change(s) waiting to go up.':'Everything has been sent.')+
       (STATE.err?' Problem: '+STATE.err:''))
    : 'The cloud is switched off on this PC. The till works normally.';
}

/* ---------------- does this till agree with the cloud? ----------------
   The owner has no way of knowing that a till is quietly short of stock lines, so this
   counts both sides and says so plainly. Counting is done by asking for ids only, a page
   at a time, so it costs very little even on a big catalogue. */
function countRemote(tbl){
  var total=0;
  function page(off){
    return req('/rest/v1/'+tbl+'?select=id&deleted=is.false&order=id.asc'+
               '&limit='+PAGE+'&offset='+off,{method:'GET'})
    .then(function(rows){
      rows=rows||[];total+=rows.length;
      if(rows.length>=PAGE&&off+rows.length<200000)return page(off+rows.length);
      return total;
    });
  }
  return page(0);
}
function healthCheck(){
  var d=db(),out={items:{local:d.items.length},customers:{local:d.customers.length}};
  return countRemote('items').then(function(n1){
    out.items.cloud=n1;
    return countRemote('customers');
  }).then(function(n2){
    out.customers.cloud=n2;
    out.short=(out.items.cloud-out.items.local)+(out.customers.cloud-out.customers.local);
    out.words=healthWords(out);
    STATE.health=out.words;paint();
    return out;
  });
}
function healthWords(h){
  var bits=['Stock items \u2014 this till '+h.items.local+', cloud '+h.items.cloud+'.',
            'Customers \u2014 this till '+h.customers.local+', cloud '+h.customers.cloud+'.'];
  if(h.items.cloud>h.items.local||h.customers.cloud>h.customers.local)
    bits.push('This till is short. Press "Fetch everything again" to bring the missing rows down.');
  else if(h.items.local>h.items.cloud||h.customers.local>h.customers.cloud)
    bits.push('This till holds more than the cloud. Press "Send everything again" to put them up.');
  else bits.push('Both sides agree.');
  return bits.join(' ');
}
/* Ask for the whole lot again from the beginning. Used to recover a till that was left
   short by an earlier fault - it only ever ADDS what is missing, and never sends
   anything up, so it is safe to press at any time. */
function refetchAll(){
  cfg().since='1970-01-01T00:00:00Z';
  GS.save();
  return pull().then(function(){
    return healthCheck();
  });
}

/* ---------------- number blocks ---------------- */
function alignSeries(){
  if(!on())return;
  var d=db(),want=(till()===2)?0:1,keys=['nextno','cnext','qnext'],i;
  for(i=0;i<keys.length;i++){
    var v=parseInt(d.cfg[keys[i]],10);
    if(!v||v<1)v=1;
    if(v%2!==want)v++;
    d.cfg[keys[i]]=v;
  }
  d.cfg.step2=1;
  GS.save();
}

/* ---------------- timers ---------------- */
var watchTimer=null,pollTimer=null;
function startTimers(){
  if(typeof setInterval!=='function')return;
  if(!watchTimer)watchTimer=setInterval(function(){
    if(!on())return;
    var before=pending();
    scan();
    if(pending()!==before){GS.save();paint();}
  },3000);
  /* the shared books: look for the other till's work every few seconds */
  if(!pollTimer)pollTimer=setInterval(function(){
    if(!on()||!STATE.net)return;
    /* Syncing itself must never wait for the user: on the till screen the cursor lives in
       the code box, so pausing here would mean never syncing at all. Only the redraw is
       held back, and it is done the moment they are idle. */
    if(STATE.pendingDraw&&!userBusy())refreshScreen();
    if(!STATE.busy)sync(true);
  },POLL_MS);
}

var CLOUD={
  cfg:cfg,dev:dev,setDev:setDev,on:on,till:till,baseUrl:baseUrl,
  state:function(){return STATE;},netUp:netUp,
  pending:pending,dirty:dirty,scan:scan,seedFP:seedFP,markAllDirty:markAllDirty,
  signIn:signIn,refresh:refresh,sync:sync,push:push,pull:pull,paint:paint,
  alignSeries:alignSeries,moveRows:moveRows,maps:MAPS,docKey:docKey,rowsFor:rowsFor,
  readErr:readErr,pollMs:function(){return POLL_MS;},reconcile:reconcileByCode,
  mergeDupCodes:mergeDupCodes,dedupeByKey:dedupeByKey,repointRefs:repointRefs,
  pushDeleted:pushDeleted,
  isFresh:isFresh,dropSeeded:dropSeeded,adoptCloud:adoptCloud,
  userBusy:userBusy,refreshScreen:refreshScreen,pullTable:pullTable,
  countRemote:countRemote,healthCheck:healthCheck,refetchAll:refetchAll,
  healthWords:function(){return STATE.health||'';},
  reconWords:function(){return STATE.recon||'';},
  setNet:function(v){STATE.net=!!v;paint();},
  init:function(){
    seedFP();startTimers();paint();
    if(typeof window.addEventListener==='function'){
      window.addEventListener('online',function(){STATE.net=true;paint();sync(true);});
      window.addEventListener('offline',function(){STATE.net=false;paint();});
    }
    if(on())sync(true);
  }
};
window.CLOUD=CLOUD;
try{CLOUD.init();}catch(e){}
})();
