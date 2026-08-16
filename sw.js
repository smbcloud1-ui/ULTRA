/* GALAXY SPARES - offline loader
   ---------------------------------------------------------------------------
   The app is now opened from a web address, which means that without this file
   a till with no internet cannot even LOAD the till screen - let alone trade.
   This keeps a copy of the app itself on the PC, so it opens whether the line
   is up or not. It has nothing to do with the books: sales, stock and customers
   are handled by the app as before.

   How updating works, which is the part that must never go wrong:
     - The app's files are asked for with a version on the end (app.js?v=17).
       A new version is therefore a different address, which is never in this
       store, so it is always fetched fresh. A till can never run half of one
       version and half of another.
     - The page itself (index.html) carries no version, so it is fetched from
       the internet first whenever there is internet, and only falls back to the
       stored copy when there is none. That way a new release is picked up on the
       next refresh, and the till still opens when the line is down.
     - Anything that is not part of the app - above all the calls to Supabase -
       is left completely alone. Books are never served from here.               */

var VERSION='v17';
var CACHE='galaxy-'+VERSION;
var SHELL=[
  './',
  './index.html',
  './app.js?v=17',
  './cloud.js?v=17',
  './styles.css?v=17',
  './viewer.html',
  './manifest.json'
];

self.addEventListener('install',function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      /* one miss must not throw the whole install away, or the till silently
         ends up with no offline copy at all */
      return Promise.all(SHELL.map(function(u){
        return c.add?c.add(new Request(u,{cache:'reload'})).catch(function(){return null;})
                    :fetch(new Request(u,{cache:'reload'})).then(function(r){
                       return r&&r.ok?c.put(u,r):null;}).catch(function(){return null;});
      }));
    }).then(function(){return self.skipWaiting();})
  );
});

self.addEventListener('activate',function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        /* throw away every older version of the app, so a stale file cannot
           come back to life after an update */
        return (k.indexOf('galaxy-')===0&&k!==CACHE)?caches.delete(k):null;
      }));
    }).then(function(){return self.clients.claim();})
  );
});

self.addEventListener('message',function(e){
  if(e.data==='version'&&e.source)e.source.postMessage({sw:VERSION});
});

self.addEventListener('fetch',function(e){
  var r=e.request;
  if(r.method!=='GET')return;                       /* never touch a write */
  var url;
  try{url=new URL(r.url);}catch(x){return;}
  if(url.origin!==self.location.origin)return;      /* Supabase is not ours to cache */

  /* the page itself: internet first, stored copy when the line is down */
  if(r.mode==='navigate'||url.pathname==='/'||/index\.html$/.test(url.pathname)){
    e.respondWith(
      fetch(r).then(function(res){
        if(res&&res.ok)caches.open(CACHE).then(function(c){c.put('./index.html',res.clone());});
        return res;
      }).catch(function(){
        return caches.match('./index.html').then(function(hit){
          return hit||new Response(
            '<h1>Galaxy Spares</h1><p>This PC has no internet and no stored copy of the '+
            'till yet. Connect to the internet once and open the page again.</p>',
            {headers:{'Content-Type':'text/html'}});
        });
      })
    );
    return;
  }

  /* everything else in the app: stored copy first, so it opens instantly and
     works with the line down. A version bump is a new address, so it misses
     this store and is fetched fresh. */
  e.respondWith(
    caches.match(r).then(function(hit){
      if(hit)return hit;
      return fetch(r).then(function(res){
        if(res&&res.ok&&res.type!=='opaque')
          caches.open(CACHE).then(function(c){c.put(r,res.clone());});
        return res;
      });
    })
  );
});
