/* Synthetic performance contracts. Built from tracked sources only (no account capture).
 * Hard assertions are structural: marker writes per resolve stay bounded and a scoped portal
 * resolve re-runs only the families the owners map in content.js gives for it.
 * Timing is advisory: it is reported against a generous budget and never fails the run. */
document.querySelector('#run').addEventListener('click',async()=>{
  const rt=FixtureRuntime,calls=FixturePerformance.calls,box=document.querySelector('#sandbox'),results=[],advisory=[];
  const wait=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
  const check=(name,pass,details)=>results.push({name,pass:!!pass,...(details&&!pass?{details}:{})});
  const ROWS=2000,NODES=1500,BURST=500;
  // Advisory budgets: about 5x the local full-pass measurement, so a slow CI runner stays green.
  const BUDGET_MS={projects:1750,'flow editor':1550,'module list':1900};
  const W='rgb(255, 255, 255)',ink='rgb(17, 24, 39)',ink2='rgb(31, 41, 55)',sub='rgb(75, 85, 99)',line='rgb(229, 231, 235)',muted='rgb(107, 114, 128)',borderG='rgb(156, 163, 175)';
  const svg=c=>'<svg aria-hidden="true" style="color:'+c+';width:16px;height:16px"></svg>';
  const btn=(label,bg)=>'<button data-slot="button" data-variant="ghost" aria-label="'+label+'" style="color:'+ink+';background-color:'+(bg||'transparent')+'">'+svg(ink)+'</button>';
  const times=(n,make)=>{let out='';for(let i=0;i<n;i++)out+=make(i);return out;};
  const unified=main=>'<div id="app-container"><div id="platform-agent-app-wrapper"><div style="background-color:'+W+'"><div data-unified-layout-root="true" data-layout="cognigy-c26">'
    +'<div data-unified-layout-sidebar="true"><div><div data-scope="sidebar-microfrontend" style="background-color:'+W+'"><div data-slot="sidebar-wrapper"><div data-slot="sidebar" data-testid="sidebar"><div data-slot="sidebar-container" style="border-right:1px solid '+line+'"><div data-sidebar="sidebar" data-slot="sidebar-inner" style="background-color:'+W+'">'
    +'<div data-slot="sidebar-header" data-sidebar="header"><button data-slot="popover-trigger" data-sidebar="menu-button" data-active="false" style="color:'+ink2+';background-color:transparent"><span style="color:'+ink2+'">Select project</span></button></div>'
    +'<div data-slot="sidebar-content" data-sidebar="content"><div data-slot="collapsible"><button data-slot="sidebar-menu-button" data-sidebar="menu-button" data-active="true" style="color:rgb(11, 35, 61);background-color:transparent">'+svg('rgb(11, 35, 61)')+'<span style="color:rgb(11, 35, 61)">Design</span></button></div></div>'
    +'<div data-slot="sidebar-footer" data-sidebar="footer"><div role="none" data-slot="sidebar-separator" style="background-color:rgb(209, 213, 219)"></div><span data-slot="avatar-fallback" style="background-color:rgb(18, 107, 206);color:'+W+'">ZR</span></div>'
    +'</div></div></div></div></div></div></div>'
    +'<div style="border-bottom:1px solid '+line+'"><div><div id="main-content-toolbar-root"><div data-scope="project-overview-microfrontend" style="background-color:'+W+'"><svg role="img" aria-label="Logo" style="color:'+ink+'"></svg></div></div></div>'
    +'<div><div data-scope="global-toolbar-microfrontend" style="background-color:'+W+'"><div style="background-color:'+W+'">'+btn('Toggle search bar')+btn('Toggle user menu')+'<button style="color:rgba(0, 0, 0, 0)"><span style="background-image:linear-gradient(red, blue);color:rgba(0, 0, 0, 0)">AI Assist</span></button></div></div></div></div>'
    +'<main>'+main+'</main></div></div></div></div>';
  const card=i=>'<div data-slot="card" style="background-color:'+W+';border:1px solid '+line+'"><span aria-hidden="true" style="background-color:rgba(18, 107, 206, 0.1);color:rgb(23, 23, 23)">'+svg('rgb(23, 23, 23)')+'</span>'
    +'<span data-slot="badge" style="background-color:rgb(238, 240, 251);color:rgb(59, 67, 159)">Recent</span><a href="#" style="color:'+ink+'"><span style="color:'+ink+'">Item '+i+'</span></a><span style="color:'+sub+'">Opened '+i+' days ago</span></div>';
  const home=n=>'<div data-scope="project-overview-microfrontend" style="background-color:'+W+'"><div style="background-color:rgb(249, 250, 251)"><a href="#mainContent" style="background-color:'+W+';color:'+ink+'">Skip</a>'
    +'<nav aria-label="Projects" style="background-color:'+W+';border-right:1px solid '+line+'"><span style="color:'+sub+'">Projects</span>'+btn('Pin projects sidebar','rgb(229, 242, 255)')
    +'<div data-slot="input-group" role="group" style="background-color:'+W+';border:1px solid rgb(209, 213, 219)"><input aria-label="Search" style="color:'+ink2+'"></div>'
    +'<ul aria-label="All projects"><li><a href="#" style="color:'+ink+'"><span style="color:'+ink2+'">Alpha</span></a></li></ul></nav>'
    +'<div id="mainContent"><h1 style="color:'+ink+'">Good morning</h1><p style="color:rgb(55, 65, 81)">Caught up</p>'+times(n,card)+'</div></div></div>';
  const editor=n=>'<div role="banner" style="background-color:'+W+'"><a id="flowChartEditorTabItem" href="#" style="color:rgb(11, 35, 61)">Chart</a></div>'
    +'<div id="flowChartEditorTabContent"><div id="chart" class="chart" style="background-color:rgb(245, 249, 254)"><div id="chartEditor" style="background-color:rgb(249, 250, 251)"><div id="chartContent" style="background-color:rgb(249, 250, 251)">'
    +'<svg style="position:absolute;width:100px;height:100px"><path style="fill:none;stroke:'+borderG+'"></path></svg>'
    +times(n,i=>'<div class="chartNode" role="button"><div class="chartNode-normal" style="background-color:'+W+'"><p id="nodeLabelFor-'+i+'" class="MuiTypography-root" style="color:'+ink2+'">Node '+i+'</p><div style="background-color:'+W+'"><p class="MuiTypography-root" style="color:'+muted+'">Detail '+i+'</p></div></div></div>')
    +'<button aria-label="Add node after node: A" style="background-color:'+W+';color:rgba(0, 0, 0, 0.54);border:1px solid '+muted+'">'+svg('rgba(0, 0, 0, 0.54)')+'</button></div></div>'
    +'<div><button style="background-color:'+W+';color:'+ink2+';border:1px solid '+line+'">Flow</button></div></div></div>'
    +'<div id="editSidebarWrapper" role="region" aria-labelledby="editSidebarTitle" data-test="EditSidebar" style="background-color:'+W+'"><h2 id="editSidebarTitle" class="MuiTypography-root" style="color:'+ink2+'">Edit Node</h2><p style="color:'+muted+'">Flow Agent</p>'
    +'<input data-slot="input" aria-label="Value" style="background-color:'+W+';color:'+ink2+'"></div>';
  const moduleList=n=>'<div data-scope="x-microfrontend" style="background-color:'+W+'"><table><thead style="background-color:'+W+'"><tr><th style="background-color:rgb(229, 231, 235)"><button data-slot="button" style="color:'+ink2+';background-color:transparent">Name</button></th></tr></thead>'
    +'<tbody>'+times(n,i=>'<tr style="background-color:transparent"><td style="background-color:'+W+'"><span data-slot="badge" style="background-color:rgb(239, 251, 241);color:rgb(24, 99, 41)">Ok</span><span style="color:'+ink+'">Locale '+i+'</span></td></tr>')+'</tbody></table></div>';
  const popoverShell='<div data-radix-popper-content-wrapper=""><div data-slot="popover-content" role="dialog" style="background-color:'+W+';border:1px solid rgb(209, 213, 219)"><div style="color:'+muted+'">Projects</div><input aria-label="Search" style="background-color:'+W+';color:'+ink2+';border:1px solid rgb(209, 213, 219)"></div></div>';
  const popoverRow=i=>{const b=document.createElement('button');b.type='button';b.setAttribute('style','color:'+ink+';background-color:transparent');b.innerHTML='<span style="color:'+ink+'">Row '+i+'</span>';return b;};
  const slotCount=s=>document.querySelectorAll(s).length;
  const mount=(main,path)=>{rt.mode('native');box.innerHTML=unified(main);rt.route(path);rt.mode('dark');};
  const full=since=>calls.slice(since).filter(c=>!c.families);
  const owns=list=>list.reduce((a,c)=>a+c.owns,0);
  const measure=async(name,main,path,verify)=>{
    const since=calls.length,qs=Document.prototype.querySelector;let layoutReads=0;
    // Count whole-document unified-layout lookups; qualify() reads it once per pass, never per controls() root.
    Document.prototype.querySelector=function(s){if(s==='[data-unified-layout-root]')layoutReads++;return qs.call(this,s);};
    try{mount(main,path);await wait();}finally{Document.prototype.querySelector=qs;}
    const passes=full(since),elements=document.querySelectorAll('*').length,writes=owns(passes),ms=passes.reduce((a,c)=>a+c.ms,0);
    check(name+': full resolve ran and painted',passes.length>=1&&verify());
    // Marker writes scale with what is painted: at most 3 per element of the page.
    check(name+': own() writes per full resolve stay bounded ('+writes+' for '+elements+' elements)',writes>0&&writes<=elements*3,{writes,elements});
    check(name+': a full mode toggle needs a bounded number of qualify passes ('+passes.length+')',passes.length<=3,{passes:passes.length});
    const resolves=calls.length-since;
    check(name+': unified-layout lookup runs once per resolve ('+layoutReads+' for '+resolves+')',layoutReads<=resolves,{layoutReads,resolves});
    advisory.push({name,elements,passes:passes.length,ownWrites:writes,qualifyMs:Math.round(ms),budgetMs:BUDGET_MS[name],withinBudget:ms<=BUDGET_MS[name]});
    return {elements,writes};
  };
  try {
    const home2k=await measure('projects',home(ROWS),'/projects',()=>slotCount('[data-slot="card"][data-cg-slot="panel"]')===ROWS);
    await measure('flow editor',editor(NODES),'/project/a/b/flow/f/chart/c',()=>slotCount('.chartNode-normal[data-cg-slot="node"]')===NODES&&document.querySelector('#chartContent').getAttribute('data-cg-slot')==='canvas');
    await measure('module list',moduleList(ROWS),'/project/a/b/locales',()=>slotCount('tbody tr[data-cg-slot~="c26-row"]')===ROWS);

    // Scoped portal resolve. A Radix portal matches only the owners entries 'c26-page' and 'global'
    // (content.js); on /projects the route filter leaves 'global', so no page family may re-run.
    mount(home(ROWS),'/projects');await wait();
    box.insertAdjacentHTML('beforeend',popoverShell);await wait();
    const content=document.querySelector('[data-slot="popover-content"]');
    check('portal popover is painted',content.hasAttribute('data-cg-slot'));
    const before=calls.length;
    // 500 mutations in one task reach one observer callback.
    for(let i=0;i<BURST;i++)content.append(popoverRow(i));
    await wait();
    const burst=calls.slice(before),allowed=new Set(['global']);
    check('portal burst resolves once, scoped (got '+burst.length+' resolves)',burst.length>=1&&burst.length<=2,{resolves:burst.length});
    check('portal burst re-runs only the owners-map families '+[...allowed].join(','),burst.every(c=>c.families&&c.families.every(f=>allowed.has(f))),burst.map(c=>c.families));
    const burstWrites=owns(burst);
    // The portal holds 500 buttons (about 3 markers each); the 2000 page cards must not be rewritten.
    check('portal burst writes stay bounded by the portal, not the page ('+burstWrites+' writes)',burstWrites<=BURST*3+50,{burstWrites,pageWrites:home2k.writes});
    check('portal burst rows are painted',content.querySelectorAll('[data-cg-text]').length>=BURST);
    advisory.push({name:'portal burst',mutations:BURST,passes:burst.length,ownWrites:burstWrites,qualifyMs:Math.round(burst.reduce((a,c)=>a+c.ms,0)),families:[...new Set(burst.flatMap(c=>c.families||[]))]});
    // Exact restoration at scale.
    rt.mode('native');await wait();
    check('Original restores the large page and the portal',![...document.querySelectorAll('*')].some(e=>[...e.attributes].some(a=>a.name.startsWith('data-cg-')&&!(e===document.documentElement&&a.name==='data-cg-startup'))));
  } catch(error){results.push({name:'performance exception',pass:false,error:String(error)});}
  document.querySelector('#results').textContent=JSON.stringify({boundary:'synthetic DOM; actual adapter/controller; Chrome and route doubles; timing advisory only',passed:results.filter(x=>x.pass).length,total:results.length,results,advisory},null,2);
});
