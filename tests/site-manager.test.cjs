const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.join(__dirname,'../extension'),sites=require(path.join(base,'sites.js'));
const flush=()=>new Promise(r=>setImmediate(r));
const entry=(origin='https://tenant.example.com',basePath='')=>({origin,basePath,enabled:true,verified:false,rev:'revision-1'});
test('addresses discard account route/query data and enforce HTTPS, public exclusion and segment boundaries',()=>{
  assert.deepEqual(sites.address('https://tenant.example.com/cognigy/project/private/account/flow/secret/chart?token=secret'),{origin:'https://tenant.example.com',basePath:'/cognigy'});
  for(const input of ['http://tenant.example.com','https://tenant.example.com:8443','https://user:pass@tenant.example.com','https://*.example.com','https://cognigy.com/projects','https://www.cognigy.com','javascript:alert(1)','https://tenant.example.com./projects'])assert.throws(()=>sites.address(input));
  const record=entry(undefined,'/cognigy');
  for(const path of ['/cognigy/projects','/cognigy/project/a/b','/cognigy/admincenter/auditevents','/cognigy/insights/a','/cognigy/me','/cognigy/me/'])assert.ok(sites.logicalPath(new URL(record.origin+path),record));
  for(const path of ['/','/products','/cognigyevil/projects','/cognigy/projects-news','/cognigy/login','/cognigy/meeting','/cognigy/me/settings'])assert.equal(sites.logicalPath(new URL(record.origin+path),record),null);
  assert.equal(sites.logicalPath(new URL('https://other.example.com/cognigy/projects'),record),null);
});
function workerHarness(initial,manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'),'utf8'))) {
  // Content-script matches are not the scripting API's explicit host grants.
  // Derive installation grants from the shipped manifest, never seed trial.
  const data=initial===undefined?{}:{[sites.key]:initial},grants=new Set(manifest.host_permissions||[]),registered=new Map(),calls=[];let receive;let failRegister=false,counter=0,scriptResult={origin:'https://tenant.example.com',top:true,styles:false,active:true,recognized:false};
  const events={};const event=name=>({addListener(fn){events[name]=fn;}});const open=[],queries=[];
  const chrome={runtime:{id:'extension',getURL:p=>'chrome-extension://extension/'+p,onMessage:{addListener(fn){receive=fn;}},onInstalled:event('installed'),onStartup:event('startup')},
    storage:{onChanged:event('storage'),local:{async get(keys){if(Array.isArray(keys))return Object.fromEntries(keys.map(k=>[k,data[k]]));return {[keys]:data[keys]};},async set(values){Object.assign(data,values);},async remove(key){delete data[key];}}},
    permissions:{async contains({origins}){return origins.every(o=>grants.has(o));},async remove({origins}){origins.forEach(o=>grants.delete(o));return true;},onAdded:event('added'),onRemoved:event('removed')},
    scripting:{async getRegisteredContentScripts(){return [...registered.values()];},async registerContentScripts(values){if(failRegister)throw new Error('failed');for(const r of values)registered.set(r.id,r);},async updateContentScripts(values){for(const r of values){if(!registered.has(r.id))throw new Error('missing');registered.set(r.id,{...registered.get(r.id),...r});}},async unregisterContentScripts({ids}){ids.forEach(id=>registered.delete(id));},async executeScript(args){calls.push(args);if(args.files)return [{result:undefined}];return [{result:scriptResult}];},async insertCSS(args){calls.push(args);}},
    tabs:{async query({url}){queries.push(url);const prefix=url.replace(/\*$/,'');return open.filter(t=>t.url.startsWith(prefix));}}
  };
  vm.runInNewContext(fs.readFileSync(path.join(base,'worker.js'),'utf8'),{chrome,CogGraphiteSites:sites,importScripts(){},URL,crypto:{randomUUID:()=>String(++counter)}});
  return {data,grants,registered,calls,events,open,queries,scriptResult(value){scriptResult=value;},failRegistration(){failRegister=true;},send(message,sender={id:'extension',url:'chrome-extension://extension/popup.html'}){return new Promise(resolve=>{const accepted=receive(message,sender,resolve);if(!accepted)resolve(undefined);});}};
}
test('only extension UI can enrol; denied grants cannot register; registration is exact-host and light',async()=>{
  const h=workerHarness([]),profile=entry();
  assert.equal(await h.send({type:'SITE_ENABLE',...profile},{id:'extension',url:profile.origin+'/projects',tab:{id:1}}),undefined);
  assert.equal((await h.send({type:'SITE_ENABLE',...profile})).ok,false);assert.equal(h.registered.size,0);
  h.grants.add(sites.pattern(profile.origin));assert.equal((await h.send({type:'SITE_ENABLE',...profile})).ok,true);
  const registration=[...h.registered.values()][0];assert.deepEqual([...registration.matches],[profile.origin+'/*']);assert.deepEqual([...registration.js],['sites.js','bootstrap.js']);assert.equal(registration.allFrames,false);assert.equal(registration.matchOriginAsFallback,false);assert.equal(registration.runAt,'document_start');
});

test('fresh trial installation activates from manifest host permission without popup enrolment',async()=>{
  const h=workerHarness(),list=await h.send({type:'SITES_LIST'}),record=list.sites[0];
  assert.equal(record.origin,sites.trial);assert.equal(record.enabled,true);assert.equal(record.permission,true);
  const sender={id:'extension',url:sites.trial+'/projects',frameId:0,documentId:'trial-document',tab:{id:9}};
  assert.equal((await h.send({type:'CG_ACTIVATE',rev:record.rev,token:1},sender)).ok,true);
  assert.ok(h.calls.some(call=>call.files?.includes('content.js')));assert.equal(h.registered.size,2,'startup bundle plus entry-route canvas');
  const scripts=h.calls.filter(call=>call.func||call.files?.some(file=>file.endsWith('.js')));
  assert.equal(scripts.length,3,'one gate, one controller injection and one result probe');
  assert.ok(scripts.every(call=>call.injectImmediately===true),'startup must never wait for document_idle');
});

test('content-script matching and optional eligibility alone do not grant worker injection',async()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'),'utf8'));delete manifest.host_permissions;
  const h=workerHarness(undefined,manifest),record=(await h.send({type:'SITES_LIST'})).sites[0];
  assert.equal(record.permission,false);
  const sender={id:'extension',url:sites.trial+'/projects',frameId:0,documentId:'trial-document',tab:{id:9}};
  assert.equal((await h.send({type:'CG_ACTIVATE',rev:record.rev,token:1},sender)).ok,false);assert.equal(h.calls.length,0);
});

test('withheld trial access stays native and an upgrade preserves intentional pause',async()=>{
  const h=workerHarness(),record=(await h.send({type:'SITES_LIST'})).sites[0];h.grants.clear();
  assert.equal((await h.send({type:'SITES_LIST'})).sites[0].permission,false);
  const sender={id:'extension',url:sites.trial+'/projects',frameId:0,documentId:'trial-document',tab:{id:9}};
  assert.equal((await h.send({type:'CG_ACTIVATE',rev:record.rev,token:1},sender)).ok,false);assert.equal(h.calls.length,0);
  const paused=workerHarness([{...entry(sites.trial),enabled:false}]);paused.events.installed();await flush();
  assert.equal((await paused.send({type:'SITES_LIST'})).sites[0].enabled,false);
});
test('registration failure persists paused; restart does not silently enable it',async()=>{
  const h=workerHarness([]);h.grants.add(sites.pattern(entry().origin));h.failRegistration();assert.equal((await h.send({type:'SITE_ENABLE',...entry()})).ok,false);
  assert.equal(h.data[sites.key][0].enabled,false);h.events.startup();await flush();assert.equal(h.registered.size,0);
});
test('worker-only restart repairs a missing persistent registration without a browser startup event',async()=>{
  const record=entry(),h=workerHarness([record]);h.grants.add(sites.pattern(record.origin));await flush();
  assert.equal(h.registered.size,1);assert.equal(h.calls.length,0);
});
test('remove keeps trial removed across restart and clears preferences',async()=>{
  const h=workerHarness();await h.send({type:'SITES_LIST'});h.data[sites.preferenceKey(sites.trial)]={mode:'dark'};
  assert.equal((await h.send({type:'SITE_REMOVE',origin:sites.trial,basePath:''})).ok,true);
  h.events.startup();await flush();assert.equal((await h.send({type:'SITES_LIST'})).sites.length,0);assert.equal(h.data[sites.preferenceKey(sites.trial)],undefined);
});
test('permission revocation pauses the registry and unregisters without browsing watchers',async()=>{
  const h=workerHarness([]),record=entry();h.grants.add(sites.pattern(record.origin));await h.send({type:'SITE_ENABLE',...record});h.grants.delete(sites.pattern(record.origin));h.events.removed();await flush();
  assert.equal(h.data[sites.key][0].enabled,false);assert.equal(h.registered.size,0);assert.equal(h.calls.length,0);
});
test('activation rejects frames, other origins, native paths and stale revisions before injection',async()=>{
  const record=entry(),h=workerHarness([record]);h.grants.add(sites.pattern(record.origin));
  const sender={id:'extension',url:record.origin+'/projects',frameId:0,documentId:'document-a',tab:{id:9}};
  for(const bad of [{...sender,frameId:2},{...sender,url:'https://other.example.com/projects'},{...sender,url:record.origin+'/products'}])assert.equal((await h.send({type:'CG_ACTIVATE',rev:record.rev,token:1},bad)).ok,false);
  assert.equal((await h.send({type:'CG_ACTIVATE',rev:'old',token:1},sender)).ok,false);assert.equal(h.calls.length,0);
  assert.equal((await h.send({type:'CG_ACTIVATE',rev:record.rev,token:1},sender)).ok,true);
  assert.ok(h.calls.every(c=>c.target.tabId===9&&c.target.documentIds[0]==='document-a'));
});
test('one-click enable rejects a page that navigated to a different origin',async()=>{
  const h=workerHarness([]),record=entry('https://changed.example.com');h.grants.add(sites.pattern(record.origin));
  assert.equal((await h.send({type:'SITE_ENABLE',...record,tabId:7,documentId:'old-document'})).ok,false);assert.equal(h.data[sites.key].length,0);
});
test('bootstrap leaves non-app routes idle and prevents late activation after exit or remove',async()=>{
  const record=entry(),events={},requests=[];let storageListener,resolveRequest,destroys=0;
  const environment={document:{documentElement:{getAttribute(){return null;},removeAttribute(){}}},URL,CogGraphiteSites:sites,location:{origin:record.origin,pathname:'/products'},addEventListener(name,fn){events[name]=fn;},navigation:{addEventListener(name,fn){events[name]=fn;}},chrome:{runtime:{id:'extension',onMessage:{addListener(){}},sendMessage(message){requests.push(message);return new Promise(r=>resolveRequest=r);}},storage:{local:{async get(){return {[sites.key]:[record]};}},onChanged:{addListener(fn){storageListener=fn;}}}}};
  environment.window=environment;environment.top=environment;vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);await flush();assert.equal(requests.length,0);
  environment.location.pathname='/projects';events.currententrychange();assert.equal(requests.length,1);
  const token=requests[0].token;environment.location.pathname='/products';events.currententrychange();assert.equal(environment.CogGraphiteGate.prepare(record,token),false);resolveRequest({ok:true});await flush();assert.equal(environment.CogGraphiteSession,undefined);
  environment.location.pathname='/projects';events.currententrychange();const nextToken=requests[1].token;assert.ok(environment.CogGraphiteGate.prepare(record,nextToken));
  environment.CogGraphiteController={destroy(){destroys++;delete environment.CogGraphiteController;}};
  storageListener({[sites.key]:{newValue:[]}},'local');assert.equal(destroys,1);assert.equal(environment.CogGraphiteGate.prepare(record,nextToken),false);assert.equal(environment.CogGraphiteSession,undefined);
});

test('bootstrap keeps paint across a BFCache pagehide and re-validates on restore',async()=>{
  const record=entry(),events={},attrs=new Map([['data-cg-startup','dark']]);let destroys=0,routes=0,records=[record];
  const environment={document:{documentElement:{getAttribute(n){return attrs.get(n)??null;},setAttribute(n,v){attrs.set(n,v);},removeAttribute(n){attrs.delete(n);}}},URL,CogGraphiteSites:sites,location:{origin:record.origin,pathname:'/projects'},addEventListener(name,fn){events[name]=fn;},chrome:{runtime:{id:'extension',onMessage:{addListener(){}},sendMessage(){return new Promise(()=>{});}},storage:{local:{async get(){return {[sites.key]:records};}},onChanged:{addListener(){}}}}};
  environment.window=environment;environment.top=environment;vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);await flush();
  environment.CogGraphiteController={route(){routes++;},destroy(){destroys++;delete environment.CogGraphiteController;}};
  events.pagehide({persisted:true});assert.equal(destroys,0);assert.equal(attrs.get('data-cg-startup'),'dark');
  events.pageshow({persisted:true});await flush();assert.equal(destroys,0);assert.equal(routes,1);
  records=[];events.pagehide({persisted:true});events.pageshow({persisted:true});await flush();assert.equal(destroys,1);assert.equal(attrs.has('data-cg-startup'),false);
  records=[record];environment.CogGraphiteController={route(){},destroy(){destroys++;delete environment.CogGraphiteController;}};
  events.pagehide({persisted:false});assert.equal(destroys,2);
});

test('late recognition persists only for an approved current document and revision',async()=>{
  const record=entry(),h=workerHarness([record]);h.grants.add(sites.pattern(record.origin));
  const sender={id:'extension',url:record.origin+'/projects',frameId:0,documentId:'document-a',tab:{id:9}};
  h.scriptResult(false);
  assert.equal((await h.send({type:'CG_VERIFIED',rev:record.rev},sender)).ok,false);
  assert.equal(h.data[sites.key][0].verified,false);
  h.scriptResult(true);
  for(const bad of [{...sender,frameId:1},{...sender,url:record.origin+'/products'},{...sender,url:'https://other.example.com/projects'}])assert.equal((await h.send({type:'CG_VERIFIED',rev:record.rev},bad)).ok,false);
  assert.equal((await h.send({type:'CG_VERIFIED',rev:'stale'},sender)).ok,false);
  assert.equal((await h.send({type:'CG_VERIFIED',rev:record.rev},sender)).ok,true);
  assert.equal(h.data[sites.key][0].verified,true);
  assert.ok(h.calls.every(c=>c.target.documentIds[0]==='document-a'&&c.injectImmediately));
  assert.equal(h.data[sites.key][0].rev,record.rev,'recognition must not revoke the live gate');
});

test('startup canvas follows saved mode and exact application paths, and unregisters for Original',async()=>{
  const record={...entry(),basePath:'/cognigy',verified:true},h=workerHarness([record]);h.grants.add(sites.pattern(record.origin));
  h.events.startup();await flush();
  const id=sites.registrationId(record.origin)+'-startup';
  let script=h.registered.get(id);assert.ok(script);assert.deepEqual([...script.js],['startup-system.js','sites.js','bootstrap.js','build.js','core.js','adapters.js','content.js']);assert.deepEqual([...script.css],['startup.css','palette.css','application.css']);
  assert.ok(script.matches.includes(record.origin+'/cognigy/admincenter/*'));
  assert.ok(script.matches.includes(record.origin+'/cognigy/projects'));
  assert.equal(script.matches.includes(record.origin+'/*'),false);assert.equal(script.allFrames,false);
  const key=sites.preferenceKey(record.origin);h.data[key]={mode:'dark'};h.events.storage({[key]:{newValue:h.data[key]}},'local');await flush();
  assert.equal(h.registered.get(id).js[0],'startup-dark.js');
  h.data[key]={mode:'native'};h.events.storage({[key]:{newValue:h.data[key]}},'local');await flush();assert.equal(h.registered.has(id),false);
  h.data[key]={mode:'dark',extra:true};h.events.storage({[key]:{newValue:h.data[key]}},'local');await flush();assert.equal(h.registered.has(id),false);
});

test('entry routes paint only the canvas, never claim a preloaded bundle, and follow mode',async()=>{
  const record={...entry(),basePath:'/cognigy',verified:true},h=workerHarness([record]);h.grants.add(sites.pattern(record.origin));
  h.events.startup();await flush();
  const id=sites.registrationId(record.origin)+'-entry';
  let script=h.registered.get(id);assert.ok(script);
  assert.deepEqual([...script.js],['entry-system.js']);assert.deepEqual([...script.css],['startup.css']);
  for(const match of ['/cognigy/','/cognigy/?*','/cognigy/login','/cognigy/login?*','/cognigy/login/*'])assert.ok(script.matches.includes(record.origin+match),match);
  assert.equal(script.matches.includes(record.origin+'/*'),false);assert.equal(script.allFrames,false);
  assert.equal(fs.readFileSync(path.join(base,'entry-system.js'),'utf8').includes('CogGraphitePreloaded'),false);
  assert.equal(fs.readFileSync(path.join(base,'entry-dark.js'),'utf8').includes('CogGraphitePreloaded'),false);
  const key=sites.preferenceKey(record.origin);h.data[key]={mode:'dark'};h.events.storage({[key]:{newValue:h.data[key]}},'local');await flush();
  assert.equal(h.registered.get(id).js[0],'entry-dark.js');
  h.data[key]={mode:'native'};h.events.storage({[key]:{newValue:h.data[key]}},'local');await flush();assert.equal(h.registered.has(id),false);
});

test('an enabled site keeps its startup canvas on an entry route; a disabled one drops it',async()=>{
  for(const enabled of [true,false]) {
    const record=entry();record.enabled=enabled;const removed=[];
    const environment={document:{documentElement:{getAttribute(){return null;},removeAttribute(name){removed.push(name);}}},URL,CogGraphiteSites:sites,
      location:{origin:record.origin,pathname:'/login'},addEventListener(){},navigation:{addEventListener(){}},
      chrome:{runtime:{id:'extension',onMessage:{addListener(){}},async sendMessage(){return {ok:false};}},
        storage:{local:{async get(){return {[sites.key]:[record]};}},onChanged:{addListener(){}}}}};
    environment.window=environment;environment.top=environment;
    vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);await flush();
    assert.equal(removed.includes('data-cg-startup'),!enabled);
  }
});

test('switching to Original drops a kept entry-route canvas when no controller exists',async()=>{
  const record=entry(),attributes=new Map([['data-cg-startup','dark']]);let storageListener;
  const root={getAttribute(name){return attributes.has(name)?attributes.get(name):null;},setAttribute(name,value){attributes.set(name,String(value));},removeAttribute(name){attributes.delete(name);}};
  const environment={document:{documentElement:root},URL,CogGraphiteSites:sites,location:{origin:record.origin,pathname:'/login'},addEventListener(){},navigation:{addEventListener(){}},
    chrome:{runtime:{id:'extension',onMessage:{addListener(){}},async sendMessage(){return {ok:false};}},storage:{local:{async get(){return {[sites.key]:[record]};}},onChanged:{addListener(fn){storageListener=fn;}}}}};
  environment.window=environment;environment.top=environment;
  vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);await flush();
  assert.equal(attributes.get('data-cg-startup'),'dark');
  const key=sites.preferenceKey(record.origin);
  storageListener({[sites.preferenceKey('https://other.example.com')]:{newValue:{mode:'native'}}},'local');assert.equal(attributes.get('data-cg-startup'),'dark');
  storageListener({[key]:{newValue:{mode:'dark'}}},'local');assert.equal(attributes.get('data-cg-startup'),'dark');
  storageListener({[key]:{newValue:{mode:'native'}}},'local');assert.equal(attributes.has('data-cg-startup'),false);
});

test('an SPA move to an entry route keeps the startup canvas even though destroy() drops it',async()=>{
  for(const enabled of [true,false]) {
    const record=entry();record.enabled=enabled;const attributes=new Map([['data-cg-startup','dark']]);let destroyed=0;
    const root={getAttribute(name){return attributes.has(name)?attributes.get(name):null;},setAttribute(name,value){attributes.set(name,String(value));},removeAttribute(name){attributes.delete(name);}};
    const environment={document:{documentElement:root},URL,CogGraphiteSites:sites,
      // A live controller, as on /projects; its destroy() removes the canvas like content.js does.
      CogGraphiteController:{destroy(){destroyed++;root.removeAttribute('data-cg-startup');},route(){}},
      location:{origin:record.origin,pathname:'/login'},addEventListener(){},navigation:{addEventListener(){}},
      chrome:{runtime:{id:'extension',onMessage:{addListener(){}},async sendMessage(){return {ok:false};}},
        storage:{local:{async get(){return {[sites.key]:[record]};}},onChanged:{addListener(){}}}}};
    environment.window=environment;environment.top=environment;
    vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);await flush();
    assert.ok(destroyed>0);
    assert.equal(attributes.get('data-cg-startup'),enabled?'dark':undefined);
  }
});

test('paused and removed trial sites cannot retain a startup canvas registration',async()=>{
  const h=workerHarness(),record=(await h.send({type:'SITES_LIST'})).sites[0];h.events.startup();await flush();
  assert.ok(h.registered.has(sites.registrationId(record.origin)+'-startup'));
  await h.send({type:'SITE_PAUSE',origin:record.origin,basePath:''});assert.equal(h.registered.size,0);
  await h.send({type:'SITE_REMOVE',origin:record.origin,basePath:''});h.events.startup();await flush();assert.equal(h.registered.size,0);
});

test('unverified custom sites never prepaint and a page cannot request startup synchronization',async()=>{
  const record=entry(),h=workerHarness([record]);h.grants.add(sites.pattern(record.origin));h.events.startup();await flush();
  assert.equal(h.registered.has(sites.registrationId(record.origin)+'-startup'),false);
  assert.equal(await h.send({type:'SYNC_STARTUP'},{id:'extension',url:record.origin+'/projects',tab:{id:1}}),undefined);
  assert.equal((await h.send({type:'SYNC_STARTUP'})).ok,true);
});


test('preloaded bundle starts locally only after current registry and route validation',async()=>{
  for(const scenario of ['approved','paused','removed','public']) {
    const record=entry(),events={},requests=[];let started=0,storageListener;
    if(scenario==='paused')record.enabled=false;
    const environment={CogGraphitePreloaded:true,document:{documentElement:{getAttribute(){return null;},removeAttribute(){}}},URL,CogGraphiteSites:sites,
      location:{origin:record.origin,pathname:scenario==='public'?'/products':'/projects'},
      addEventListener(name,fn){events[name]=fn;},navigation:{addEventListener(name,fn){events[name]=fn;}},
      chrome:{runtime:{id:'extension',onMessage:{addListener(){}},async sendMessage(message){requests.push(message);return {ok:false};}},
        storage:{local:{async get(){return {[sites.key]:scenario==='removed'?[]:[record]};}},onChanged:{addListener(fn){storageListener=fn;}}}}};
    environment.window=environment;environment.top=environment;
    environment.CogGraphiteStart=()=>{assert.ok(environment.CogGraphiteSession.active());started++;environment.CogGraphiteController={route(){},destroy(){delete environment.CogGraphiteController;}};};
    vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);
    assert.equal(started,0,'must wait for saved registry');await flush();
    assert.equal(started,scenario==='approved'?1:0);assert.equal(requests.length,0,'preloaded start must not need worker activation');
    if(scenario==='approved') {
      assert.equal(environment.CogGraphiteGate.styles,true);
      const session=environment.CogGraphiteSession;
      storageListener({[sites.key]:{newValue:[]}},'local');
      assert.ok(!session.active());assert.equal(environment.CogGraphiteController,undefined);
    }
  }
});



test('an orphaned gate (extension updated or reloaded) destroys its controller instead of routing it',async()=>{
  const record=entry(),events={};let destroyed=0,routed=0;const attributes=new Map([['data-cg-startup','dark']]);
  const root={getAttribute(name){return attributes.has(name)?attributes.get(name):null;},setAttribute(name,value){attributes.set(name,String(value));},removeAttribute(name){attributes.delete(name);}};
  const environment={document:{documentElement:root},URL,CogGraphiteSites:sites,
    CogGraphiteController:{destroy(){destroyed++;delete environment.CogGraphiteController;},route(){routed++;}},
    location:{origin:record.origin,pathname:'/projects'},addEventListener(name,fn){events[name]=fn;},navigation:{addEventListener(name,fn){events[name]=fn;}},
    chrome:{runtime:{id:'extension',onMessage:{addListener(){}},async sendMessage(){return {ok:false};}},storage:{local:{async get(){return {[sites.key]:[record]};}},onChanged:{addListener(){}}}}};
  environment.window=environment;environment.top=environment;
  vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);await flush();
  assert.equal(routed,1);assert.equal(destroyed,0);
  delete environment.chrome.runtime.id;events.currententrychange();await flush();
  assert.equal(routed,1);assert.equal(destroyed,1);assert.equal(attributes.has('data-cg-startup'),false);assert.equal(environment.CogGraphiteSession,undefined);
  // A re-joined copy sets the canvas again; the orphan's later navigations leave it alone.
  attributes.set('data-cg-startup','dark');events.currententrychange();await flush();
  assert.equal(destroyed,1);assert.equal(attributes.get('data-cg-startup'),'dark');
});

test('install and update re-join open tabs on enabled, permitted sites only',async()=>{
  const live=entry(),paused={...entry('https://paused.example.com'),enabled:false},denied=entry('https://denied.example.com');
  const h=workerHarness([live,paused,denied]);h.grants.add(sites.pattern(live.origin));h.grants.add(sites.pattern(paused.origin));await flush();
  h.open.push({id:4,url:live.origin+'/project/a/b/flow/c/chart'},{id:5,url:live.origin+'/projects',discarded:true},{id:6,url:paused.origin+'/projects'},{id:7,url:denied.origin+'/projects'});
  h.calls.length=0;h.events.installed({reason:'update'});await flush();await flush();
  assert.deepEqual(h.queries,[sites.pattern(live.origin)],'never queries paused or unpermitted sites');
  assert.equal(h.calls.length,2);assert.ok(h.calls.every(call=>call.target.tabId===4&&call.target.frameIds[0]===0&&call.injectImmediately===true));
  assert.equal(typeof h.calls[0].func,'function','retire the orphan before the gate');assert.deepEqual([...h.calls[1].files],['sites.js','bootstrap.js']);
  h.calls.length=0;h.events.installed({reason:'chrome_update'});await flush();await flush();assert.equal(h.calls.length,0,'a browser update orphans nothing');
});

test('retire wakes an orphan and clears a reused world before the new gate',async()=>{
  const source=fs.readFileSync(path.join(base,'worker.js'),'utf8'),body=source.slice(source.indexOf('const retire='),source.indexOf('};',source.indexOf('const retire='))+2);
  let destroyed=0;const added=[];
  const env={document:{documentElement:{appendChild(n){added.push(n);}},createComment(){return {remove(){added.push('removed');}};}},
    CogGraphiteController:{destroy(){destroyed++;}},CogGraphiteGate:{},CogGraphiteSession:{},CogGraphitePreloaded:true,CogGraphiteStart(){},CogGraphiteSites:sites};
  env.globalThis=env;vm.runInNewContext(body+';retire();',env);
  assert.equal(added.length,2,'one childList ping in and out');assert.equal(destroyed,1);
  for(const name of ['CogGraphiteGate','CogGraphiteController','CogGraphiteSession','CogGraphitePreloaded','CogGraphiteStart'])assert.equal(name in env,false,name);
  assert.ok(env.CogGraphiteSites,'shared helpers stay');
});

test('registered scripts share storage reads and supersede an in-flight worker activation',async()=>{
  const record=entry(),events={},requests=[];let reads=0,resolveRead,started=0;
  const environment={document:{documentElement:{getAttribute(){return null;},removeAttribute(){}}},URL,CogGraphiteSites:sites,
    location:{origin:record.origin,pathname:'/projects'},addEventListener(name,fn){events[name]=fn;},navigation:{addEventListener(name,fn){events[name]=fn;}},
    chrome:{runtime:{id:'extension',onMessage:{addListener(){}},sendMessage(message){requests.push(message);return new Promise(()=>{});}},storage:{local:{get(){reads++;return new Promise(r=>resolveRead=r);}},onChanged:{addListener(){}}}}};
  environment.window=environment;environment.top=environment;
  vm.runInNewContext(fs.readFileSync(path.join(base,'bootstrap.js'),'utf8'),environment);
  environment.CogGraphiteGate.sync();assert.equal(reads,1);
  resolveRead({[sites.key]:[record]});await flush();assert.equal(requests.length,1);
  const staleToken=requests[0].token;
  environment.CogGraphitePreloaded=true;
  environment.CogGraphiteStart=()=>{started++;environment.CogGraphiteController={route(){},destroy(){}};};
  const resumed=environment.CogGraphiteGate.sync();
  resolveRead({[sites.key]:[record]});await resumed;
  assert.equal(started,1);assert.equal(requests.length,1);
  assert.equal(environment.CogGraphiteGate.prepare(record,staleToken),false,'late worker cannot replace local session');
});

test('regional cognigy-* tenants are granted per origin; the legacy nicecxone wildcard is only revoked with the last regional site',async()=>{
  assert.equal(sites.grant,undefined,'no shared grant helper');
  for(const host of ['cognigy-au1','cognigy-eu','cognigy-use2'])assert.ok(sites.regional('https://'+host+'.nicecxone.com'),host);
  for(const origin of ['https://tenant.example.com','https://app.nicecxone.com','https://cognigy-au1.nicecxone.com.evil.test','https://cognigy-.nicecxone.com'])assert.equal(sites.regional(origin),false,origin);
  const au={...entry('https://cognigy-au1.nicecxone.com'),verified:true},eu={...entry('https://cognigy-eu2.nicecxone.com'),verified:true};
  const h=workerHarness([au,eu]);[au,eu].forEach(e=>h.grants.add(sites.pattern(e.origin)));h.grants.add(sites.legacyRegionalGrant);
  assert.equal((await h.send({type:'SITE_REMOVE',origin:au.origin,basePath:''})).ok,true);
  assert.equal(h.grants.has(sites.pattern(au.origin)),false,'the removed tenant loses its own grant');
  assert.equal(h.grants.has(sites.pattern(eu.origin)),true,'other tenants keep theirs');
  assert.equal(h.grants.has(sites.legacyRegionalGrant),true,'a legacy wildcard stays while another regional site may depend on it');
  assert.equal((await h.send({type:'SITE_REMOVE',origin:eu.origin,basePath:''})).ok,true);
  assert.equal([...h.grants].some(g=>g.includes('nicecxone')),false,'no nicecxone grant survives the last regional site');
});
test('popup regional suggestion enrols the origin only, never the open path',async()=>{
  for(const pathname of ['/login','/reset-password/abcDEF123token']) {
    const make=()=>{const e={textContent:'',hidden:false,disabled:false,dataset:{},children:[],listeners:{},
      append(...c){e.children.push(...c);},prepend(c){e.children.unshift(c);c.parent=e;},remove(){if(e.parent)e.parent.children=e.parent.children.filter(x=>x!==e);},
      replaceChildren(){e.children=[];},setAttribute(){},addEventListener(t,f){e.listeners[t]=f;},querySelectorAll:()=>[],focus(){}};return e;};
    const nodes={},list=make();nodes['#saved-list']=list;let ready;
    const document={activeElement:null,createElement:make,addEventListener(t,f){if(t==='DOMContentLoaded')ready=f;},
      querySelector(s){if(s==='#suggest-card')return list.children.find(c=>c.id==='suggest-card')||null;if(!s.startsWith('#'))return null;return nodes[s]||(nodes[s]=make());}};
    const sent=[],requested=[],chrome={runtime:{async sendMessage(m){sent.push(m);return m.type==='SITES_LIST'?{ok:true,sites:[]}:{ok:true};}},
      storage:{local:{async get(){return {};}},onChanged:{addListener(){}}},permissions:{async request({origins}){requested.push(...origins);return true;}},
      tabs:{async query(){return [{id:1}];},async sendMessage(){return {ok:true};}},
      scripting:{async executeScript(){return [{documentId:'doc',result:{origin:'https://cognigy-au1.nicecxone.com',path:pathname,recognized:false}}];}}};
    vm.runInNewContext(fs.readFileSync(path.join(base,'site-ui.js'),'utf8'),{CogGraphiteSites:sites,CogGraphiteCore:{modeOf:()=>'system'},CogGraphiteBuild:{version:'0'},document,chrome,URL,matchMedia:()=>({matches:false,addEventListener(){}})});
    ready();await flush();await flush();
    const card=list.children.find(c=>c.id==='suggest-card');assert.ok(card,'regional suggestion is offered');
    card.children[1].children[0].listeners.click();await flush();await flush();
    const enable=sent.find(m=>m.type==='SITE_ENABLE');assert.equal(enable.origin,'https://cognigy-au1.nicecxone.com');assert.equal(enable.basePath,'',pathname+' must not be stored');
    assert.deepEqual(requested,['https://cognigy-au1.nicecxone.com/*'],'only the exact tenant is requested, never *.nicecxone.com');
  }
});
