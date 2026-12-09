/* Tiny approved-host route gate. No DOM traversal/observer outside app routes. */
(() => {
  'use strict';
  if(window!==window.top)return;
  if(globalThis.CogGraphiteGate){globalThis.CogGraphiteGate.sync();return;}
  const sites=CogGraphiteSites;
  try{if(sites.address(location.origin,'').origin!==location.origin)return;}catch{return;}
  let entry=null,token=0,pending=null,disposed=false,readGeneration=0,syncRead=null;
  // destroy() always drops data-cg-startup, so a kept canvas is read first and put back.
  const stop=keepCanvas=>{token++;pending=null;const root=document.documentElement,canvas=keepCanvas?root?.getAttribute('data-cg-startup'):null;globalThis.CogGraphiteController?.destroy();if(!keepCanvas)root?.removeAttribute('data-cg-startup');else if(canvas)root.setAttribute('data-cg-startup',canvas);delete globalThis.CogGraphiteSession;};
  const eligible=()=>!disposed&&entry?.enabled&&sites.logicalPath(location,entry)!==null;
  function start() {
    // Orphaned by an extension update or reload: tear down instead of painting on.
    // Only once: a later navigation must not strip a re-joined copy's startup canvas.
    if(!chrome.runtime?.id){if(!disposed){disposed=true;stop();}return Promise.resolve({ok:false});}
    // An enabled site on an entry route (/, /login) keeps its startup canvas so
    // the client-side redirect into the app does not flash native white.
    if(!eligible()){stop(!disposed&&entry?.enabled===true);return Promise.resolve({ok:false});}
    if(globalThis.CogGraphiteController){globalThis.CogGraphiteController.route();return Promise.resolve({ok:true});}
    if(globalThis.CogGraphitePreloaded&&!globalThis.CogGraphiteStart)return Promise.resolve({ok:false});
    // Chrome has already delivered this bundle and its CSS on an approved app
    // route. Still validate the current registry before starting locally; do not
    // wait for a service-worker wake-up and three cross-process injections.
    if(globalThis.CogGraphitePreloaded&&globalThis.CogGraphiteStart) {
      const current=++token;pending=null;
      if(!gate.prepare(entry,current))return Promise.resolve({ok:false});
      gate.styles=true;globalThis.CogGraphiteStart();
      return Promise.resolve({ok:!!globalThis.CogGraphiteController});
    }
    if(pending)return pending;
    const current=++token;
    // A cold service worker can drop the first activation; one immediate resend avoids a page that stays native until refreshed.
    const activate=()=>chrome.runtime.sendMessage({type:'CG_ACTIVATE',rev:entry.rev,token:current}).catch(()=>({ok:false}));
    pending=activate().then(r=>r?.ok||current!==token||!eligible()?r:activate()).finally(()=>{if(current===token)pending=null;});
    return pending;
  }
  function sync() {
    // Static gate and registered bundle may arrive in either async storage
    // phase. Share their pending registry read; content startup resumes it.
    if(!syncRead)syncRead=readRegistry().finally(()=>{syncRead=null;});
    return syncRead.then(start);
  }
  async function readRegistry() {
    const generation=++readGeneration;
    try {
      const records=(await chrome.storage.local.get(sites.key))[sites.key];
      if(generation!==readGeneration||disposed)return;
      const next=Array.isArray(records)?records.find(e=>sites.valid(e)&&e.origin===location.origin):null;
      if(entry&&next?.rev!==entry.rev)stop();entry=next;
    } catch {if(generation===readGeneration){entry=null;stop();}}
  }
  const gate={styles:false,sync,prepare(record,current){
    if(!eligible()||current!==token||record.rev!==entry.rev||record.origin!==location.origin)return false;
    globalThis.CogGraphiteSession={siteId:sites.siteId(entry.origin),origin:entry.origin,basePath:entry.basePath,rev:entry.rev,active:()=>eligible()&&current===token,
      location:{get origin(){return 'https://trial.cognigy.ai';},get pathname(){return sites.logicalPath(location,entry)||'/';}}};
    return {styles:gate.styles};
  }};
  globalThis.CogGraphiteGate=gate;
  chrome.storage.onChanged.addListener((changes,area)=>{
    // No controller (e.g. a signed-out /login) listens for Original; drop the kept canvas here.
    const preference=area==='local'&&Object.hasOwn(changes,sites.preferenceKey(location.origin))?changes[sites.preferenceKey(location.origin)].newValue:undefined;
    if(preference?.mode==='native'&&!globalThis.CogGraphiteController)document.documentElement?.removeAttribute('data-cg-startup');
    if(area!=='local'||!Object.hasOwn(changes,sites.key))return;
    readGeneration++;
    const data=changes[sites.key].newValue;
    const next=Array.isArray(data)?data.find(e=>sites.valid(e)&&e.origin===location.origin):null;
    if(entry&&next?.rev!==entry.rev)stop();entry=next;start();
  });
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(sender.id!==chrome.runtime.id||message?.type!=='CG_ENSURE')return;
    sync().then(()=>respond({ok:!!globalThis.CogGraphiteController}),()=>respond({ok:false}));return true;
  });
  if(window.navigation)navigation.addEventListener('currententrychange',()=>start());
  // A BFCache-bound page keeps its paint and canvas; pageshow re-validates the
  // registry and stop() still clears it if the site was paused or removed.
  addEventListener('pagehide',event=>{disposed=true;readGeneration++;if(!event?.persisted)stop();});
  addEventListener('pageshow',event=>{if(event.persisted){disposed=false;sync();}});
  // A fresh trial install may be awaiting the worker's initial registry write.
  sync();
})();
