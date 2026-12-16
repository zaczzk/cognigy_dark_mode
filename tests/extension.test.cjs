const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.join(__dirname,'../extension');
const core=require(path.join(base,'core.js'));
test('exact sites and strict preference values',()=>{
  assert.equal(core.sites['https://trial.cognigy.ai'],'trial');
  for(const origin of ['https://cognigy.com','https://www.cognigy.com','http://trial.cognigy.ai','https://trial.cognigy.ai:444','https://evil.trial.cognigy.ai','https://trial.cognigy.ai.evil.com'])assert.equal(core.sites[origin],undefined);
  for(const value of [null,{},'dark',{mode:'bright'},{mode:'dark',extra:true}])assert.equal(core.modeOf(value),'native');
  assert.equal(core.modeOf({mode:'dark'}),'dark');
  assert.equal(core.modeOf(undefined),'system');
  assert.equal(core.modeOf({mode:'native'}),'native');
  assert.equal(core.requestedDark('system',false),false);
  assert.equal(core.requestedDark('system',true),true);
  for(const value of [undefined,null,{},{level:'standard'},{level:'MORE'},{level:'more',extra:true}])assert.equal(core.contrastOf(value),'standard');
  assert.equal(core.contrastOf({level:'more'}),'more');
});
class Element {
  constructor(){this.attrs=new Map();}
  getAttribute(name){return this.attrs.has(name)?this.attrs.get(name):null;}
  hasAttribute(name){return this.attrs.has(name);}
  setAttribute(name,value){this.attrs.set(name,value);}
  removeAttribute(name){this.attrs.delete(name);}
}
function harness({initial='native',missing=false,defer=false,origin='https://trial.cognigy.ai',navigation=true,retry=false,build,session,appContainer,ink}={}) {
  const storageKey='cogDepth.v1.'+core.sites[origin];
  const root=new Element(),paint=new Element(),events={},nav={},media={},qualifications=[],diagnosticFlags=[],observations=[];let stored=missing?undefined:{mode:initial},contrastStored,storageListener,receiver,resolveGet,mutation;
  const timers=new Map(),frames=new Map();let timerId=0;
  const document={documentElement:root,addEventListener(name,fn){events[name]=fn;}};
  if(appContainer!==undefined)document.querySelector=selector=>selector==='#app-container'?appContainer:null;
  const environment={location:{origin},document,CogGraphiteCore:core,...(build?{CogGraphiteBuild:build}:{}),...(session?{CogGraphiteSession:session}:{}),
    CogGraphiteAdapters:{qualify(doc,loc,own,only,diagnostics){qualifications.push(only?[...only]:null);diagnosticFlags.push(diagnostics);own(paint,'data-cg-slot','panel','chart');if(ink)own(ink,'data-cg-text','text','chat');return {applied:true,partial:retry,failedFamilies:build?['chat']:[],refusalSites:build?{chat:'1'}:{},retryFamilies:retry&&(!only||only.has('chat'))?['chat']:[]};}},
    matchMedia(query){return media[query]??={matches:false,addEventListener(name,fn){this.listener=fn;}};},
    queueMicrotask,setTimeout(fn){timers.set(++timerId,fn);return timerId;},clearTimeout(id){timers.delete(id);},requestAnimationFrame(fn){frames.set(++timerId,fn);return timerId;},cancelAnimationFrame(id){frames.delete(id);},MutationObserver:class{constructor(fn){mutation=fn;}observe(target,options){observations.push(options);}disconnect(){}},
    addEventListener(name,fn){events[name]=fn;},
    chrome:{storage:{local:{get(){if(defer)return new Promise(r=>resolveGet=r);return Promise.resolve({[storageKey]:stored,[core.contrastKey]:contrastStored});}},onChanged:{addListener(fn){storageListener=fn;}}},runtime:{id:'extension-id',onMessage:{addListener(fn){receiver=fn;}}}},
  };
  environment.window=environment;environment.top=environment;
  if(navigation)environment.navigation={addEventListener(name,fn){nav[name]=fn;}};
  vm.runInNewContext(fs.readFileSync(path.join(base,'content.js'),'utf8'),environment);
  return {diagnosticFlags,root,paint,events,nav,media,environment,qualifications,observations,timers,frames,runFrames(){for(const [id,fn] of [...frames]){frames.delete(id);fn();}},runTimers(){for(const [id,fn] of [...timers]){timers.delete(id);fn();}},mutate(records){mutation(records);},
    set(mode){stored={mode};storageListener({[storageKey]:{newValue:stored}},'local');},
    stored(mode){stored={mode};},
    contrast(level){contrastStored={level};storageListener({[core.contrastKey]:{newValue:contrastStored}},'local');},
    deferNext(){defer=true;},
    complete(mode){resolveGet({[storageKey]:{mode},[core.contrastKey]:contrastStored});defer=false;},
    status(id=7){return new Promise(resolve=>receiver({type:'GET_STATUS',requestId:id},{id:'extension-id'},resolve));}
  };
}
const flush=()=>new Promise(r=>setImmediate(r));
test('non-development builds keep the refusal diagnostic off and skip stack parsing',async()=>{
  const h=harness({initial:'dark',build:{candidateId:'6f1c2a3e-8b4d-4e0a-9c57-2d1f3a4b5c6d',version:'1.0.0',protocolVersion:1}});await flush();
  h.set('native');await flush();h.set('dark');await flush();
  assert.ok(h.diagnosticFlags.length>0);assert.ok(h.diagnosticFlags.every(flag=>flag===false));
  assert.equal(h.root.hasAttribute('data-cg-refused'),false);
  assert.deepEqual(Array.from((await h.status()).refusedFamilies),['chat']);
});
test('destroy is terminal during pending preference reads and queued qualification',async()=>{
  const h=harness({initial:'dark',defer:true});h.environment.CogGraphiteController.destroy();h.complete('dark');await flush();
  assert.equal(h.root.attrs.size,0);assert.equal(h.paint.attrs.size,0);assert.equal(h.qualifications.length,0);assert.equal(h.environment.CogGraphiteController,undefined);
  h.set('dark');await flush();h.runTimers();assert.equal(h.qualifications.length,0);
});
test('an orphaned content script (extension updated or reloaded) restores native and stops painting',async()=>{
  for(const trigger of ['mutation','retry','navigation']) {
    const h=harness({initial:'dark',retry:true});await flush();
    assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');assert.ok(h.paint.attrs.size>0);
    delete h.environment.chrome.runtime.id;const before=h.qualifications.length;
    if(trigger==='mutation')h.mutate([]);else if(trigger==='retry')h.runTimers();else h.nav.currententrychange();
    await flush();h.runTimers();h.runFrames();await flush();
    assert.equal(h.qualifications.length,before,trigger);assert.equal(h.root.attrs.size,0,trigger);assert.equal(h.paint.attrs.size,0,trigger);
    assert.equal(h.environment.CogGraphiteController,undefined,trigger);
  }
});
test('an in-flight status reply reports native after its controller is destroyed',async()=>{
  const h=harness({initial:'dark'});await flush();h.deferNext();const reply=h.status();h.environment.CogGraphiteController.destroy();h.complete('dark');
  const result=await reply;assert.equal(result.appliedMode,'native');assert.equal(result.status,'unsupported');assert.equal(h.root.attrs.size,0);
});
test('Original removes all paint; System and forced colours resolve correctly',async()=>{
  const h=harness({initial:'dark'});await flush();assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');
  h.set('native');await flush();assert.equal(h.root.attrs.size,0);assert.equal(h.paint.attrs.size,0);
  h.set('system');await flush();assert.equal(h.root.attrs.size,0);
  const dark=h.media['(prefers-color-scheme: dark)'];dark.matches=true;dark.listener();await flush();assert.equal(h.root.attrs.size,3);
  const forced=h.media['(forced-colors: active)'];forced.matches=true;forced.listener();await flush();assert.equal(h.root.attrs.size,0);
  assert.equal((await h.status()).status,'forced');
});
test('new storage event wins over delayed initial read',async()=>{
  const h=harness({defer:true});h.set('dark');h.complete('native');await flush();assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');
});
test('new sites follow system changes while saved Original and Dark override them',async()=>{
  for(const origin of Object.keys(core.sites)) {
    const h=harness({origin,missing:true});await flush();assert.equal((await h.status()).savedMode,'system');
    const preference=h.media['(prefers-color-scheme: dark)'];preference.matches=true;preference.listener();await flush();assert.equal((await h.status()).appliedMode,'dark');
    h.set('native');await flush();preference.matches=false;preference.listener();preference.matches=true;preference.listener();await flush();assert.equal(h.root.attrs.size,0);
    h.set('dark');await flush();preference.matches=false;preference.listener();await flush();assert.equal((await h.status()).appliedMode,'dark');
    h.set('system');await flush();assert.equal(h.root.attrs.size,0);preference.matches=true;preference.listener();await flush();assert.equal((await h.status()).appliedMode,'dark');
  }
});
test('BFCache page show reloads storage before applying',async()=>{
  const h=harness({initial:'dark'});await flush();h.events.pagehide();assert.equal(h.root.attrs.size,0);
  h.stored('native');h.events.pageshow();assert.equal(h.root.attrs.size,0);await flush();assert.equal(h.root.attrs.size,0);
  assert.equal((await h.status()).savedMode,'native');
});
test('missing Navigation API and marker collisions fail native',async()=>{
  const h=harness({initial:'dark',navigation:false});await flush();assert.equal(h.root.attrs.size,0);assert.equal((await h.status()).status,'unsupported');
  const j=harness({defer:true});j.paint.setAttribute('data-cg-slot','someone-else');j.complete('dark');await flush();
  assert.equal(j.root.attrs.size,0);assert.equal(j.paint.getAttribute('data-cg-slot'),'someone-else');
});
test('an unsupported or failed route drops the startup canvas once the app is mounted',async()=>{
  const session={active(){return true;},location:{origin:'https://trial.cognigy.ai',pathname:'/project/P/A/functions/1'},siteId:'trial',rev:1};
  for(const outcome of ['unsupported','throws']) {
    const h=harness({initial:'dark',session,appContainer:{}});
    h.environment.CogGraphiteAdapters.qualify=()=>{if(outcome==='throws')throw new Error('collision');return {applied:false};};
    await flush();
    assert.equal(h.root.hasAttribute('data-cg-startup'),false,outcome);assert.equal((await h.status()).status,'unsupported');
  }
  // Still mounting, or a supported route still loading: keep the canvas so the page does not flash light.
  const m=harness({initial:'dark',session,appContainer:null});
  m.environment.CogGraphiteAdapters.qualify=()=>({applied:false});await flush();
  assert.equal(m.root.getAttribute('data-cg-startup'),'dark');
  const l=harness({initial:'dark',session,appContainer:{}});
  l.environment.CogGraphiteAdapters.qualify=()=>({applied:false,partial:true,failedFamilies:[],retryFamilies:[]});await flush();
  assert.equal(l.root.getAttribute('data-cg-startup'),'dark');
  // Bare /admincenter only redirects to /admincenter/dashboard: keep the canvas through the redirect.
  // The retired project /dashboard likewise only redirects to /projects, and bare /admincenter/opscenter to its overview.
  for(const pathname of ['/admincenter','/admincenter/','/admincenter/opscenter','/admincenter/opscenter/','/project/P/A/dashboard','/project/P/A/dashboard/']) {
    const a=harness({initial:'dark',session:{...session,location:{origin:session.location.origin,pathname}},appContainer:{}});
    a.environment.CogGraphiteAdapters.qualify=()=>({applied:false});await flush();
    assert.equal(a.root.getAttribute('data-cg-startup'),'dark',pathname);
  }
  for(const pathname of ['/project/P/A/dashboard/x','/admincenter/x']) {
    const a=harness({initial:'dark',session:{...session,location:{origin:session.location.origin,pathname}},appContainer:{}});
    a.environment.CogGraphiteAdapters.qualify=()=>({applied:false});await flush();
    assert.equal(a.root.hasAttribute('data-cg-startup'),false,pathname);
  }
});
test('navigation retains the outgoing theme until commit and reports actual mode',async()=>{
  const h=harness({initial:'dark'});await flush();h.nav.navigate();assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');
  h.nav.navigatesuccess();await flush();const status=await h.status(42);
  assert.equal(status.requestId,42);assert.equal(status.siteId,'trial');assert.equal(status.savedMode,'dark');assert.equal(status.appliedMode,'dark');
});
test('ordinary pageshow preserves startup paint; restored documents still refresh',async()=>{
  const h=harness({initial:'dark'});await flush();const count=h.qualifications.length;
  h.events.pageshow({persisted:false});assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');await flush();
  assert.equal(h.qualifications.length,count);
  h.events.pagehide();h.stored('native');h.events.pageshow({persisted:true});await flush();assert.equal(h.root.attrs.size,0);
});
test('a BFCache pagehide keeps paint so Back restores dark, then requalifies or clears',async()=>{
  const h=harness({initial:'dark'});await flush();h.root.setAttribute('data-cg-startup','dark');
  h.events.pagehide({persisted:true});
  assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');assert.equal(h.root.getAttribute('data-cg-startup'),'dark');assert.ok(h.paint.attrs.size>0);
  const count=h.qualifications.length;h.events.pageshow({persisted:true});
  assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');assert.ok(h.paint.attrs.size>0);
  await flush();assert.ok(h.qualifications.length>count);assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');
  h.events.pagehide({persisted:true});h.stored('native');h.events.pageshow({persisted:true});await flush();
  assert.equal(h.root.hasAttribute('data-cg-palette'),false);assert.equal(h.paint.attrs.size,0);
});
test('partial qualification retains activation but clears it if no owner survives',async()=>{
  const h=harness({initial:'dark'});await flush();
  let activationDuringQualification;
  h.environment.CogGraphiteAdapters.qualify=()=>{activationDuringQualification=h.root.getAttribute('data-cg-palette');return {applied:false};};
  const inspector={nodeType:1,closest(s){return s==='#editSidebarWrapper,.MuiAutocomplete-popper,body > div[role="dialog"][x-placement]'?this:null;}};
  h.mutate([{type:'attributes',attributeName:'class',target:inspector}]);await flush();
  assert.equal(activationDuringQualification,'graphite-v3');assert.equal(h.paint.getAttribute('data-cg-slot'),'panel');
  const chart={nodeType:1,closest(s){return s==='#flowChartEditorTabContent'?this:null;}};
  h.mutate([{type:'attributes',attributeName:'class',target:chart}]);await flush();assert.equal(h.paint.attrs.size,0);assert.equal(h.root.attrs.size,0);
  assert.equal((await h.status()).status,'unsupported');
});
test('Original skips mutation traversal and qualifies current DOM when Dark is selected',async()=>{
  const h=harness();await flush();
  const target={nodeType:1,closest(){throw new Error('Original must not traverse owners');}};
  h.mutate([{type:'attributes',attributeName:'class',target}]);await flush();assert.equal(h.qualifications.length,0);
  h.set('dark');await flush();assert.equal(h.qualifications.length,1);
});
test('status reads preserve settled paint and reconcile an unannounced preference',async()=>{
  const h=harness({initial:'dark'});await flush();const count=h.qualifications.length;
  const first=await h.status(1),second=await h.status(2);
  assert.equal(h.qualifications.length,count);assert.equal(second.appliedMode,'dark');
  assert.equal(h.root.getAttribute('data-cg-build'),first.candidateId);assert.equal(first.candidateId,'development');assert.equal(first.protocolVersion,1);
  assert.deepEqual(Array.from(first.activeFamilies),['chart']);
  assert.equal(first.routeFamily,'unmapped');
  h.stored('native');assert.equal((await h.status(3)).savedMode,'native');assert.equal(h.paint.attrs.size,0);
  h.stored('dark');assert.equal((await h.status(4)).appliedMode,'dark');assert.equal(h.qualifications.length,count+1);
});
test('only affected paint families requalify; transforms and excluded trees are ignored',async()=>{
  const h=harness({initial:'dark'});await flush();const count=h.qualifications.length;
  let style='transform: translate(1px, 2px)';
  const target={nodeType:1,matches(){return false;},closest(selector){return selector==='#flowChartEditorTabContent'?this:null;},getAttribute(){return style;}};
  h.mutate([{type:'attributes',attributeName:'style',oldValue:'transform: translate(0px, 0px)',target}]);await flush();assert.equal(h.qualifications.length,count);
  style='background-color: red';h.mutate([{type:'attributes',attributeName:'style',oldValue:'',target}]);await flush();assert.deepEqual(h.qualifications.at(-1),['chart']);
  const current=h.qualifications.length;
  const editor={nodeType:1,closest(selector){return selector.includes('.monaco-editor')?this:null;}};
  h.mutate([{type:'childList',target:editor,addedNodes:[],removedNodes:[]}]);await flush();assert.equal(h.qualifications.length,current);
  const toggle={nodeType:1,closest(selector){return selector==='#interactionPanel'?this:null;}};
  h.mutate([{type:'attributes',attributeName:'class',target:toggle}]);await flush();assert.deepEqual(h.qualifications.at(-1),['chat']);
});
test('mutation bursts stop scanning families already dirty and stop after an app identity change',async()=>{
  const h=harness({initial:'dark'});await flush();
  let scans=0;
  const node={nodeType:1,matches(s){if(s==='#flowChartEditorTabContent')scans++;return s==='#flowChartEditorTabContent';},querySelector(s){if(s==='#flowChartEditorTabContent')scans++;return null;}};
  const target={nodeType:1,closest(s){if(s==='#flowChartEditorTabContent'){scans++;return this;}return null;}};
  const records=Array.from({length:50},()=>({type:'childList',target,addedNodes:[node],removedNodes:[node]}));
  h.mutate(records);await flush();assert.deepEqual(h.qualifications.at(-1),['chart']);
  assert.equal(scans,1,'chart owner scanned once per burst');
  const app={nodeType:1,matches(s){return s==='#app-container';},querySelector(){return null;},contains(){return false;}};
  const poisoned={nodeType:1,closest(s){if(s.includes('.monaco-editor'))return null;throw new Error('scanned after identity change');}};
  const count=h.qualifications.length;
  h.mutate([{type:'childList',target:{nodeType:1,closest(){return null;}},addedNodes:[app],removedNodes:[]},{type:'attributes',attributeName:'class',target:poisoned}]);await flush();
  assert.equal(h.qualifications.length,count+1);assert.equal(h.qualifications.at(-1),null);
});
test('agent hooks, alpha changes and slider interaction invalidate only relevant families',async()=>{
  const h=harness({initial:'dark'});await flush();
  const filter=h.observations[0].attributeFilter;
  for(const name of ['data-test','data-test-id','data-pa-id','aria-pressed','aria-owns','aria-controls','data-focus'])assert.ok(filter.includes(name));
  const owner={querySelector(){return {};}};
  const thumb={nodeType:1,closest(selector){if(selector==='div#mainContent .MuiSlider-thumb')return this;if(selector==='div#mainContent')return owner;if(selector.includes('main#mainContent[data-test'))return owner;return null;},getAttribute(){return 'opacity: .2';}};
  h.events.pointerover({target:thumb});await flush();assert.deepEqual(h.qualifications.at(-1),['agents']);
  h.events.focusout({target:thumb});await flush();assert.deepEqual(h.qualifications.at(-1),['agents']);
  h.mutate([{type:'attributes',attributeName:'style',oldValue:'opacity: .38',target:thumb}]);await flush();assert.deepEqual(h.qualifications.at(-1),['agents']);
  const option={nodeType:1,closest(selector){return selector.includes('.MuiAutocomplete-popper')?this:null;}};
  h.mutate([{type:'attributes',attributeName:'data-focus',target:option}]);await flush();assert.deepEqual(h.qualifications.at(-1),['agents','inspector']);
  h.events.pagehide();const count=h.qualifications.length;h.events.focusin({target:thumb});await flush();assert.equal(h.qualifications.length,count);
});
test('list linkage changes invalidate its menu dependency and lost roots retain ownership',async()=>{
  const h=harness({initial:'dark'});await flush();
  for(const attribute of ['id','role','aria-labelledby','aria-haspopup'])assert.ok(h.observations.at(-1).attributeFilter.includes(attribute));
  const trigger={nodeType:1,closest(selector){return selector==='main#mainContent,div#mainContent'?this:null;}};
  h.mutate([{type:'attributes',attributeName:'aria-haspopup',target:trigger}]);await flush();assert.deepEqual(h.qualifications.at(-1),['list','menu']);
  h.paint.nodeType=1;h.paint.closest=()=>null;
  h.mutate([{type:'attributes',attributeName:'id',target:h.paint}]);await flush();assert.deepEqual(h.qualifications.at(-1),['chart']);
});
test('dashboard SVG paints and period option mutations invalidate their owner',async()=>{
  const h=harness({initial:'dark'});await flush();
  for(const name of ['fill','stroke','opacity','data-value'])assert.ok(h.observations.at(-1).attributeFilter.includes(name));
  const plot={nodeType:1,closest(selector){return selector.includes('AgentDashboardHeader')?this:null;}};
  h.mutate([{type:'attributes',attributeName:'stroke',target:plot}]);await flush();assert.deepEqual(h.qualifications.at(-1),['dashboard']);
  const option={nodeType:1,closest(selector){return selector.includes('.MuiPopover-root')?this:null;}};
  h.mutate([{type:'attributes',attributeName:'data-value',target:option}]);await flush();assert.deepEqual(h.qualifications.at(-1),['dashboard','menu','global']);
});
test('resource header linkage and Snapshot hover invalidate dependent paint only',async()=>{
  const h=harness({initial:'dark'});await flush();h.environment.location.pathname='/project/a/b/snapshots';
  assert.ok(h.observations.at(-1).attributeFilter.includes('aria-describedby'));
  const header={nodeType:1,closest(selector){return selector==='[role="banner"]'?this:null;}};
  h.mutate([{type:'attributes',attributeName:'data-test',target:header}]);await flush();assert.deepEqual(h.qualifications.at(-1),['banner','list','menu']);
  const row={nodeType:1,closest(selector){return selector==='main#mainContent [role="row"]'?this:null;}};
  h.events.pointerover({target:row});await flush();assert.deepEqual(h.qualifications.at(-1),['list','menu']);
  h.events.pointerout({target:row});await flush();assert.deepEqual(h.qualifications.at(-1),['list','menu']);
  const cell={nodeType:1,closest(selector){return selector==='main#mainContent [role="row"]'?row:null;}};
  let before=h.qualifications.length;
  for(let i=0;i<5;i++){h.events.pointerout({target:cell,relatedTarget:row});await flush();h.events.pointerover({target:row,relatedTarget:cell});await flush();}
  assert.equal(h.qualifications.length,before,'crossings inside one row must not requalify');
  h.events.pointerout({target:cell,relatedTarget:null});await flush();assert.equal(h.qualifications.length,before+1);
  h.environment.location.pathname='/project/a/b/endpoints';const count=h.qualifications.length;h.events.pointerover({target:row});await flush();assert.equal(h.qualifications.length,count);
});
test('Settings anonymous main, portals and sliders retain scoped ownership',async()=>{
  const h=harness({initial:'dark'});await flush();h.environment.location.pathname='/project/a/b/settings';
  const setting={nodeType:1,closest(selector){return selector.includes('AgentSettingsHeader')?this:null;}};
  h.mutate([{type:'attributes',attributeName:'class',target:setting}]);await flush();assert.deepEqual(h.qualifications.at(-1),['settings']);
  h.events.pointerover({target:setting});await flush();assert.deepEqual(h.qualifications.at(-1),['settings']);
  const settingCount=h.qualifications.length;h.events.pointerover({target:setting,relatedTarget:setting});await flush();assert.equal(h.qualifications.length,settingCount);
  h.events.focusout({target:setting});await flush();assert.deepEqual(h.qualifications.at(-1),['settings']);
  const option={nodeType:1,closest(selector){return selector.includes('.MuiAutocomplete-popper')?this:null;}};
  h.mutate([{type:'attributes',attributeName:'aria-owns',target:option}]);await flush();assert.deepEqual(h.qualifications.at(-1),['settings','agents','inspector']);
  h.environment.location.pathname='/project/a/b/flows';const count=h.qualifications.length;
  h.mutate([{type:'attributes',attributeName:'class',target:setting}]);await flush();assert.equal(h.qualifications.length,count);
  h.environment.location.pathname='/project/a/b/settings';
  h.environment.CogGraphiteAdapters.qualify=(doc,loc,own)=>{own(h.paint,'data-cg-owner','settings','settings');return {applied:true};};
  h.set('dark');await flush();h.paint.nodeType=1;h.paint.closest=()=>null;
  const before=h.qualifications.length;
  h.environment.CogGraphiteAdapters.qualify=(doc,loc,own,only)=>{h.qualifications.push([...only]);return {applied:false};};
  h.mutate([{type:'attributes',attributeName:'class',target:h.paint}]);await flush();assert.equal(h.qualifications.length,before+1);assert.deepEqual(h.qualifications.at(-1),['settings']);
});
test('public marketing sites never activate or observe the page',async()=>{
  for(const origin of ['https://cognigy.com','https://www.cognigy.com']) {
    const h=harness({initial:'dark',origin});await flush();
    assert.equal(h.qualifications.length,0);assert.equal(h.observations.length,0);assert.equal(h.root.attrs.size,0);
  }
});
test('unexposed placeholder transitions retry once, survive unrelated paint, and cancel on teardown',async()=>{
  const h=harness({initial:'dark',retry:true});await flush();assert.equal(h.timers.size,1);
  const target={nodeType:1,closest(selector){return selector==='#flowChartEditorTabContent'?this:null;}};
  h.mutate([{type:'attributes',attributeName:'class',target}]);await flush();assert.equal(h.timers.size,1);
  h.runTimers();await flush();assert.equal(h.timers.size,0);
  h.set('dark');await flush();assert.equal(h.timers.size,1);h.set('native');await flush();assert.equal(h.timers.size,0);
  h.set('dark');await flush();h.events.pagehide();assert.equal(h.timers.size,0);
  const j=harness({initial:'dark',retry:true});await flush();j.nav.navigate();assert.equal(j.timers.size,0);
});
test('hidden tabs defer settlement without polling and requalify on visibility',async()=>{
  const h=harness({initial:'dark',retry:true});await flush();
  h.environment.document.visibilityState='hidden';h.events.visibilitychange();assert.equal(h.timers.size,0);
  const count=h.qualifications.length;h.set('dark');await flush();assert.equal(h.timers.size,0);
  h.environment.document.visibilityState='visible';h.events.visibilitychange();await flush();
  assert.equal(h.qualifications.length,count+2);assert.deepEqual(h.qualifications.at(-1),['chat']);assert.equal(h.timers.size,1);
  h.runTimers();assert.equal(h.timers.size,0);
});
test('continuous retryable mutations preserve a deadline and a refusal gets one settled recheck',async()=>{
  const h=harness({initial:'dark',retry:true});await flush();const deadline=[...h.timers.keys()][0];
  const target={nodeType:1,closest(selector){return selector==='#interactionPanel'?this:null;}};
  for(let i=0;i<3;i++){h.mutate([{type:'attributes',attributeName:'class',target}]);await flush();}
  assert.deepEqual([...h.timers.keys()],[deadline]);h.runTimers();assert.deepEqual(h.qualifications.at(-1),['chat']);assert.equal(h.timers.size,0);
  h.set('dark');await flush();assert.equal(h.timers.size,1);
  h.environment.CogGraphiteAdapters.qualify=()=>({applied:false,failedFamilies:['chat'],retryFamilies:[]});
  // A refusal on a mutation pass keeps the existing deadline; the settled recheck itself schedules nothing.
  h.mutate([{type:'attributes',attributeName:'class',target}]);await flush();assert.equal(h.timers.size,1);
  h.runTimers();await flush();assert.equal(h.timers.size,0);
});
test('higher contrast marks the root only while dark paint is applied and restores exactly',async()=>{
  const h=harness({initial:'dark'});await flush();assert.equal(h.root.getAttribute('data-cg-contrast'),null);
  h.contrast('more');await flush();assert.equal(h.root.getAttribute('data-cg-contrast'),'more');assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');
  h.contrast('standard');await flush();assert.equal(h.root.hasAttribute('data-cg-contrast'),false);assert.equal(h.root.getAttribute('data-cg-palette'),'graphite-v3');
  h.contrast('more');await flush();h.set('native');await flush();assert.equal(h.root.attrs.size,0);
  h.set('dark');await flush();assert.equal(h.root.getAttribute('data-cg-contrast'),'more');
  h.environment.CogGraphiteController.destroy();assert.equal(h.root.attrs.size,0);
});
test('higher contrast saved before load applies on the first qualification',async()=>{
  const h=harness({initial:'dark',defer:true});h.contrast('more');h.complete('dark');await flush();
  assert.equal(h.root.getAttribute('data-cg-contrast'),'more');
});function popupHarness() {
  let selected,storageListener,rejectWrite=false;const reads=[],writes=[];
  const element=()=>({textContent:'',disabled:true,dataset:{},addEventListener(event,fn){this[event]=fn;}});
  const host=element(),status=element(),fieldset=element();
  const inputs=['native','dark','system'].map(value=>({...element(),value,set checked(v){if(v)selected=value;}}));
  const document={querySelector(selector){return {'#host':host,'#status':status,'fieldset':fieldset}[selector]||inputs.find(x=>selector===`input[value="${x.value}"]`);},querySelectorAll(){return inputs;}};
  const chrome={runtime:{sendMessage:async()=>({ok:true})},tabs:{query:async()=>[{id:1}],sendMessage(tab,msg){return new Promise((resolve,reject)=>reads.push({msg,resolve,reject}));}},storage:{local:{set(value){writes.push(value);return rejectWrite?Promise.reject(new Error('Write rejected')):Promise.resolve();}},onChanged:{addListener(fn){storageListener=fn;}}}};
  vm.runInNewContext(fs.readFileSync(path.join(base,'popup.js'),'utf8'),{CogGraphiteCore:core,CogGraphiteBuild:{candidateId:'test-candidate',version:'0.11.0',protocolVersion:1},document,chrome});
  const reply=(index,mode,identity={candidateId:'test-candidate',version:'0.11.0',protocolVersion:1},extra={})=>reads[index].resolve({...identity,requestId:reads[index].msg.requestId,siteId:'trial',savedMode:mode,appliedMode:mode==='dark'?'dark':'native',status:mode==='dark'?'dark':'original',...extra});
  return {reads,writes,status,fieldset,reply,failWrites(value=true){rejectWrite=value;},disconnect(index){reads[index].reject(new Error('No receiver'));},selected:()=>selected,choose(mode){selected=mode;inputs.find(x=>x.value===mode).change();},external(){storageListener({'cogDepth.v1.trial':{}},'local');}};
}
test('choosing System restores automatic System mode',async()=>{
  const h=popupHarness();await flush();h.reply(0,'dark');await flush();h.choose('system');await flush();
  assert.equal(h.writes.at(-1)['cogDepth.v1.trial'].mode,'system');h.reply(1,'system');await flush();assert.equal(h.selected(),'system');
});
test('popup reports partial coverage only when a family was refused',async()=>{
  for(const [mode,refusedFamilies,text,tone] of [['dark',[],'Dark applied','on'],['system',[],'System · Dark','on'],['dark',['chat'],'Dark · some areas kept original','on']]) {
    const h=popupHarness();await flush();h.reply(0,mode,undefined,{status:'partial',refusedFamilies});await flush();
    assert.equal(h.status.textContent,text);assert.equal(h.status.dataset.tone,tone);
  }
});
test('popup rejects an older user choice acknowledgement',async()=>{
  const h=popupHarness();await flush();h.reply(0,'native');await flush();h.choose('dark');await flush();
  h.choose('native');h.reply(1,'dark');await flush();assert.notEqual(h.selected(),'dark');
  h.reply(2,'native');await flush();assert.equal(h.selected(),'native');assert.equal(h.status.textContent,'Original');
});
test('popup rejects out-of-order external storage status replies',async()=>{
  const h=popupHarness();await flush();h.reply(0,'native');await flush();
  h.external();await flush();h.external();await flush();
  h.reply(2,'dark');await flush();h.reply(1,'native');await flush();
  assert.equal(h.selected(),'dark');assert.equal(h.status.textContent,'Dark applied');
});
test('failed popup write restores acknowledged mode and allows retry',async()=>{
  const h=popupHarness();await flush();h.reply(0,'native');await flush();h.failWrites();h.choose('dark');await flush();
  assert.equal(h.selected(),'native');assert.equal(h.status.textContent,'Couldn’t save. Try again.');
  h.reply(1,'native');await flush();assert.equal(h.selected(),'native');assert.equal(h.fieldset.disabled,false);
  h.failWrites(false);h.choose('dark');await flush();h.reply(2,'dark');await flush();assert.equal(h.selected(),'dark');assert.equal(h.status.textContent,'Dark applied');
});
test('failed write reconciles a concurrent preference and preserves its error',async()=>{
  const h=popupHarness();await flush();h.reply(0,'native');await flush();h.failWrites();h.choose('dark');await flush();
  h.reply(1,'system');await flush();assert.equal(h.selected(),'system');assert.equal(h.status.textContent,'Couldn’t save. Try again.');
});
test('saved preference with no acknowledgement is not reported applied',async()=>{
  const h=popupHarness();await flush();h.reply(0,'native');await flush();h.choose('dark');await flush();h.disconnect(1);await flush();
  assert.equal(h.selected(),'dark');assert.equal(h.status.textContent,'Saved. Open Cognigy, or reload its tab');assert.equal(h.fieldset.disabled,true);
});
test('no receiver gives truthful recovery and leaves controls disabled',async()=>{
  const h=popupHarness();await flush();h.disconnect(0);await flush();assert.equal(h.status.textContent,'Open Cognigy, or reload its tab');assert.equal(h.fieldset.disabled,true);
});
test('older failed status cannot disconnect a newer acknowledged popup',async()=>{
  const h=popupHarness();await flush();h.reply(0,'native');await flush();h.external();await flush();h.external();await flush();
  h.reply(2,'dark');await flush();h.disconnect(1);await flush();assert.equal(h.status.textContent,'Dark applied');assert.equal(h.fieldset.disabled,false);assert.equal(h.selected(),'dark');
});
test('popup rejects legacy, mismatched candidate, version and protocol acknowledgements',async()=>{
  for(const identity of [{},{candidateId:'older',version:'0.11.0',protocolVersion:1},{candidateId:'test-candidate',version:'0.10.0',protocolVersion:1},{candidateId:'test-candidate',version:'0.11.0',protocolVersion:2}]) {
    const h=popupHarness();await flush();h.reply(0,'dark',identity);await flush();
    assert.equal(h.fieldset.disabled,true);
    assert.equal(h.status.textContent,'Reload Cognigy to use this version');assert.notEqual(h.selected(),'dark');
  }
});
test('manifest is confined to the exact AI building host',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'),'utf8'));
  assert.deepEqual(manifest.permissions,['storage','activeTab','scripting']);assert.deepEqual(manifest.optional_host_permissions,['https://*/*']);assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.content_scripts[0].matches,Object.keys(core.sites).map(o=>o+'/*'));
  assert.equal(manifest.content_scripts[0].all_frames,false);
  assert.equal(manifest.background.service_worker,'worker.js');assert.deepEqual(manifest.content_scripts[0].js,['sites.js','bootstrap.js']);assert.deepEqual(manifest.host_permissions,['https://trial.cognigy.ai/*']);
  // startup.css is declared statically only to fix @layer order; every rule must stay inert without data-cg-startup.
  assert.deepEqual(manifest.content_scripts[0].css,['startup.css']);
  const startupCss=fs.readFileSync(path.join(base,'startup.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  assert.match(startupCss,/^\s*@layer cg-dark;/);
  const selectors=startupCss.replace(/@layer cg-dark;/,'').replace(/@layer cg-dark\s*\{/g,'').replace(/@media[^{]*\{/g,'').split('{').slice(0,-1).map(x=>x.split('}').pop()).join(',').split(/,(?![^(]*\))/).map(x=>x.trim()).filter(Boolean);
  assert.ok(selectors.length>0);
  for(const sel of selectors)assert.match(sel,/^html\[data-cg-startup="(dark|system)"\]/,sel);
});

test('startup.css token overrides are gated off native reads and identical in dark and system copies',()=>{
  const css=fs.readFileSync(path.join(base,'startup.css'),'utf8');
  const blocks=[...css.matchAll(/html\[data-cg-startup="(dark|system)"\]([^{}]*)\{([^{}]*--[a-z0-9-]+:[^{}]*)\}/g)];
  const modes=blocks.filter(m=>m[2].includes('data-scope')).map(m=>m[1]);
  assert.deepEqual(modes.sort(),['dark','system']);
  for(const m of blocks)if(m[3].includes('--'))assert.ok(m[2].includes(':not([data-cg-native-read])'),'token rule must be inert during native reads');
  const body=mode=>blocks.find(m=>m[1]===mode&&m[2].includes('data-scope'))[3];
  assert.equal(body('dark'),body('system'));
});
test('theme CSS cannot change geometry or use unscoped paint',()=>{
  const allowed=new Set(['color','background-color','background-image','box-shadow','border-top-color','border-right-color','border-bottom-color','border-left-color','outline-color','text-decoration-color','caret-color','fill','stroke','scrollbar-color']);
  for(const name of ['application.css']) {
    const css=fs.readFileSync(path.join(base,name),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
    for(const rule of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
      assert.ok(rule[1].trim().startsWith(':root[data-cg-palette="graphite-v3"]'),name);
      assert.ok(!rule[1].includes('*'),name);
      for(const declaration of rule[2].split(';').filter(x=>x.trim())) {
        const [property,...value]=declaration.split(':');const prop=property.trim();
        const placeholderAlpha=prop==='opacity'&&rule[1].trim()===':root[data-cg-palette="graphite-v3"] [data-cg-slot~="placeholder"]::placeholder'&&value.join(':').trim()==='1!important';
        const placeholderTransition=prop==='transition'&&rule[1].trim()===':root[data-cg-palette="graphite-v3"] [data-cg-placeholder-guard]::placeholder'&&value.join(':').trim()==='color 0s,opacity 0s!important';
        assert.ok(allowed.has(prop)||placeholderAlpha||placeholderTransition,`${name}: ${prop}`);
      }
    }
  }
});


test('webkit scrollbar paint stays off unified-layout scrollers, which get colour-only scrollbar-color',()=>{
  // Any ::-webkit-scrollbar rule turns an overlay scrollbar into a classic gutter that takes layout space.
  const css=fs.readFileSync(path.join(base,'application.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  const rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].map(r=>({sel:r[1].trim(),body:r[2]}));
  const webkit=rules.filter(r=>r.sel.includes('::-webkit-scrollbar'));
  assert.equal(webkit.length,4);
  const newUi=':is([data-scope],[data-slot],[data-scope] [data-cg-slot],[data-radix-popper-content-wrapper] [data-cg-slot],[data-base-ui-portal] [data-cg-slot]):not(:has(#mainContent))';
  for(const r of webkit)assert.ok(r.sel.includes(':not('+newUi+')::-webkit-scrollbar'),r.sel);
  const color=rules.filter(r=>/scrollbar-color/.test(r.body));
  assert.ok(color.some(r=>r.sel.endsWith(':is('+newUi+')')&&/scrollbar-color:var\(--cg-control-border\) var\(--cg-shell\)!important/.test(r.body)));
  assert.ok(color.some(r=>r.sel.endsWith(':not('+newUi+')')&&/scrollbar-color:auto\s*$/.test(r.body)));
});

test('Insights history keeps qualified outgoing report until selected navigation commits',async()=>{
  const h=harness({initial:'native'});await flush();
  const nav=new Element(),main=new Element(),link=new Element();
  const oldPath='/insights/example/dashboard/nlu',nextPath='/insights/example/dashboard/goals';
  link.setAttribute('href',oldPath);nav.querySelector=()=>link;
  h.environment.location.pathname=oldPath;
  h.environment.document.querySelector=selector=>selector.startsWith('nav')?nav:selector.startsWith('main')?main:null;
  let calls=0;
  h.environment.CogGraphiteAdapters.qualify=(doc,loc,own)=>{calls++;own(nav,'data-cg-owner','insights','insights');own(nav,'data-cg-slot','shell','insights');own(main,'data-cg-slot','canvas','insights');return {applied:true};};
  h.set('dark');await flush();assert.equal(calls,1);
  h.environment.location.pathname=nextPath;h.nav.currententrychange();await flush();
  assert.equal(calls,1);assert.equal(main.getAttribute('data-cg-slot'),'canvas');
  link.setAttribute('href',nextPath);h.nav.navigatesuccess();await flush();assert.equal(calls,2);
  h.environment.location.pathname=oldPath;h.nav.currententrychange();await flush();assert.equal(calls,2);
  h.set('native');await flush();assert.equal(main.attrs.size,0);assert.equal(nav.attrs.size,0);
  h.set('dark');await flush();assert.equal(calls,3);
  h.environment.location.pathname='/insights/other/dashboard/nlu';h.nav.currententrychange();await flush();assert.equal(calls,4);
  h.environment.location.pathname='/insights/other/unsupported';h.nav.currententrychange();await flush();assert.equal(calls,5);
});
test('Insights history gap keeps status and refusals, and owes the next pass in full',async()=>{
  const h=harness({initial:'native'});await flush();
  const nav=new Element(),main=new Element(),link=new Element();
  const oldPath='/insights/example/dashboard/overview',nextPath='/insights/example/dashboard/business';
  link.setAttribute('href',oldPath);nav.querySelector=()=>link;
  h.environment.location.pathname=oldPath;
  h.environment.document.querySelector=selector=>selector.startsWith('nav')?nav:selector.startsWith('main')?main:null;
  const passes=[];
  h.environment.CogGraphiteAdapters.qualify=(doc,loc,own,only)=>{passes.push(only?[...only]:null);own(nav,'data-cg-slot','shell','insights');own(main,'data-cg-slot','canvas','insights');return {applied:true,partial:true,failedFamilies:['global']};};
  h.set('dark');await flush();assert.equal(passes.length,1);
  h.environment.location.pathname=nextPath;h.nav.currententrychange();await flush();
  assert.equal(passes.length,1);
  const gap=await h.status();
  assert.equal(gap.appliedMode,'dark');assert.equal(gap.status,'partial');assert.deepEqual(Array.from(gap.refusedFamilies),['global']);
  link.setAttribute('href',nextPath);h.events.change({target:{matches:()=>true}});await flush();
  assert.equal(passes.length,2);assert.equal(passes[1],null);
  assert.deepEqual(Array.from((await h.status()).refusedFamilies),['global']);
  h.events.change({target:{matches:()=>true}});await flush();assert.deepEqual(passes[2],['insights']);
});
test('routeFamily names the new-UI project routes and still refuses unknown ones',()=>{
  for(const slug of ['ai-agents-v2','knowledge-v2','simulator-v2','goals-v2','logs-v2','endpoints-v2','handover-providers-v2','connections-v2','functions-v2','playbooks-v2','nlu-settings','snapshot-2','copilot','ai-voice-providers','directory','contact-profiles'])
    assert.equal(core.routeFamily('trial','/project/a/b/'+slug),slug);
  assert.equal(core.routeFamily('trial','/project/a/b/not-a-page'),'unmapped');
});
test('routeFamily names the onboarding, wizard and endpoint detail sub-routes by their page',()=>{
  for(const [path,family] of [['/project/a/b','dashboard'],['/project/a/b/ai-voice-providers/llm','ai-voice-providers'],['/project/a/b/ai-voice-providers/llm/new','ai-voice-providers'],
    ['/project/a/b/knowledge-v2/new','knowledge-v2'],['/project/a/b/knowledge-v2/s/sources/new/file','knowledge-v2'],['/project/a/b/knowledge-v2/s/connectors','knowledge-v2'],
    ['/project/a/b/endpoints-v2/e/setup','endpoints-v2'],['/project/a/b/endpoints-v2/e/layout','endpoints-v2'],
    ['/project/a/b/flow/f/nlu/intents','flow-nlu'],['/project/a/b/flow/f/nlu/intent/i','flow-nlu']])
    assert.equal(core.routeFamily('trial',path),family);
});
test('AI Assist panel mutations requalify chat on workspace routes',async()=>{
  const h=harness({initial:'dark'});await flush();
  const panel={nodeType:1,matches(){return false;},querySelector(){return null;},closest(s){return s==='[data-platform-agent-root],[data-scope="platform-agent-microfrontend"][role="dialog"]'?this:null;}};
  for(const pathname of ['/projects','/admincenter/dashboard','/insights/a/dashboard/overview']) {
    h.environment.location.pathname=pathname;
    h.mutate([{type:'childList',target:panel,addedNodes:[],removedNodes:[]}]);await flush();h.runFrames();await flush();
    assert.deepEqual(h.qualifications.at(-1),['chat']);
  }
});
test('text-only edits inside an inked leaf do not requalify its family',async()=>{
  const owner='[data-platform-agent-root],[data-scope="platform-agent-microfrontend"][role="dialog"]';
  const leaf=new Element();Object.assign(leaf,{nodeType:1,matches(){return false;},querySelector(){return null;},closest(s){return s===owner?this:null;}});
  const token={nodeType:3,length:5,parentElement:leaf};leaf.childNodes=[token];
  const h=harness({initial:'dark',ink:leaf});await flush();h.environment.location.pathname='/projects';
  const run=async records=>{const before=h.qualifications.length;h.mutate(records);await flush();h.runFrames();await flush();return h.qualifications.length-before;};
  assert.equal(await run([{type:'characterData',target:token}]),0);
  assert.equal(await run([{type:'childList',target:leaf,addedNodes:[token],removedNodes:[{nodeType:3,length:3}]}]),0);
  // Emptying the text, or adding an element, still requalifies.
  assert.equal(await run([{type:'characterData',target:{nodeType:3,length:0,parentElement:leaf}}]),1);
  assert.equal(await run([{type:'childList',target:leaf,addedNodes:[{nodeType:1,matches(){return false;},querySelector(){return null;}}],removedNodes:[]}]),1);
  // An unmarked parent still requalifies on text changes.
  const plain={nodeType:1,matches(){return false;},querySelector(){return null;},closest:leaf.closest};
  assert.equal(await run([{type:'characterData',target:{nodeType:3,length:5,parentElement:plain}}]),1);
  assert.deepEqual(h.qualifications.at(-1),['chat']);
});
test('mutations inside sheet and drawer portals schedule the global family',async()=>{
  const h=harness({initial:'dark'});await flush();h.environment.location.pathname='/projects';
  for(const slot of ['sheet-content','drawer-content']) {
    const sel=`[data-slot="${slot}"]`;
    const target={nodeType:1,matches(){return false;},querySelector(){return null;},closest(s){return s.includes(sel)?this:null;}};
    const before=h.qualifications.length;
    h.mutate([{type:'childList',target,addedNodes:[],removedNodes:[]}]);await flush();h.runFrames();await flush();
    assert.equal(h.qualifications.length-before,1,slot);assert.deepEqual(h.qualifications.at(-1),['global']);
  }
});
test('menu and option hover fills are not border tokens and keep text roles at WCAG AA in Higher contrast',()=>{
  const css=fs.readFileSync(path.join(base,'application.css'),'utf8'),palette=fs.readFileSync(path.join(base,'palette.css'),'utf8');
  const block=sel=>{const start=palette.indexOf(sel+' {');assert.ok(start>=0,sel);const body=palette.slice(start,palette.indexOf('}',start));return Object.fromEntries([...body.matchAll(/--cg-([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m=>[m[1],m[2]]));};
  const baseTokens=block(':root[data-cg-palette="graphite-v3"]'),more={...baseTokens,...block(':root[data-cg-palette="graphite-v3"][data-cg-contrast="more"]')};
  const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
  const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  for(const slot of ['menu-item','agent-option','dashboard-option','settings-select-option']){
    const rule=css.match(new RegExp('\\[data-cg-slot~="'+slot+'"\\]:hover\\{([^}]*)\\}'));assert.ok(rule,slot);
    const token=rule[1].match(/background-color:var\(--cg-([\w-]+)\)/)[1];
    assert.notEqual(token,'border',slot);
    for(const [name,tokens] of [['default',baseTokens],['more',more]])for(const role of ['text','secondary','icon'])assert.ok(ratio(tokens[role],tokens[token])>=4.5,slot+' '+name+' '+role+' '+ratio(tokens[role],tokens[token]).toFixed(2));
    for(const role of ['text','secondary','muted','icon','accent','error'])assert.ok(ratio(more[role],more[token])>=4.5,slot+' more '+role);
  }
});
test('switch on state is painted in the accent hue, distinct from the off state in both palettes',()=>{
  const css=fs.readFileSync(path.join(base,'application.css'),'utf8'),palette=fs.readFileSync(path.join(base,'palette.css'),'utf8');
  const block=sel=>{const start=palette.indexOf(sel+' {');assert.ok(start>=0,sel);const body=palette.slice(start,palette.indexOf('}',start));return Object.fromEntries([...body.matchAll(/--cg-([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m=>[m[1],m[2]]));};
  const baseTokens=block(':root[data-cg-palette="graphite-v3"]'),more={...baseTokens,...block(':root[data-cg-palette="graphite-v3"][data-cg-contrast="more"]')};
  const token=slot=>{const m=[...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(r=>r[1].includes('[data-cg-slot~="'+slot+'"]')&&!r[1].includes(':hover'));assert.equal(m.length,1,slot);return m[0][2].match(/background-color:var\(--cg-([\w-]+)\)/)[1];};
  for(const part of ['thumb','track']){
    const on=token('switch-on-'+part),off=token('switch-off-'+part);
    assert.equal(on,'accent',part);
    for(const [name,tokens] of [['default',baseTokens],['more',more]])assert.notEqual(tokens[on].toUpperCase(),tokens[off].toUpperCase(),part+' '+name);
  }
});
test('slider halo follows live thumb state instead of a qualify-time snapshot, and interaction tints use palette tokens',()=>{
  const css=fs.readFileSync(path.join(base,'application.css'),'utf8'),adapters=fs.readFileSync(path.join(base,'adapters.js'),'utf8');
  assert.doesNotMatch(css+adapters,/agent-slider-halo/);
  const thumb=':root[data-cg-palette="graphite-v3"] [data-cg-slot~="agent-slider-thumb"]';
  const hover=css.indexOf('@media (hover:hover){'+thumb+':is(:hover:not(.Mui-disabled),.Mui-focusVisible){box-shadow:0 0 0 8px color-mix(in srgb,var(--cg-focus) 50%,transparent)!important}}');
  const active=css.indexOf(thumb+'.Mui-active:not(.Mui-disabled){box-shadow:0 0 0 14px color-mix(in srgb,var(--cg-focus) 50%,transparent)!important}');
  assert.ok(hover>=0&&active>hover,'state-keyed halo rules, active last so it wins while dragging');
  assert.match(css,/\[data-cg-slot~="resource-row"\]:hover\{background-color:color-mix\(in srgb,var\(--cg-accent\) 10%,transparent\)!important\}/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/rgb\((209 226 255|141 182 255)/);
});
