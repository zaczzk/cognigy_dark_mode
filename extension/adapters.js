/* Positive paint-slot registry, based on the 24 October native DOM survey.
 * A computed value is a compatibility guard ONLY, never the role classifier.
 * No project text, values, image sources or application state are read here.
 */
(() => {
  'use strict';
  const TRANSPARENT='rgba(0, 0, 0, 0)';
  const LIGHT=['rgb(255, 255, 255)','rgb(250, 250, 250)','rgb(249, 249, 254)','rgb(245, 246, 253)','rgb(248, 248, 248)'];
  const TEXT=['rgb(0, 0, 0)','rgb(37, 37, 37)','rgba(0, 0, 0, 0.87)','rgba(0, 0, 0, 0.8)','rgb(31, 41, 55)','rgb(17, 24, 39)','rgb(55, 65, 81)','rgb(11, 35, 61)'];
  const SECONDARY=['rgb(107, 114, 128)','rgb(143, 143, 153)','rgb(166, 166, 173)','rgba(0, 0, 0, 0.54)','rgb(117, 117, 117)','rgb(102, 102, 102)','rgb(75, 85, 99)'];
  const LINK=['rgb(11, 54, 148)','rgb(18, 107, 206)','rgb(61, 159, 255)'];
  // Persistent item states whose native light fill the state-tint slot replaces (application.css mirrors these plus :hover, :focus, :active and [data-highlighted]).
  const STATE_ON='[data-state="open"],[data-state="on"],[data-state="active"],[aria-selected="true"],[aria-current="page"]';
  const STATE_BG=/^(?:hover|focus|focus-visible|active|data-highlighted|data-\[highlighted\]|aria-selected|aria-\[selected=true\]|aria-\[current=page\]|data-\[state=(?:open|on|active)\]):bg-/;
  // A computed colour as [r,g,b,alpha] in sRGB 0-255: rgb(a), and the oklab/oklch of the Tailwind v4 palette. Null for any other notation.
  const rgbaOf=c=>{
    let m=/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(c);
    if(m)return [+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]];
    m=/^(oklab|oklch)\(([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([\d.]+))?\)$/.exec(c);if(!m)return null;
    let [L,A,B]=[+m[2],+m[3],+m[4]];
    if(m[1]==='oklch')[A,B]=[A*Math.cos(B*Math.PI/180),A*Math.sin(B*Math.PI/180)];
    const l=(L+0.3963377774*A+0.2158037573*B)**3,k=(L-0.1055613458*A-0.0638541728*B)**3,s=(L-0.0894841775*A-1.291485548*B)**3;
    const out=v=>Math.round(255*Math.min(1,Math.max(0,v<=0.0031308?12.92*v:1.055*v**(1/2.4)-0.055)));
    return [out(4.0767416621*l-3.3077115913*k+0.2309699292*s),out(-1.2684380046*l+2.6097574011*k-0.3413193965*s),out(-0.0041960863*l-0.7034186147*k+1.707614701*s),m[5]===undefined?1:+m[5]];
  };
  // Role of a native ink on the dark theme: 'keep' when it already reads on the panel (#242A34, 4.5:1) and on the lightest hover fill (#434E60, 3:1),
  // a text role for a neutral dark tone, the theme hue role (accent, error, success...) for a saturated one, 'muted' for faint ink.
  // Only an unparseable colour returns null (refuse): one unfamiliar shade must never cost a whole page its paint.
  const inkRole=c=>{
    if(TEXT.includes(c))return 'text';if(SECONDARY.includes(c))return 'secondary';if(LINK.includes(c))return 'accent';if(c==='rgb(227, 41, 38)')return 'error';
    const v=rgbaOf(c);if(!v)return null;
    const [r,g,b,a]=v;
    // Fully transparent ink (text drawn by a clipped background, or hidden) has no role of its own.
    if(a===0)return null;
    const lin=v=>(v/=255)<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;
    // Alpha is blended over the panel.
    const mix=(v,bg)=>a*v+(1-a)*bg,L=0.2126*lin(mix(r,36))+0.7152*lin(mix(g,42))+0.0722*lin(mix(b,52));
    if((L+0.05)/0.0728>=4.5&&(L+0.05)/0.1249>=3)return 'keep';
    if(a<0.3)return 'muted';
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
    if(d<=40){const strength=a*(1-hi/255);return strength>=0.6?'text':strength>=0.4?'secondary':'muted';}
    const h=(60*(hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)+360)%360;
    return h<15||h>=345?'error':h<45?'orange':h<70?'warning':h<165?'success':h<195?'teal':h<250?'accent':h<275?'indigo':h<300?'violet':'pink';
  };
  // An opaque light native surface (a field, chip or code tag the adapters do not know) stays native.
  const lightOpaque=c=>{const m=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(c);return !!m&&Math.min(+m[1],+m[2],+m[3])>=200;};
  // Background-image layers split at top-level commas, and the alpha of a CSS colour (1 when it has none).
  const layers=img=>{const out=[];let depth=0,start=0;for(let i=0;i<img.length;i++){const ch=img[i];if(ch==='(')depth++;else if(ch===')')depth--;else if(ch===','&&!depth){out.push(img.slice(start,i).trim());start=i+1;}}out.push(img.slice(start).trim());return out;};
  const alphaOf=c=>{const m=/\/\s*([\d.]+)\)$/.exec(c)||/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(c);return m?+m[1]:1;};
  // A light fill drawn only with images: a solid light bottom layer, every layer above it a faint (alpha <= .15) tint.
  const imageFill=img=>{
    const ls=layers(img);if(ls.length<2||!ls.every(l=>/^linear-gradient\(/.test(l)))return false;
    const base=/^linear-gradient\((rgb\(\d+, \d+, \d+\)), (rgb\(\d+, \d+, \d+\))\)$/.exec(ls[ls.length-1]);
    if(!base||base[1]!==base[2]||!lightOpaque(base[1]))return false;
    return ls.slice(0,-1).every(l=>{const cs=l.match(/(?:rgba?|color|oklab|oklch)\([^()]*\)/g)||[];return cs.length>0&&cs.every(c=>alphaOf(c)<=0.15);});
  };
  const nearWhite=c=>{const m=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(c);if(!m)return false;const v=[+m[1],+m[2],+m[3]];return Math.min(...v)>=244&&Math.max(...v)-Math.min(...v)<=10;};
  const PROTECTED='.monaco-editor, .c26-legacy-token-chip, .MuiAvatar-root, iframe, video, canvas, [data-1password-root], [data-codex-overlay], [data-cg-native]';
  const AGENT_GRADIENT='linear-gradient(rgb(236, 245, 254) 3.67%, rgb(255, 255, 255) 42.49%)';
  const AGENT_SHADOW='rgba(18, 107, 206, 0.1) 0px 8px 16px 0px, rgb(255, 255, 255) 0px 0px 0px 2px inset';
  const AVATAR_SHADOW='rgba(18, 107, 206, 0.3) 12px 12px 25px 0px, rgba(18, 107, 206, 0.15) 4px 4px 8px 0px';
  const unique=(doc,s)=>{const nodes=doc.querySelectorAll(s);return nodes.length===1?nodes[0]:null;};
  // Weak identities retain only previously committed Audit tooltips through native exit.
  const auditTooltipLinks=new WeakMap(),agentTooltipLinks=new WeakMap();
  function qualify(doc, loc, own, only=null,diagnostics=false) {
    const pendingAuditTooltipLinks=[],pendingAgentTooltipLinks=[];
    // All qualification reads precede the commit below. These caches live for
    // one synchronous pass only; no native style survives a later mutation.
    const styles=new WeakMap(),animations=new WeakMap(),paints=new WeakMap(),safety=new WeakMap();
    // Verified media islands (image tiles) stay native with their whole subtree.
    const islands=[];
    const safe=el=>{
      if(islands.some(island=>island.contains(el)))return false;
      if(!safety.has(el))safety.set(el,!el.closest(PROTECTED) && !el.closest(':disabled, [aria-disabled="true"], .Mui-disabled'));
      return safety.get(el);
    };
    const getComputedStyle=(el,pseudo=null)=>{
      let entries=styles.get(el);if(!entries){entries=new Map();styles.set(el,entries);}
      if(!entries.has(pseudo))entries.set(pseudo,globalThis.getComputedStyle(el,pseudo));
      return entries.get(pseudo);
    };
    let indexedAnimations=false;
    const nativeAnimations=(el,subtree=false)=>{
      // Snapshot active effects once during this synchronous, read-only pass.
      // CSS settings alone cannot prove that a running transition has ended.
      // Callers match exact effect targets/pseudo-elements, so no descendant
      // enumeration is needed after the document's native animation snapshot.
      if(typeof doc.getAnimations==='function') {
        if(!indexedAnimations) {
          for(const animation of doc.getAnimations()) {
            const target=animation.effect?.target;if(!target)continue;
            if(!animations.has(target))animations.set(target,[]);
            animations.get(target).push(animation);
          }
          indexedAnimations=true;
        }
        return animations.get(el)||[];
      }
      let entries=animations.get(el);if(!entries){entries=new Map();animations.set(el,entries);}
      if(!entries.has(subtree))entries.set(subtree,el.getAnimations?.({subtree})||[]);
      return entries.get(subtree);
    };
    // Read the destination of native paint transitions rather than a transient
    // mixed colour. Animation timing and application styles stay untouched.
    function paintValue(el,property,pseudo=null) {
      let entries=paints.get(el);if(!entries){entries=new Map();paints.set(el,entries);}
      const key=(pseudo||'')+':'+property;
      if(entries.has(key))return entries.get(key);
      const current=getComputedStyle(el,pseudo)[property];
      const cssProperty=property.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
      const transition=nativeAnimations(el,!!pseudo).find(a=>a.transitionProperty===cssProperty&&a.effect?.target===el&&(a.effect.pseudoElement||null)===pseudo);
      if(!transition){entries.set(key,current);return current;}
      const frames=transition.effect.getKeyframes();
      const value=frames.length===2&&transition.playbackRate===1&&transition.effect.getTiming().direction==='normal'
        ?frames[1][property]??current:'unqualified-transition';
      entries.set(key,value);return value;
    }
    let applied=0, partial=false;
    let family='shell';
    const enabled=name=>!only||only.has(name);
    const plans=[];
    const boundaries=[];
    const rejected=new Set(),refusalSites=new Map();
    // Diagnostics only: remember the adapters.js line of each family's first refusal.
    if(diagnostics){const add=rejected.add.bind(rejected);rejected.add=f=>{if(!refusalSites.has(f))refusalSites.set(f,/:(\d+):\d+\)?$/.exec((new Error().stack||'').split('\n')[2]||'')?.[1]||'?');return add(f);};}
    const retryFamilies=new Set();
    const slotted=new WeakSet(),texted=new WeakSet(),c26roots=[];
    let c26Run=null;
    // Read once per pass: the DOM is not written until the commit loop, and controls() runs per card.
    const unifiedLayout=!!doc.querySelector('[data-unified-layout-root]');
    const plan=(el,name,value)=>{if(name==='data-cg-slot')slotted.add(el);else if(name==='data-cg-text')texted.add(el);plans.push([el,name,value,family]);};
    const slot=(el, value)=>{if(el && safe(el)) plan(el,'data-cg-slot',value);};
    const all=(root,s)=>Array.from(root.querySelectorAll(s)).filter(safe);
    const monoPaths=(svg,neutral)=>{
      const paths=Array.from(svg.querySelectorAll('path'));
      if(!paths.length||svg.querySelector('image,linearGradient,radialGradient')||!paths.every(p=>neutral.includes(getComputedStyle(p).fill)&&neutral.includes(getComputedStyle(p).stroke)))return;
      for(const p of paths){const g=getComputedStyle(p);if(g.fill!=='none')slot(p,'mono-fill');if(g.stroke!=='none')slot(p,'mono-stroke');}
    };
    const mono=svg=>monoPaths(svg,[...TEXT,...SECONDARY,'none']);
    // The two-tone wordmark: neutral-dark lettering plus the brand-blue dots. Only the lettering turns white; the blue stays.
    const logoInk=svg=>{
      const BLUE='rgb(54, 148, 252)',shapes=Array.from(svg.querySelectorAll('path,circle,rect,ellipse'));
      const fills=shapes.map(p=>getComputedStyle(p).fill);
      if(!shapes.length||svg.querySelector('image,linearGradient,radialGradient')||!fills.includes(BLUE)||!fills.every(f=>f===BLUE||f==='none'||TEXT.includes(f)))return;
      shapes.forEach((p,i)=>{if(TEXT.includes(fills[i]))slot(p,'logo-ink');});
    };
    const surface=(el,kind,allowed=LIGHT)=>{
      if(!el || !safe(el)) return false;
      const style=getComputedStyle(el);
      // A guard that accepts white accepts any near-white shade: Cognigy ships new off-whites (the unified layout's
      // rgb(245, 249, 254) banner) far more often than new surfaces. Tinted pales still need their exact value.
      const bg=paintValue(el,'backgroundColor');
      if(!(allowed.includes(bg)||allowed.includes('rgb(255, 255, 255)')&&nearWhite(bg))||style.backgroundImage!=='none') {partial=true;return false;}
      slot(el,kind);return true;
    };
    // Only items with no resting fill utility qualify; a persistent selected or open state may show its light fill now.
    // A passing hover or focus never qualifies an item, and switches and checkboxes keep their own fills.
    const stateTint=(e,dark)=>{if(!slotted.has(e)&&e.matches('a,button,li,[role="option"],[role="menuitem"],[role="tab"],[role="treeitem"]')&&!e.matches('[role="switch"],[role="checkbox"],[role="radio"],:hover,:focus,:active,[data-highlighted]')&&
          [...e.classList].some(c=>STATE_BG.test(c))&&![...e.classList].some(c=>/^bg-/.test(c))&&e.parentElement&&dark(e.parentElement)&&
          (paintValue(e,'backgroundColor')===TRANSPARENT||e.matches(STATE_ON)&&lightOpaque(paintValue(e,'backgroundColor')))&&getComputedStyle(e).backgroundImage==='none'){slot(e,'state-tint');return true;}return false;};
    const text=(el, role='text')=>{
      if(!safe(el)) return;
      const c=paintValue(el,'color');
      if(TEXT.includes(c)) plan(el,'data-cg-text',role);
      else if(SECONDARY.includes(c)) plan(el,'data-cg-text','secondary');
      else if(LINK.includes(c)) plan(el,'data-cg-text','accent');
      else {
        // An explicitly registered leaf may be inheriting an ancestor's native
        // colour transition after teardown. Refuse now; retry once after native
        // settlement, without treating equal computed colours as inheritance.
        for(let parent=el.parentElement;parent;parent=parent.parentElement) {
          if(nativeAnimations(parent).some(a=>a.transitionProperty==='color'&&a.effect?.target===parent&&a.effect.getComputedTiming().duration<=200)) {
            // A mid-transition ink takes the role of its current colour now (no refusal, no flash) and the settled retry
            // re-reads it once the transition ends; only an unparseable ink still refuses.
            const role=inkRole(c);
            if(role&&role!=='keep')plan(el,'data-cg-text',role);else if(!role)rejected.add(family);
            retryFamilies.add(family);break;
          }
        }
      }
    };
    // Only these registered text-bearing component slots may receive foreground.
    function componentText(root) {
      // A field Chrome has autofilled keeps the browser's own light-blue fill and dark ink: a native island, so its ink is not mapped.
      all(root,'.MuiTypography-root, .MuiFormLabel-root, .MuiFormLabel-root > span, .MuiInputBase-input, .MuiButton-label, .MuiTab-wrapper, .MuiTableCell-root, .MuiTableSortLabel-root, .MuiFormHelperText-root, .c26-legacy-cognigy-text-editable').forEach(e=>{if(!e.matches('input:-webkit-autofill'))text(e);});
      all(root,'.MuiIconButton-label > .MuiSvgIcon-root, .MuiListItemIcon-root > .MuiSvgIcon-root, .MuiListItemSecondaryAction-root > .MuiSvgIcon-root, .MuiAccordionSummary-expandIcon .MuiSvgIcon-root').forEach(e=>text(e,'icon'));
      all(root,'.MuiFormLabel-asterisk').forEach(e=>{if(paintValue(e,'color')==='rgb(227, 41, 38)')plan(e,'data-cg-text','error');});
      all(root,'.c26-legacy-cognigy-text-editable [data-slate-leaf="true"]').forEach(e=>text(e));
      all(root,'.c26-legacy-cognigy-text-editable [data-slate-leaf="true"] > [data-slate-string="true"], .MuiTab-wrapper > .MuiBadge-root > span:not(.MuiBadge-badge)').forEach(e=>text(e));
      all(root,'.c26-legacy-select-input-row > div > span').forEach(e=>text(e));
    }
    function controls(root) {
      componentText(root);
      if(unifiedLayout)c26roots.push([root,family]);
      // The observed yellow Deprecated badge remains a native semantic island.
      // Own its existing foreground explicitly so themed heading ink cannot leak in.
      for(const chip of all(root,'.MuiChip-root.MuiChip-sizeSmall')) {
        const label=unique(chip,':scope > .MuiChip-label.MuiChip-labelSmall');
        if(chip.childElementCount===1&&label&&!label.childElementCount&&paintValue(chip,'backgroundColor')==='rgb(255, 215, 90)'&&getComputedStyle(chip).backgroundImage==='none'&&
          paintValue(chip,'color')==='rgba(0, 0, 0, 0.87)'&&paintValue(label,'color')==='rgba(0, 0, 0, 0.87)'&&getComputedStyle(chip).opacity==='1') {
          slot(chip,'native-semantic-surface');plan(label,'data-cg-text','native-dark');
        }
      }
      all(root,'.MuiButton-containedPrimary').forEach(e=>{if(LINK.includes(paintValue(e,'backgroundColor')))slot(e,'primary');});
      all(root,'.MuiButton-textPrimary, .MuiButton-outlinedPrimary, .MuiIconButton-root').forEach(e=>{
        const bg=paintValue(e,'backgroundColor');
        if(bg===TRANSPARENT || LIGHT.includes(bg)) {slot(e,'button');text(e,'icon');}
        if(e.matches('.MuiButton-outlinedPrimary,.MuiIconButton-root')&&LIGHT.includes(bg))surface(e,'secondary-button');
      });
      all(root,'.MuiInputBase-root, .c26-legacy-cognigy-text-input-row').forEach(e=>{
        if(family==='utility'&&e.closest('[data-test="IntentTrainerHeader"]')&&unique(e,'[role="button"][aria-haspopup="listbox"][aria-labelledby="filterPresetsId"]')&&surface(e,'primary',[...LINK,'rgb(6, 28, 76)']))return;
        const agentEditable=e.matches('.c26-legacy-cognigy-text-input-row')&&
          unique(e,':scope > [data-test="CognigyTextEditableField"].c26-legacy-cognigy-text-editable');
        if(agentEditable&&!surface(agentEditable,'agent-editable',[TRANSPARENT,'rgb(236, 236, 237)']))rejected.add(family);
        const focusedAgent=['agents','settings','inspector','admin'].includes(family)&&e.matches('.MuiInputBase-root.MuiAutocomplete-inputRoot.Mui-focused')&&e.closest('[role="combobox"].Mui-focused');
        const focusedScenario=family==='utility'&&loc.pathname.endsWith('/simulator/create')&&root.matches('[data-test="SimulationEditorHeader"]')&&e.matches('.MuiInputBase-root.Mui-focused')&&unique(e,':scope > input#field-name,:scope > input#field-personaName,:scope > textarea#field-persona,:scope > textarea#field-mission,:scope > input#selectFieldForCustomTextName,:scope > textarea#selectFieldForCustomTextDescription,:scope > input#selectFieldForGoal');
        const trainerField=family==='utility'&&loc.pathname.endsWith('/trainer')&&e.closest('[data-test="IntentTrainerHeader"]')&&e.matches('.MuiInputBase-root.MuiAutocomplete-inputRoot')&&unique(e,'input:is(#flowSelectId,#intentSelectId,#recordsSelectId,#foundIntentSelectId,#foundSlotSelectId,#intentScoreSelectId)');
        const focusedKnowledge=family==='utility'&&loc.pathname.endsWith('/knowledge')&&root.id==='mainContent'&&unique(root,'.MuiStepper-root')&&e.matches('.MuiInputBase-root.MuiInput-root.Mui-focused')&&unique(e,':scope > input#field-name.MuiInputBase-input');
        const goalStepField=family==='utility'&&loc.pathname.endsWith('/goal/new')&&root.matches('.MuiDialog-paper[role="dialog"]')&&unique(root,'input#field-completionStep[type="checkbox"]')&&e.matches('.MuiInputBase-root')&&unique(e,':scope > input[id="field-name"], :scope > textarea[id="field-description"], :scope > input[id="field-metrics.duration.unit"]');
        const focusedHandover=family==='inspector'&&loc.pathname.endsWith('/handover-providers')&&root.id==='editSidebarWrapper'&&unique(root,'[role="radiogroup"][aria-labelledby="tileSelectLabel"]')&&e.matches('.MuiInputBase-root.MuiInput-root.Mui-focused')&&unique(e,':scope > input#field-name.MuiInputBase-input');
        const focusedSlot=family==='inspector'&&root.id==='editSidebarWrapper'&&e.matches('.MuiInputBase-root.MuiInput-root.Mui-focused')&&(loc.pathname.endsWith('/nlu/slots-filler')&&unique(e,':scope > input.MuiInputBase-input[id^="field-"]')||(loc.pathname.endsWith('/flows')&&unique(root,'input#field-flowGenerationInput.MuiSelect-nativeInput')||loc.pathname.endsWith('/large-language-models')&&unique(root,'input#selectFielProvider')&&unique(root,'input#selectFieldModel')||loc.pathname.endsWith('/lexicons')&&unique(root,'input#field-generateEntries.MuiSwitch-input')||loc.pathname.endsWith('/nlu-connectors')&&unique(root,'[role="radiogroup"][aria-labelledby="tileSelectLabel"]')||['functions','playbooks'].includes(loc.pathname.split('/').pop())&&root.querySelectorAll('input,textarea,select').length===1||loc.pathname.endsWith('/snapshots')&&unique(root,'textarea#field-newDescription'))&&unique(e,':scope > input#field-newName.MuiInputBase-input, :scope > textarea#field-description.MuiInputBase-input, :scope > textarea#field-newDescription.MuiInputBase-input'));
        // Native focus turns every Material field the same light grey; accept it for any single-control field.
        const focusedNode=e.matches('.MuiInputBase-root.Mui-focused')&&unique(e,':scope > :is(input,textarea):not([aria-hidden="true"]).MuiInputBase-input');
        const autocompleteHover=(family==='admin'||family==='inspector'&&(loc.pathname.endsWith('/nlu/slots-filler')||loc.pathname.endsWith('/large-language-models'))&&root.id==='editSidebarWrapper'||family==='utility'&&(loc.pathname.endsWith('/settings/configuration')&&root.id==='flowSettingsTabContent'||loc.pathname.endsWith('/simulator/create')&&root.matches('[data-test="SimulationEditorHeader"]')&&unique(e,'input#selectFieldForGoal'))) &&e.matches('.MuiInputBase-root.MuiAutocomplete-inputRoot.c26-legacy-select-input-row')&&e.closest('[role="combobox"].MuiAutocomplete-root')&&unique(e,'input.MuiAutocomplete-input');
        const wizardField=family==='project-index'&&e.matches('.MuiInputBase-root')&&e.closest('[data-test="AgentCreationWizard"] form[role="form"]')&&unique(e,':scope > input#field-name,:scope > input#selectField-locale');
        // Admin Center shows a few fields as pale-blue read-only boxes with an accent edge, and the
        // editable single-input fields of its side drawer (Create new User) on the same tint.
        // A Say node item editor popper draws its text rows on a pale blue.
        const itemRow=family==='inspector'&&e.matches('.c26-legacy-cognigy-text-input-row')&&!!e.closest('body > div[role="dialog"][x-placement] > form');
        // An opened NLU intent annotates a sentence with two pale-blue slot pickers (type and slot) below the sentence.
        const annotationField=family==='utility'&&/\/nlu\/intent\/[^/]+\/?$/.test(loc.pathname)&&e.matches('.MuiInputBase-root.MuiAutocomplete-inputRoot.c26-legacy-select-input-row')&&!!e.closest('[data-test^="IntentEditorExampleSentenceWrapper"] [data-test="SelectInputTextField"]')&&!!unique(e,'input.MuiAutocomplete-input')||
          // Its Default Reply text row sits on the same pale blue.
          family==='utility'&&/\/nlu\/intent\/[^/]+\/?$/.test(loc.pathname)&&e.matches('.c26-legacy-cognigy-text-input-row')&&!!unique(e,':scope > [data-test="CognigyTextEditableField"][contenteditable="true"][role="textbox"]');
        const adminReadonly=family==='admin'&&paintValue(e,'backgroundColor')==='rgb(240, 246, 253)'&&(getComputedStyle(e).borderLeftWidth==='4px'||root.id==='editSidebarWrapper'&&e.matches('.MuiInputBase-root.MuiInput-root')&&!!unique(e,':scope > input.MuiInputBase-input'));
        const fieldFill=paintValue(e,'backgroundColor');
        if(surface(e,'field',[...(lightOpaque(fieldFill)?[fieldFill]:[]),...LIGHT,TRANSPARENT,'rgb(245, 245, 246)',...(adminReadonly||itemRow||annotationField?['rgb(240, 246, 253)']:[]),...(wizardField||agentEditable||focusedAgent||focusedSlot||focusedNode||focusedHandover||focusedKnowledge||focusedScenario||autocompleteHover||goalStepField||trainerField?['rgb(236, 236, 237)']:[])])) {
          if(e.matches('.MuiInputBase-root')&&!e.querySelector(':scope > input:-webkit-autofill'))text(e);
          all(e,':scope > .MuiOutlinedInput-notchedOutline').forEach(outline=>slot(outline,'field-outline'));
        // An unknown opaque light field stays native, unless something inside it (adornment icons, buttons) was already themed.
        } else if(!lightOpaque(paintValue(e,'backgroundColor'))||getComputedStyle(e).backgroundImage!=='none'||e.querySelector('.MuiIconButton-root,svg'))rejected.add(family);
      });
      // Shared shadcn controls of the unified layout (identified by data-slot).
      if(unifiedLayout)all(root,'[data-slot="select-trigger"],[data-slot="input-group"],input[data-slot="input"],textarea[data-slot="textarea"]').forEach(e=>surface(e,'c26-field',[...LIGHT,'rgb(249, 250, 251)']));
      all(root,'.MuiAccordion-root').forEach(e=>{
        const lexiconGeneration=family==='inspector'&&root.id==='editSidebarWrapper'&&(loc.pathname.endsWith('/lexicons')&&unique(e,'input#field-generateEntries.MuiSwitch-input[type="checkbox"]')||loc.pathname.endsWith('/nlu/intents')&&unique(e,'button#flow-editor-toggle-field-shouldGenerateSentences[role="switch"]'));
        if(!surface(e,'panel',[...LIGHT,...(lexiconGeneration?['rgb(250, 252, 255)']:[])]))rejected.add(family);
      });
      all(root,'.MuiInputBase-root[role="search"] > .MuiSvgIcon-root').forEach(e=>text(e,'icon'));
      // Native .42 placeholder alpha cannot reach 4.5:1 on a dark field, even
      // with white ink. This pseudo-element alone uses the opaque muted token.
      all(root,'input.MuiInputBase-input[placeholder]').forEach(e=>{
        if(paintValue(e,'opacity','::placeholder')==='0.42')slot(e,'placeholder');
        else if(!(['admin','insights','utility'].includes(family)&&paintValue(e,'opacity','::placeholder')==='0')) {
          // Chromium does not expose every placeholder transition as an Animation. This placeholder stays native
          // (the rest of the family paints), and a settled retry slots it once its transition ends.
          const p=getComputedStyle(e,'::placeholder');
          if(p.transitionProperty.split(',').some(x=>['opacity','all'].includes(x.trim()))&&
            p.transitionDuration.split(',').every(x=>parseFloat(x)*(x.trim().endsWith('ms')?1:1000)<=200))retryFamilies.add(family);
        }
      });
      all(root,'.MuiTabs-indicator').forEach(e=>slot(e,'tab-indicator'));
      all(root,'.MuiTab-root').forEach(e=>slot(e,'tab'));
      // Keep switches/radio/slider native pending simultaneous-state acceptance.
      if(root.querySelector('.MuiSwitch-root,.MuiRadio-root,.MuiSlider-root'))partial=true;
    }
    function switches(root) {
          for(const toggle of all(root,'.MuiSwitch-root')) {
            const base=unique(toggle,'.MuiSwitch-switchBase');
            const thumb=unique(toggle,'.MuiSwitch-thumb');
            const track=unique(toggle,':scope > .MuiSwitch-track');
            const checkbox=unique(toggle,'input[type="checkbox"]');
            const checked=base?.classList.contains('Mui-checked');
            if(family==='utility'&&checkbox?.disabled&&base?.classList.contains('Mui-disabled')){partial=true;continue;}
            if(family==='inspector'&&loc.pathname.endsWith('/lexicons')&&checkbox?.id==='field-generateEntries'&&checkbox.disabled&&base?.classList.contains('Mui-disabled')){partial=true;continue;}
            if(family==='agents'&&/\/ai-agents\/edit\/[^/]+\/(?:persona|jobs(?:\/[^/]+)?)\/?$/.test(loc.pathname)&&checkbox?.id==='field-enableVoiceConfigs'&&checkbox.disabled&&base?.classList.contains('Mui-disabled')){partial=true;continue;}
            if(!base||!thumb||!track||!checkbox||checkbox.checked!==checked||!safe(checkbox)||
              (checked?!['rgb(11, 54, 148)','rgb(18, 107, 206)'].includes(paintValue(thumb,'backgroundColor')):paintValue(thumb,'backgroundColor')!=='rgb(250, 250, 250)')||
              (checked?!['rgb(11, 54, 148)','rgb(18, 107, 206)'].includes(paintValue(track,'backgroundColor')):paintValue(track,'backgroundColor')!=='rgb(0, 0, 0)')||
              paintValue(track,'opacity')!==(checked?'0.5':'0.38')) {rejected.add(family);continue;}
            slot(thumb,checked?'switch-on-thumb':'switch-off-thumb');
            slot(track,checked?'switch-on-track':'switch-off-track');
          }
    }
    function sliders(root,names,counts={}) {
      for(const slider of all(root,'.MuiSlider-root')) {
        const rail=unique(slider,':scope > .MuiSlider-rail'),track=unique(slider,':scope > .MuiSlider-track'),thumbs=Array.from(slider.querySelectorAll(':scope > .MuiSlider-thumb[role="slider"]'));
        const input=unique(slider,':scope > input[type="hidden"][name]');
        if(!rail||!track||!input||!names.includes(input.getAttribute('name'))||thumbs.length!==(counts[input.getAttribute('name')]||1)||
          [rail,track,...thumbs].some(e=>paintValue(e,'backgroundColor')!=='rgb(11, 54, 148)')||
          getComputedStyle(rail).opacity!=='0.38'||getComputedStyle(track).opacity!=='1'||thumbs.some(thumb=>getComputedStyle(thumb).opacity!=='1')) {rejected.add(family);continue;}
        slot(rail,'agent-slider-rail');slot(track,'agent-slider-track');
        for(const thumb of thumbs) {
        const halo=paintValue(thumb,'boxShadow');
        if(!['none','rgba(11, 54, 148, 0.16) 0px 0px 0px 8px','rgba(11, 54, 148, 0.16) 0px 0px 0px 14px'].includes(halo)){rejected.add(family);continue;}
        slot(thumb,'agent-slider-thumb');
        if(family==='settings') {
          const bubble=unique(thumb,':scope > .MuiSlider-valueLabel > span:only-child');
          const label=bubble&&unique(bubble,':scope > span:only-child');
          if(!bubble||!label||label.childElementCount||paintValue(bubble,'backgroundColor')!=='rgb(11, 54, 148)'||
            paintValue(label,'color')!=='rgb(255, 255, 255)'||getComputedStyle(label).backgroundColor!==TRANSPARENT||
            getComputedStyle(bubble).backgroundImage!=='none'||getComputedStyle(bubble).opacity!=='1')rejected.add(family);
          else slot(bubble,'slider-label');
        }
        }
      }
    }
    function autocomplete(form) {
      // A shadcn select trigger is a combobox too; its Radix listbox belongs to the global family.
      for(const combo of all(form,'[role="combobox"][aria-expanded="true"]:not(button[data-slot="select-trigger"])')) {
          const input=unique(combo,'input[aria-controls]');
          const id=input?.getAttribute('aria-controls');
          const target=id&&!/\s/.test(id)&&combo.getAttribute('aria-owns')===id?unique(doc,'#'+CSS.escape(id)):null;
          // MUI omits the linked listbox entirely for this observed empty Goal chooser.
          const emptyGoal=family==='utility'&&loc.pathname.endsWith('/simulator/create')&&input?.id==='selectFieldForGoal'&&
            combo.matches('[data-test="SimulationGoalSelectInput"]')&&!target&&id&&combo.getAttribute('aria-owns')===id&&
            doc.querySelectorAll('[role="combobox"][aria-expanded="true"]').length===1;
          const emptyPaper=emptyGoal&&unique(doc,'.MuiAutocomplete-popper > .MuiPaper-root.MuiAutocomplete-paper');
          const emptyLabel=emptyPaper&&unique(emptyPaper,':scope > .MuiAutocomplete-noOptions:only-child:not(:has(*))');
          if(emptyLabel&&paintValue(emptyPaper,'boxShadow')==='rgba(0, 0, 0, 0.1) 0px 8px 8px -8px'&&
            surface(emptyPaper,'overlay',['rgb(245, 245, 246)'])) {
            plan(emptyPaper.parentElement,'data-cg-owner',family);boundaries.push([emptyPaper,family]);
            slot(emptyPaper,'agent-dropdown-shadow');text(emptyLabel);continue;
          }
          const paper=target?.parentElement;
          const trainerChoice=family==='utility'&&loc.pathname.endsWith('/trainer')&&combo.closest('[data-test="IntentTrainerHeader"]')&&input?.matches('#flowSelectId,#intentSelectId,#recordsSelectId,#foundIntentSelectId,#foundSlotSelectId,#intentScoreSelectId');
          const popperMark=[plans.length,boundaries.length];let popperNative=false;
          if(!input||!safe(input)||!target?.matches('[role="listbox"]')||
            !paper?.matches('.MuiPaper-root.MuiAutocomplete-paper')||!paper.closest('.MuiAutocomplete-popper')||
            !['rgba(0, 0, 0, 0.1) 0px 8px 8px -8px',...(trainerChoice?['none']:[])].includes(paintValue(paper,'boxShadow'))||
            !surface(paper,'overlay',['rgb(245, 245, 246)'])) {plans.length=popperMark[0];boundaries.length=popperMark[1];continue;}
          // An option shape this popper does not know leaves the whole popper native (its own white paper and dark ink),
          // never the family: the plans made for it are taken back.
          plan(paper.closest('.MuiAutocomplete-popper'),'data-cg-owner',family);
          boundaries.push([paper,family]);slot(paper,'agent-dropdown-shadow');
          const options=Array.from(target.children);
          if(!options.length)rejected.add(family);
          for(const option of options) {
            const label=option.firstElementChild;
            // Project Settings model choices contain a provider icon and an
            // optional Global badge, unlike plain autocomplete text choices.
            const modelOption=family==='settings'&&input.id.startsWith('field-generativeAISettings.')&&label?.matches('div')&&
              label.children.length>=1&&label.children.length<=2&&label.firstElementChild.matches('.MuiListItemIcon-root')&&
              label.firstElementChild.children.length===1&&label.firstElementChild.firstElementChild.matches('img,svg.MuiSvgIcon-root')&&
              (label.children.length===1||label.lastElementChild.matches('span')&&label.lastElementChild.children.length===1&&
                label.lastElementChild.firstElementChild.matches('span')&&!label.lastElementChild.firstElementChild.children.length);
            // Admin New LLM Provider choices: a text label led by one provider logo image.
            const providerOption=family==='admin'&&input.id==='selectFielProvider'&&label?.matches('div')&&label.childElementCount===1&&
              label.firstElementChild.matches('.MuiListItemIcon-root')&&label.firstElementChild.childElementCount===1&&
              label.firstElementChild.firstElementChild.matches('div')&&label.firstElementChild.firstElementChild.childElementCount===1&&
              label.firstElementChild.firstElementChild.firstElementChild.matches('img:not(:has(*)),svg');
            // Admin New LLM Model choices: a text label with one trailing span, empty or holding a small Deprecated chip.
            const tail=family==='admin'&&input.id==='selectFieldModel'&&label?.matches('div')&&label.childElementCount===1&&label.firstElementChild.matches('span')?label.firstElementChild:null;
            const modelChip=tail?.childElementCount===1&&tail.firstElementChild.matches('span')&&tail.firstElementChild.childElementCount===1?unique(tail.firstElementChild,':scope > .MuiChip-root.MuiChip-sizeSmall'):null;
            // Or a capability glyph with its screen-reader label.
            const tailIcon=tail?.childElementCount===1&&tail.firstElementChild.matches('div')&&tail.firstElementChild.childElementCount===2&&
              tail.firstElementChild.firstElementChild.matches('svg')&&tail.firstElementChild.lastElementChild.matches('span.sr-only:not(:has(*))')?tail.firstElementChild:null;
            const modelTail=!!tail&&(!tail.childNodes.length||!!modelChip||!!tailIcon);
            if(!option.matches('li.MuiAutocomplete-option[role="option"]')||!safe(option)||
              !['true','false'].includes(option.getAttribute('aria-selected'))||
              ![null,'true','false'].includes(option.getAttribute('data-focus'))||
              option.childElementCount!==1||!label?.matches('div')||(label.childElementCount&&!modelOption&&!providerOption&&!modelTail)||!safe(label)||
              label.style.color!=='inherit'||paintValue(label,'color')!==paintValue(option,'color')||
              paintValue(label,'backgroundColor')!==TRANSPARENT||getComputedStyle(label).backgroundImage!=='none'||getComputedStyle(label).opacity!=='1'||
              !TEXT.includes(paintValue(option,'color'))||
              !surface(option,'agent-option',['rgb(245, 245, 246)','rgba(0, 0, 0, 0.04)',...option.getAttribute('aria-selected')==='true'?['rgba(0, 0, 0, 0.08)']:[]])) {popperNative=true;break;}
            text(option);slot(label,'agent-option-label');
            if(tailIcon){text(tailIcon.firstElementChild,'icon');text(tailIcon.lastElementChild);}
            if(modelChip) {
              const chipLabel=unique(modelChip,':scope > .MuiChip-label.MuiChip-labelSmall');
              // Any opaque chip variant (Deprecated, Experimental, ...) stays a native island with its own ink.
              if(modelChip.childElementCount===1&&chipLabel&&!chipLabel.childElementCount&&/^rgb\(\d+, \d+, \d+\)$/.test(paintValue(modelChip,'backgroundColor'))&&getComputedStyle(modelChip).backgroundImage==='none'&&['rgba(0, 0, 0, 0.87)','rgb(255, 255, 255)'].includes(paintValue(chipLabel,'color'))){slot(modelChip,'native-semantic-surface');if(paintValue(chipLabel,'color')!=='rgb(255, 255, 255)')plan(chipLabel,'data-cg-text','native-dark');}
              else rejected.add(family);
            }
            // A monochrome provider logo (a neutral dark svg) takes the icon ink; image logos stay native.
            if(providerOption)all(label,'svg').forEach(svg=>{if(['text','secondary','muted'].includes(inkRole(paintValue(svg,'color')))){text(svg,'icon');mono(svg);}});
            if(modelOption) {
              const icon=label.firstElementChild;
              text(icon,'icon');
              all(icon,'svg.MuiSvgIcon-root').forEach(svg=>{text(svg,'icon');mono(svg);});
              all(label,':scope > span,:scope > span > span').forEach(e=>text(e,'secondary'));
            }
          }
          if(popperNative){plans.length=popperMark[0];boundaries.length=popperMark[1];}
        }
    }
    // Admin Center and Insights have independent page identities. Their plans
    // never overlap the authoring banner/list families below.
    const adminRoute=/^\/admincenter\/(?:dashboard|users|user\/[^/]+|auditevents(?:\/[^/]+)?|resources\/global-(?:llms|connections|llm\/[^/]+|connection\/[^/]+)|opscenter\/(?:overview|voice|endpoints|flows|handover-provider)\/(?:metrics|alerts|errors)(?:\/[^/]+)?)\/?$/.test(loc.pathname);
    const insightsRoute=/^\/insights\/[^/]+\/(?:dashboard\/(?:overview|business|engagement|liveAgent|goals|nlu)|transcript-explorer(?:\/[^/]+)?|conversation-analyzer\/(?:configuration|analysis\/(?:intent-discovery|basic-analysis|custom-evaluation)))\/?$/.test(loc.pathname);
    const indexRoute=/^\/projects\/?$/.test(loc.pathname);
    // The voice list pages plus their create (/new) and edit (/<id>, /<id>/edit) forms.
    const voiceAdminRoute=/^\/admincenter\/resources\/voice\/(?:speech|telephony(?:\/(?:outbound-call-routing|recordings))?)(?:\/(?:new|[0-9a-f]{24}(?:\/edit)?))?\/?$/.test(loc.pathname);
    // My Profile (/me) is an Admin-style page (banner and main) without the Admin navigation rail.
    const profileRoute=/^\/me\/?$/.test(loc.pathname);
    const workspaceRoute=adminRoute||insightsRoute||indexRoute||profileRoute;
    function workspaceText(root) {
      componentText(root);
      const leaves='h1,h2,h3,h4,h5,h6,p,label,.sr-only,.MuiListSubheader-root,.MuiTab-wrapper > div,.MuiToggleButton-label,button:not(.MuiButtonBase-root),button:not(.MuiButtonBase-root) span:not(:has(*)),div[role="button"],[role="cell"], [role="cell"] > a,div:has(> [data-test-id="AgentBadgeDropdownButton"]) > div,.MuiTypography-root > span,.MuiFormHelperText-root > span,[data-test="EmptyResult"],.MuiListItemText-primary > div > span,.text-transition > div,legend > span,[data-test="InputLabel"] > label,[data-test="InputLabel"] > span,#insightsMainContent > div > div:has(> hr) span:not(svg *)';
      all(root,leaves).filter(e=>!e.closest('.MuiChip-root')).forEach(e=>text(e));
      all(root,'#insightsMainRegionHeading span,.MuiMenuItem-root,.MuiMenuItem-root > span:not(.MuiTouchRipple-root)').forEach(e=>text(e));
      all(root,'a[href*="#mainContent"],a[href*="#complementaryApplicationMenu"],a[href*="#insightsMainContent"]').forEach(e=>{if(paintValue(e,'color')==='rgb(0, 0, 238)')plan(e,'data-cg-text','accent');else text(e);});
      // These neutral inks are used by the separate Insights typography theme.
      all(root,leaves+',.MuiTypography-root,.MuiButton-label,.MuiFormLabel-root').filter(e=>!e.closest('.MuiChip-root')).forEach(e=>{
        if(paintValue(e,'color')==='rgb(48, 48, 48)')plan(e,'data-cg-text','text');
        if(['rgb(58, 57, 74)','rgb(104, 104, 104)','rgb(116, 116, 129)','rgb(177, 177, 177)','rgb(215, 215, 215)','rgba(0, 0, 0, 0.38)'].includes(paintValue(e,'color')))plan(e,'data-cg-text','secondary');
        if(e.matches('.Mui-error')&&paintValue(e,'color')==='rgb(244, 67, 54)')plan(e,'data-cg-text','error');
        if(e.matches('#insightsMainContent > div > div:has(> hr) span > span')&&paintValue(e,'color')==='rgb(204, 0, 0)')plan(e,'data-cg-text','error');
      });
      all(root,'.MuiFormLabel-root.error,.MuiFormLabel-root.error > span,.MuiFormHelperText-root.Mui-error').forEach(e=>{if(['rgb(204, 0, 0)','rgb(244, 67, 54)'].includes(paintValue(e,'color')))plan(e,'data-cg-text','error');});
      all(root,'.MuiTab-wrapper > div').forEach(e=>{if(paintValue(e,'color')==='rgb(249, 249, 254)')plan(e,'data-cg-text','text');});
      all(root,'.MuiSvgIcon-root:not(.recharts-surface *)').forEach(e=>{text(e,'icon');if(paintValue(e,'color')==='rgb(58, 57, 74)')plan(e,'data-cg-text','icon');monoPaths(e,[...TEXT,...SECONDARY,...LINK,'rgb(58, 57, 74)','none']);});
    }
    function workspaceComponents(root) {
      controls(root);workspaceText(root);switches(root);
      all(root,'nav .MuiTypography-root > div,div:has(> #insightsMainRegionHeading) > div,div:has(> div > #insightsMainRegionHeading) > div:not(:has(*))').forEach(e=>{
        if(!e.childElementCount&&paintValue(e,'backgroundColor')==='rgb(152, 71, 175)'&&paintValue(e,'color')==='rgb(255, 255, 255)'){
          slot(e,'native-semantic-surface');plan(e,'data-cg-text','on-button');
        } else if(paintValue(e,'backgroundColor')===TRANSPARENT)text(e);
      });
      all(root,'.MuiButton-root:not(.MuiButton-containedPrimary),button:not(.MuiButtonBase-root),div[role="button"]').forEach(e=>{
        const bg=paintValue(e,'backgroundColor');
        // A focused plain outlined button (e.g. the autofocused Cancel in Edit Connection) is pale blue with light-blue ink.
        const focusedPlain=bg==='rgb(236, 245, 254)'&&e.matches('button:not(.MuiButtonBase-root):focus');
        if([...LIGHT,'rgb(227, 233, 248)','rgb(245, 245, 246)','rgb(240, 246, 253)'].includes(bg)||focusedPlain)surface(e,'secondary-button',[...LIGHT,'rgb(227, 233, 248)','rgb(245, 245, 246)','rgb(240, 246, 253)',...(focusedPlain?[bg]:[])]);
        if(focusedPlain&&!e.childElementCount&&safe(e)&&paintValue(e,'color')==='rgb(94, 169, 253)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','accent');
      });
      for(const paper of all(root,'.MuiPaper-root')) {
        if(paper.closest('.MuiAvatar-root'))continue;
        const bg=paintValue(paper,'backgroundColor');
        if([...LIGHT,TRANSPARENT,'rgb(245, 245, 246)'].includes(bg))surface(paper,paper.matches('.MuiDrawer-paper')?'shell':'panel',[...LIGHT,TRANSPARENT,'rgb(245, 245, 246)']);
        const shadow=paintValue(paper,'boxShadow');
        if(shadow==='rgba(0, 0, 0, 0.1) 0px 2px 20px 0px')slot(paper,'dashboard-shadow');
      }
      all(root,'.MuiCardContent-root,.MuiCardHeader-root').forEach(e=>{
        if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'panel');
      });
      all(root,'[role="rowgroup"] > [role="row"],[role="rowgroup"] > div > [role="row"],[role="row"] a.MuiListItem-button').forEach(e=>{
        if(surface(e,paintValue(e,'backgroundColor')==='rgb(236, 236, 237)'?'workspace-alt-row':'workspace-row',[...LIGHT,TRANSPARENT,'rgb(236, 236, 237)','rgba(61, 159, 255, 0.11)','rgba(0, 0, 0, 0.04)']))workspaceText(e);
      });
      all(root,'.MuiDivider-root,hr').forEach(e=>slot(e,'workspace-divider'));
      all(root,'.MuiToggleButton-root').forEach(e=>{
        const topicPicker=family==='insights'&&loc.pathname.endsWith('/conversation-analyzer/configuration')&&
          e.matches('button[type="button"]:not(.MuiToggleButtonGroup-grouped)[aria-pressed]')&&
          unique(e,':scope > .MuiToggleButton-label > span:only-of-type')&&
          unique(e.parentElement,':scope > .MuiPaper-root > ul[role="menu"]');
        // Insights filter toggles (Snapshot, Endpoint): the open one is pale blue; the others fade to grey over 150ms.
        const filterToggle=family==='insights'&&!!e.parentElement?.matches('[data-test$="root"]')&&!!e.parentElement.parentElement?.matches('[data-test="InputLabel"]');
        if(filterToggle&&nativeAnimations(e).some(a=>a.transitionProperty==='background-color'&&a.effect?.target===e&&a.effect.getComputedTiming().duration<=200)){rejected.add(family);retryFamilies.add(family);return;}
        if(surface(e,'workspace-toggle',[...LIGHT,TRANSPARENT,'rgb(180, 203, 251)','rgba(0, 0, 0, 0.05)','rgba(0, 0, 0, 0.12)',...(topicPicker||filterToggle?['rgb(227, 233, 248)']:[])]))workspaceText(e);
      });
      all(root,'.MuiTab-root').forEach(e=>{const bg=paintValue(e,'backgroundColor');if(bg==='rgb(234, 234, 234)')surface(e,'secondary-button',['rgb(234, 234, 234)']);else if(bg==='rgb(37, 37, 37)')slot(e,'workspace-selected');});
      all(root,'.MuiCheckbox-root,.MuiRadio-root').forEach(e=>{text(e,'icon');});
      // Disabled input boxes keep their behaviour, opacity and geometry, with
      // an explicit neutral paint exception for the observed MUI fields.
      for(const field of root.querySelectorAll('.MuiInputBase-root.Mui-disabled')) {
        const input=unique(field,':scope > input:disabled.MuiInputBase-input');
        if(!input||field.closest(PROTECTED)||getComputedStyle(field).backgroundImage!=='none'||input.style.getPropertyPriority('color')||input.style.getPropertyPriority('-webkit-text-fill-color')||getComputedStyle(input).backgroundImage!=='none'||paintValue(input,'backgroundColor')!==TRANSPARENT||
          ![...LIGHT,TRANSPARENT,'rgb(245, 245, 246)',...(family==='admin'?['rgb(240, 246, 253)']:[])].includes(paintValue(field,'backgroundColor')))continue;
        const neutral=[...TEXT,...SECONDARY,'rgba(0, 0, 0, 0.38)','rgba(0, 0, 0, 0.26)'];
        if(!neutral.includes(paintValue(input,'color')))continue;
        plan(field,'data-cg-slot','workspace-disabled-field');plan(input,'data-cg-text','secondary');
        for(const icon of field.querySelectorAll('.MuiSvgIcon-root'))if(neutral.includes(paintValue(icon,'color'))&&!icon.style.getPropertyPriority('color'))plan(icon,'data-cg-text','secondary');
      }
      for(const button of root.querySelectorAll('button.MuiButton-containedPrimary.Mui-disabled:disabled')) {
        const label=unique(button,':scope > .MuiButton-label');
        if(button.closest(PROTECTED)||!label||label.childElementCount||label.style.getPropertyPriority('color')||button.style.getPropertyPriority('color')||getComputedStyle(button).backgroundImage!=='none'||paintValue(label,'backgroundColor')!==TRANSPARENT||getComputedStyle(label).backgroundImage!=='none'||
          paintValue(button,'backgroundColor')!=='rgba(0, 0, 0, 0.12)'||paintValue(label,'color')!=='rgba(0, 0, 0, 0.26)')continue;
        plan(button,'data-cg-slot','disabled-action');plan(label,'data-cg-slot','disabled-action-label');
      }
      // A disabled text button (Create new User "Save", Insights time span "Apply") keeps MUI's 0.26 ink; on dark it uses muted ink.
      for(const button of root.querySelectorAll('button.MuiButton-text.Mui-disabled:disabled')) {
        const label=unique(button,':scope > span.MuiButton-label');
        if(!label||label.childElementCount||button.closest(PROTECTED)||[button,label].some(e=>e.style.getPropertyPriority('color')||getComputedStyle(e).backgroundImage!=='none'||paintValue(e,'backgroundColor')!==TRANSPARENT||paintValue(e,'color')!=='rgba(0, 0, 0, 0.26)'))continue;
        plan(button,'data-cg-text','muted');plan(label,'data-cg-text','muted');
      }
      // Calendar axes are neutral; series colours and chart artwork remain native.
      all(root,'.recharts-cartesian-axis-tick-value,.recharts-cartesian-axis-tick-value > tspan').forEach(e=>{
        if(['rgb(102, 102, 102)','rgb(0, 0, 0)','rgb(37, 37, 37)'].includes(paintValue(e,'fill'))&&paintValue(e,'stroke')==='none')slot(e,'dashboard-tick');
      });
      all(root,'.recharts-cartesian-axis-line,.recharts-cartesian-axis-tick-line,.recharts-cartesian-grid line').forEach(e=>{
        if(['rgb(102, 102, 102)','rgb(204, 204, 204)','rgb(227, 233, 248)'].includes(paintValue(e,'stroke')))slot(e,'workspace-grid');
      });
    }
    function workspacePage(app) {
      family=adminRoute||profileRoute?'admin':insightsRoute?'insights':'project-index';
      if(!enabled(family))return;
      let heading,main,page;
      // The new-project wizard replaces the index body on the same route.
      const wizard=indexRoute&&!unique(app,'#indexDashboardAgentListheader')&&unique(app,'[data-test="AgentCreationWizard"]');
      if(wizard) {
        main=unique(wizard,':scope > [role="main"]');heading=main&&unique(main,'h1[id^="wizardMainContentHeader-"]');
        if(wizard.childElementCount!==2||!heading||!unique(wizard,':scope > [role="complementary"][aria-label="Project Creation Steps"]')){partial=true;return;}
        // Project Type offers two image tiles with their own native ink.
        if(heading.id==='wizardMainContentHeader-type') {
          const tiles=Array.from(unique(main,'[role="group"][aria-labelledby="wizardMainContentHeader-type"]')?.querySelectorAll(':scope > div > div[role="button"]')||[]);
          if(tiles.length!==2||tiles.some(tile=>!getComputedStyle(tile).backgroundImage.startsWith('url('))){partial=true;return;}
          islands.push(...tiles);
        }
        page=wizard;
      } else if(indexRoute) {
        heading=unique(app,'[data-test="AgentListHeader"] > h1#indexDashboardAgentListheader');main=unique(app,'#mainContent.contentAreaWithNews');
        const list=unique(app,'[role="navigation"][aria-labelledby="indexDashboardAgentListheader"]');
        if(!heading||!main||!list||!unique(app,'button[data-test="CreateAgentButton"]')){partial=true;return;}
        page=heading.parentElement;while(page&&page!==app&&!page.contains(main))page=page.parentElement;
        if(page?.parentElement!==app&&unique(page?.parentElement||app,':scope > [role="banner"]'))page=page.parentElement;
        if(!page||page===app){partial=true;return;}
      } else if(profileRoute) {
        const banner=unique(app,'[data-test="OwnProfileHeader"][role="banner"]');
        heading=banner&&unique(banner,'h1.MuiTypography-root');main=unique(app,'#mainContent[role="main"]');
        if(!heading||!main||banner.parentElement!==main.parentElement){partial=true;return;}
        page=banner.parentElement;
      } else if(adminRoute) {
        const path=loc.pathname;
        const hook=path.includes('/opscenter/')?'#opsCenterHeader':path.includes('/user/')?'[data-test="UserHeader"] h1':path.includes('/auditevents/')?'[role="banner"] h1':'#adminCenterHeader';
        heading=unique(app,hook);
        main=path.includes('/opscenter/')?unique(app,'section[role="tabpanel"][id^="Routable-Tab-Panel-"]:not(section section)'):unique(app,'#mainContent,[role="main"]');
        const nav=unique(app,'nav[role="navigation"]');
        const section=path.includes('/opscenter/')?'opscenter':(path.includes('/user/')||/\/users\/?$/.test(path))?'users':path.includes('/resources/global-llm')?'resources/global-llms':path.includes('/resources/global-connection')?'resources/global-connections':path.includes('/auditevents')?'auditevents':'dashboard';
        const current=nav&&unique(nav,'a[aria-current="page"]');
        const resourceDetail=path.includes('/resources/global-llm/')&&unique(app,'#llmEditorId');
        const selectedSection=current?.getAttribute('href')?.endsWith('/admincenter/'+section)||(!current&&resourceDetail&&unique(nav,'a[href$="/admincenter/resources/global-llms"]'));
        const detailHook=section==='dashboard'?'#adminCenterDashboardHeader':section==='users'&&!path.includes('/user/')?'#userListHeader':section==='auditevents'&&!path.includes('/auditevents/')?'#auditEventsListHeader':null;
        // Resource lists mount their header and spinner before the main table.
        // Qualify this linked loading region instead of dropping the whole page.
        if(!main&&/^\/admincenter\/resources\/global-(llms|connections)\/?$/.test(path)) {
          const listHeading=unique(app,'h2#dataListHeader');
          const region=listHeading?.parentElement?.parentElement?.parentElement;
          const loader=region?.lastElementChild;
          if(region?.matches('div')&&region.childElementCount===2&&region.firstElementChild.contains(listHeading)&&
            loader?.matches('div')&&loader.childElementCount===1&&
            loader.firstElementChild.matches('.MuiCircularProgress-root[role="progressbar"]'))main=loader;
        }
        if(!heading||!main||!nav?.querySelector('a[href$="/admincenter/dashboard"]')||!selectedSection||(detailHook&&!unique(app,detailHook))){partial=true;return;}
        boundaries.push([nav,family]);plan(nav,'data-cg-owner',family);if(paintValue(nav,'backgroundColor')==='rgb(37, 37, 37)'&&getComputedStyle(nav).backgroundImage==='none')slot(nav,'native-semantic-surface');else if(!surface(nav,'shell')){rejected.add(family);return;}
        // A natively dark rail keeps its own white ink; mapping ink inside it would put mapped text on a native island.
        if(paintValue(nav,'backgroundColor')!=='rgb(37, 37, 37)')workspaceComponents(nav);
        all(nav,'.MuiListItem-button').forEach(e=>slot(e,'nav-item'));
        all(nav,'.MuiListItemIcon-root > svg:not(.MuiSvgIcon-root)').forEach(mono);
        all(nav,'#sidebarGroupAssetsList').forEach(e=>surface(e,'shell')); 
        page=heading.parentElement;
        while(page&&page!==app&&!page.contains(main))page=page.parentElement;
        if(!page||page===app||page.classList.contains('SIDEBAR_AREA')){rejected.add(family);return;}
      } else {
        heading=unique(app,'h1#insightsMainRegionHeading');main=unique(app,'main#insightsMainContent[aria-labelledby="insightsMainRegionHeading"]');
        const nav=unique(app,'nav[aria-label="Insights"]');
        const selected=nav&&unique(nav,'a[aria-current="page"]');
        const selectedPath=selected?.getAttribute('href')?.replace(/^.*?\/insights\/[^/]+/,'');
        const routePath=loc.pathname.replace(/^\/insights\/[^/]+/,'');
        const branch=p=>p?.startsWith('/conversation-analyzer/analysis/')?'/conversation-analyzer/analysis':p?.startsWith('/transcript-explorer/')?'/transcript-explorer':p?.replace(/\/$/,'');
        // Insights mounts its real heading/main and a skeleton sidebar before
        // the selected navigation link arrives. Recognize that bounded state.
        const loadingNav=!selected&&!nav?.querySelector('[data-test="SidebarItemDashboard-overview"]')&&
          !!nav?.closest('.MuiDrawer-paper')&&!!nav.querySelector(':scope > ul > li .MuiSkeleton-root')&&
          !!nav.querySelector('a[aria-label="Back to Overview Report"][href$="/dashboard/overview"]');
        // During route changes Cognigy retains this two-column shell while
        // unmounting both the page heading and main. Keep its verified canvas
        // and navigation painted rather than waiting for the new page body.
        const validNav=loadingNav||!!nav?.querySelector('[data-test="SidebarItemDashboard-overview"]')&&branch(selectedPath)===branch(routePath);
        if(!heading&&!main&&validNav) {
          const frame=nav.closest('.__insights'),drawer=nav.closest('.MuiDrawer-paper');
          const content=frame?.lastElementChild;
          if(frame?.childElementCount===2&&drawer?.parentElement===frame.firstElementChild&&
            frame.firstElementChild.matches('.MuiDrawer-root.MuiDrawer-docked')&&content?.matches('div')&&
            !content.querySelector('h1,main,[role="banner"]')) {
            boundaries.push([frame,family]);plan(frame,'data-cg-owner',family);
            if(!surface(frame,'canvas')||!surface(content,'canvas',[...LIGHT,TRANSPARENT])||!surface(drawer,'shell')||!surface(nav,'shell'))rejected.add(family);
            workspaceComponents(drawer);workspaceComponents(content);
            all(nav,'#insights-advanced-groupList').forEach(e=>surface(e,'shell'));
            all(nav,'.MuiListItem-button').forEach(e=>slot(e,'nav-item'));
            all(nav,'li > div[aria-hidden="true"]').forEach(e=>{if(paintValue(e,'borderTopColor')==='rgb(143, 143, 153)')slot(e,'workspace-divider');});
            all(content,':scope > div').forEach(e=>surface(e,'canvas',[...LIGHT,TRANSPARENT]));
            return;
          }
        }
        if(!heading||!main||(!loadingNav&&(!nav?.querySelector('[data-test="SidebarItemDashboard-overview"]')||branch(selectedPath)!==branch(routePath)))){partial=true;return;}
        page=main.parentElement;
        if(!page.contains(heading)||!unique(page,'[role="banner"]')){partial=true;return;}
        const drawer=nav.closest('.MuiDrawer-paper');
        if(drawer){boundaries.push([drawer,family]);plan(drawer,'data-cg-owner',family);if(!surface(drawer,'shell')||!surface(nav,'shell')){rejected.add(family);return;}workspaceComponents(drawer);
          all(nav,'#insights-advanced-groupList').forEach(e=>surface(e,'shell'));
          all(nav,'.MuiListItem-button').forEach(e=>slot(e,'nav-item'));
          all(nav,'li > div[aria-hidden="true"]').forEach(e=>{if(paintValue(e,'borderTopColor')==='rgb(143, 143, 153)')slot(e,'workspace-divider');});
        }
      }
      boundaries.push([page,family]);plan(page,'data-cg-owner',family);
      if(!surface(page,'canvas',[...LIGHT,TRANSPARENT])){rejected.add(family);return;}
      if(!surface(main,'canvas',[...LIGHT,TRANSPARENT])){rejected.add(family);return;}
      // Verified page-frame containers: no descendant-wide background rewrite.
      all(page,':scope > div,[role="banner"],[role="banner"] > div,[data-test="UserHeader"]').forEach(e=>{
        if([...LIGHT,'rgb(245, 245, 246)','rgb(245, 249, 254)'].includes(paintValue(e,'backgroundColor')))surface(e,e.matches('[role="banner"], [role="banner"] > div,[data-test="UserHeader"],[data-test="AgentCreationWizard"] > [role="complementary"]')?'shell':'canvas',[...LIGHT,'rgb(245, 245, 246)','rgb(245, 249, 254)']);
      });
      if(adminRoute&&loc.pathname.includes('/resources/'))all(page,'div:has(> #dataListHeader),div:has(> div > #dataListHeader),div:has(> #llmEditorId),div:has(> div > #llmEditorId),div:has(> div > div > #llmEditorId)').forEach(e=>{
        if([...LIGHT,'rgb(245, 249, 254)'].includes(paintValue(e,'backgroundColor')))surface(e,'shell',[...LIGHT,'rgb(245, 249, 254)']);
      });
      if(adminRoute&&loc.pathname.includes('/resources/')) {
        // Built-in model cards: a collapsible bordered section whose pills carry a pale accent tint.
        for(const card of all(page,'section:has(> button[aria-expanded])')) {
          if(!LIGHT.includes(paintValue(card,'backgroundColor')))continue;
          if(!surface(card,'panel')){rejected.add(family);continue;}
          all(card,'div:has(> span:only-child)').forEach(e=>{if(paintValue(e,'backgroundColor')==='rgb(236, 245, 254)')surface(e,'node',['rgb(236, 245, 254)']);});
          all(card,'span:not(:has(*))').forEach(e=>text(e));
          // Amber availability notes lose contrast on dark, so they use the neutral secondary ink.
          all(card,'div:not(:has(*))').forEach(e=>{if(paintValue(e,'color')==='rgb(180, 83, 9)')plan(e,'data-cg-text','secondary');else text(e);});
        }
      }
      workspaceComponents(page);
      if(adminRoute||profileRoute)autocomplete(page);
      // Dashboard chart tooltips: a white card with a date line and a count line in blue ink.
      if(adminRoute&&/\/dashboard\/?$/.test(loc.pathname))for(const tip of all(page,'.recharts-wrapper > .recharts-tooltip-wrapper > div')) {
        const lines=[...tip.children];
        if(lines.length!==2||!lines.every(e=>e.matches('p.MuiTypography-root:not(:has(*))'))||!surface(tip,'overlay',['rgb(255, 255, 255)'])){rejected.add(family);continue;}
        lines.forEach(e=>{if(safe(e)&&paintValue(e,'color')==='rgb(94, 169, 253)')plan(e,'data-cg-text','accent');else text(e);});
      }
      if(profileRoute||adminRoute&&(loc.pathname.includes('/user/')||loc.pathname.includes('/resources/global-llm/'))) {
        for(const badge of all(main,'div[role="button"].disabled')) {
          // My Profile lists the same read-only role badges beside an aria-live region instead of an Assign button.
          if(!badge.childElementCount&&(unique(badge.parentElement,'button[aria-label="Assign new role"]')||profileRoute&&unique(badge.parentElement,':scope > .sr-only[aria-live]'))&&
            paintValue(badge,'backgroundColor')==='rgb(245, 245, 246)'&&paintValue(badge,'color')==='rgba(0, 0, 0, 0.58)'&&
            !badge.style.getPropertyPriority('color'))plan(badge,'data-cg-text','secondary');
        }
        const compact=unique(app,'aside[aria-labelledby="compactListHeader"]');
        if(compact&&unique(compact,'#compactListHeader')&&unique(compact,loc.pathname.includes('/user/')?'button[aria-label="List of Users"]':'button[aria-label="List of Global LLMs"]')) {
          boundaries.push([compact,family]);plan(compact,'data-cg-owner',family);workspaceComponents(compact);
          all(compact,loc.pathname.includes('/user/')?'a.MuiListItem-button[role="link"][href^="/admincenter/user/"]':'a.MuiListItem-button[role="link"][href^="/admincenter/resources/global-llm/"]').forEach(e=>{
            const bg=paintValue(e,'backgroundColor');
            if(surface(e,'workspace-row',[TRANSPARENT,'rgb(227, 233, 248)','rgba(0, 0, 0, 0.04)'])&&bg==='rgb(227, 233, 248)')slot(e,'workspace-selected');
          });
          all(compact,'.MuiListItemText-primary div:not(:has(*))').forEach(e=>text(e));
          for(const e of [compact,...all(compact,':scope > div,:scope > div > div')])if([...LIGHT,TRANSPARENT].includes(paintValue(e,'backgroundColor')))surface(e,'shell',[...LIGHT,TRANSPARENT]);
        }
      }
      if(indexRoute) {
        all(page,'div:has(> #mainContent.contentAreaWithNews),div:has(> [role="navigation"][aria-labelledby="indexDashboardAgentListheader"]),[data-test^="AgentListItem-"][role="listitem"] > div,#mainContent > div,#mainContent > div > div').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'panel');});
        all(page,'#mainContent a').forEach(e=>text(e));
        // The captured news/help cards paint a pale backing while their CSS
        // image downloads. Own only that backing; image bytes and geometry stay native.
        all(main,'a.MuiLink-root > span.sr-only + div[style]').forEach(e=>{
          if(e.childElementCount||!e.nextElementSibling?.matches('div')||
            !e.nextElementSibling.querySelector(':scope > p.MuiTypography-root')||
            !e.style.backgroundImage||!getComputedStyle(e).backgroundImage.startsWith('url(')||
            e.style.getPropertyPriority('background-color')||
            paintValue(e,'backgroundColor')!=='rgb(249, 249, 254)')return;
          slot(e,'media-backing');
        });
      }
      all(page,'div:has(> [data-test-id="AgentBadgeDropdownButton"])').forEach(e=>surface(e,'panel'));
      // With the filter panel hidden the toggle shows a pale-blue "active" fill under its white glyph.
      all(page,'#FiltersPanelFilterToggleButton').forEach(e=>{const bg=paintValue(e,'backgroundColor');if(bg==='rgb(255, 255, 255)')surface(e,'secondary-button');else if(bg==='rgb(227, 233, 248)')surface(e,'workspace-selected',[bg]);});
      if(adminRoute&&/^\/admincenter\/opscenter\/overview\/metrics\/?$/.test(loc.pathname)) {
        // Neutral backing behind the native two-chevron card connectors.
        all(page,'#Routable-Tab-Panel-metrics div > svg.MuiSvgIcon-root[viewBox="0 0 32 32"][aria-hidden="true"]').forEach(svg=>{
          const backing=svg.parentElement,paths=Array.from(svg.children);
          if(backing.childElementCount===1&&paths.length===2&&
            paths.every((p,i)=>p.matches('path')&&p.getAttribute('d')===(i?'M16 16L0 32V0L16 16Z':'M32 16L16 32V0L32 16Z')&&paintValue(p,'fill')==='rgb(227, 233, 248)')&&
            backing.parentElement.querySelector('a[href*="/admincenter/opscenter/"]'))surface(backing,'canvas',['rgb(255, 255, 255)']);
        });
      }
      if(adminRoute&&loc.pathname.includes('/opscenter/')) {
        all(page,'section[role="tabpanel"],section[role="tabpanel"] > div,section[role="tabpanel"] header,.MuiGrid-item > article,.MuiGrid-item > div > div:has(> h2),div:has(> a[href*="/opscenter/"] > p.MuiTypography-root),a[href*="/opscenter/"] > div:has(> p.MuiTypography-root)').forEach(e=>{
          if([...LIGHT,TRANSPARENT].includes(paintValue(e,'backgroundColor')))surface(e,e.matches('article,div:has(> h2),div:has(> a)')?'panel':'canvas',[...LIGHT,TRANSPARENT]);
        });
        // Metric cards nest white wrappers and pale-blue title strips inside the tab panel.
        all(page,'section[role="tabpanel"] div:not(:has(> svg))').forEach(e=>{
          const bg=paintValue(e,'backgroundColor');
          if(LIGHT.includes(bg))surface(e,'panel',LIGHT);
          else if(bg==='rgb(240, 246, 253)')surface(e,'node',[bg]);
        });
      }
      if(insightsRoute) {
        if(loc.pathname.endsWith('/conversation-analyzer/configuration'))for(const toggle of main.querySelectorAll('button.MuiToggleButton-root.Mui-disabled:disabled:not(.MuiToggleButtonGroup-grouped)[aria-pressed="false"]')) {
          const label=unique(toggle,':scope > .MuiToggleButton-label'),leaf=label&&unique(label,':scope > span'),icon=label&&unique(label,':scope > svg.MuiSvgIcon-root');
          const paper=unique(toggle.parentElement,':scope > .MuiPaper-root');
          if(toggle.closest(PROTECTED)||!label||!leaf||leaf.childElementCount||!icon||label.childElementCount!==2||!paper||
            !unique(paper,'ul[role="menu"]')||!unique(paper,'.MuiInputBase-root > input.MuiInputBase-input[placeholder]')||
            paintValue(toggle,'backgroundColor')!=='rgb(245, 246, 253)'||getComputedStyle(toggle).backgroundImage!=='none'||
            [toggle,label,leaf,icon].some(e=>paintValue(e,'color')!=='rgb(177, 177, 177)'||e.style.getPropertyPriority('color'))||
            [label,leaf,icon].some(e=>paintValue(e,'backgroundColor')!==TRANSPARENT||getComputedStyle(e).backgroundImage!=='none'))continue;
          // Loading must remain disabled; only the observed neutral paint is owned.
          plan(toggle,'data-cg-slot','workspace-disabled-field');
          for(const e of [label,leaf,icon])plan(e,'data-cg-text','secondary');
        }
        // Analysis mounts a selected Tailwind blue tab before its asynchronous
        // empty result disables the tabs. It is an accent, not unknown ink.
        if(loc.pathname.includes('/conversation-analyzer/analysis/'))all(page,'button.MuiTab-root.MuiTab-textColorPrimary[role="tab"] > .MuiTab-wrapper').forEach(e=>{
          const tab=e.parentElement;
          if(tab.getAttribute('aria-selected')==='true'&&tab.classList.contains('!text-blue-800')&&paintValue(e,'color')==='oklch(0.424 0.199 265.638)')plan(e,'data-cg-text','accent');
          if(tab.getAttribute('aria-selected')==='false'&&tab.classList.contains('!text-gray-600')&&paintValue(e,'color')==='oklch(0.446 0.03 256.802)')plan(e,'data-cg-text','secondary');
        });
        // Before the agent badge resolves, its name occupies a plain span.
        all(page,'div:has(> button[data-test-id="AgentBadgeDropdownButton"][aria-label="Switch Agent"]) > span').forEach(e=>{
          if(!e.childElementCount&&paintValue(e,'color')==='rgb(58, 57, 74)'&&paintValue(e,'backgroundColor')===TRANSPARENT&&getComputedStyle(e).backgroundImage==='none')plan(e,'data-cg-text','text');
        });
        if(loc.pathname.endsWith('/conversation-analyzer/configuration'))all(main,':scope > div > div:has(> button[type="button"]):has(> button:not([type]))').forEach(e=>surface(e,'panel'));
        // Custom Criteria: each added criterion is a white card headed by a numbered pale chip and its Remove button.
        // Its Widget Type picker keeps an inline (hidden until opened) menu whose chosen item has a pale blue fill.
        if(loc.pathname.endsWith('/conversation-analyzer/configuration'))for(const card of all(main,'div:has(> div > button.MuiIconButton-root[aria-label^="Remove custom criterion"])')) {
          if(!surface(card,'panel')){rejected.add(family);continue;}
          for(const chip of all(card,':scope > div > div > .MuiChip-root.MuiChip-sizeSmall')) {
            const label=unique(chip,':scope > .MuiChip-label');
            if(!label||label.childElementCount||chip.childElementCount!==1||paintValue(label,'color')!=='rgb(11, 54, 148)'||label.style.getPropertyPriority('color')||!surface(chip,'node',['rgb(227, 233, 248)'])){rejected.add(family);continue;}
            plan(label,'data-cg-text','accent');
          }
          all(card,'label > span:not(:has(*))').forEach(e=>{if(paintValue(e,'color')==='rgb(204, 0, 0)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','error');});
          for(const item of all(card,'.MuiPaper-root > ul[role="menu"] > li[role="menuitem"]')) {
            slot(item,'menu-item');
            if(paintValue(item,'backgroundColor')==='rgb(180, 203, 251)')surface(item,'workspace-selected',['rgb(180, 203, 251)']);
          }
        }
        all(page,'[data-test="InputLabel"],[data-test="GlobalFilter-timeframe-root"] > button,[data-test="GlobalFilter-timeframe-panel"],main > div > div:has(> hr),main > div > div:has(> div > [role="table"])').forEach(e=>{
          if([...LIGHT,TRANSPARENT,'rgb(245, 245, 246)'].includes(paintValue(e,'backgroundColor')))surface(e,e.matches('button')?'field':'panel',[...LIGHT,TRANSPARENT,'rgb(245, 245, 246)']);
        });
        all(page,'#insightsMainContent > div > div:has(> hr) span:not(svg *)').forEach(e=>{
          if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'node');
        });
        // Report KPI tiles: the value (a number, or "-" while there is no data) is brand blue ink.
        all(page,'[data-test^="Report-"][data-test$="-value"],[data-test^="Report-"][data-test$="-value"] *').forEach(e=>{
          if(!e.closest(PROTECTED)&&!e.closest('svg')&&paintValue(e,'color')==='rgb(11, 54, 148)'&&!e.style.getPropertyPriority('color')&&
            (e.matches('[data-test]')||Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length)))plan(e,'data-cg-text','accent');
        });
      }
      // Create drawers: Create new User, and New LLM / New Connection on the resource lists.
      if(adminRoute&&/\/(?:users|resources\/global-(?:llms|connections))\/?$/.test(loc.pathname)) {
        const sidebar=unique(app,'#editSidebarWrapper[role="region"][aria-labelledby="editSidebarTitle"][data-test="EditSidebar"]');
        if(sidebar&&unique(sidebar,'h1#editSidebarTitle')&&unique(sidebar,'input#field-newName[type="text"]')) {
          boundaries.push([sidebar,family]);plan(sidebar,'data-cg-owner',family);
          if(!surface(sidebar,'overlay'))rejected.add(family);else {workspaceComponents(sidebar);autocomplete(sidebar);}
        }
      }
      if(adminRoute) {
        const llmForm=unique(main,'form[aria-labelledby="llmEditorId"]');
        const llmSave=llmForm&&unique(llmForm,'button[type="submit"][data-test="globalLLMFormSubmit"]');
        if(llmSave?.parentElement.matches('div')&&llmSave.parentElement.childElementCount===1)
          surface(llmSave.parentElement,'panel');
        // Assigned-project chips are neutral labels, not status badges.
        for(const chip of all(main,'[role="table"] .MuiChip-root[datatest="projectChip"],form[aria-labelledby="llmEditorId"] .MuiChip-root.MuiChip-deletable[datatest="projectChip"][role="button"]')) {
          const label=unique(chip,':scope > span.MuiChip-label');
          const remove=unique(chip,':scope > svg.MuiChip-deleteIcon');
          if(!label||chip.childElementCount!==(remove?2:1)||label.childElementCount||(remove&&(remove.style.getPropertyPriority('color')||paintValue(remove,'color')!=='rgb(104, 104, 104)'))||
            [chip,label].some(e=>e.style.getPropertyPriority('color')||e.style.getPropertyPriority('background-color')||getComputedStyle(e).backgroundImage!=='none'||paintValue(e,'color')!=='rgb(104, 104, 104)')||
            paintValue(label,'backgroundColor')!==TRANSPARENT)continue;
          if(surface(chip,'secondary-button',['rgb(215, 215, 215)'])) {
            plan(chip,'data-cg-text','secondary');plan(label,'data-cg-text','secondary');if(remove)plan(remove,'data-cg-text','secondary');
          }
        }
        for(const button of main.querySelectorAll('[role="columnheader"] > button.MuiButton-textPrimary.Mui-disabled:disabled')) {
          const label=unique(button,':scope > span.MuiButton-label');
          if(!label||label.childElementCount||button.closest(PROTECTED)||
            // Cognigy navy, or the refreshed primary blue of the unified layout.
            [button,label].some(e=>e.style.getPropertyPriority('color')||getComputedStyle(e).backgroundImage!=='none'||paintValue(e,'backgroundColor')!==TRANSPARENT||!['rgb(11, 54, 148)','rgb(18, 107, 206)'].includes(paintValue(e,'color'))))continue;
          plan(button,'data-cg-text','secondary');plan(label,'data-cg-text','secondary');
        }
      }
      // Insights Conversations: unsortable column headings (Endpoint, User ID, Analysis) are disabled navy text buttons.
      if(insightsRoute&&/\/transcript-explorer\/?$/.test(loc.pathname))for(const button of main.querySelectorAll('[role="columnheader"] > button.MuiButton-textPrimary.Mui-disabled:disabled[data-test^="TranscriptColumnHeader-"]')) {
        const label=unique(button,':scope > span.MuiButton-label');
        if(!label||label.childElementCount||button.closest(PROTECTED)||
          [button,label].some(e=>e.style.getPropertyPriority('color')||getComputedStyle(e).backgroundImage!=='none'||paintValue(e,'backgroundColor')!==TRANSPARENT||paintValue(e,'color')!=='rgb(11, 54, 148)'))continue;
        plan(button,'data-cg-text','secondary');plan(label,'data-cg-text','secondary');
      }
      if(adminRoute&&loc.pathname.includes('/auditevents')) {
        for(const portal of all(doc,'.MuiTooltip-popper[role="tooltip"]')) {
          const triggers=[...main.querySelectorAll('[role="row"] a[role="link"] > div[aria-describedby]')].filter(e=>portal.id&&(e.getAttribute('aria-describedby')||'').split(/\s+/).includes(portal.id));
          const paper=unique(portal,':scope > .MuiTooltip-tooltip.MuiTooltip-tooltipArrow');
          const body=paper&&unique(paper,':scope > div');
          const arrow=paper&&unique(paper,':scope > span.MuiTooltip-arrow');
          const labels=body?[...body.children]:[];
          const previous=auditTooltipLinks.get(portal);
          // MUI unlinks before applying its exit styles; retain this exact known portal until unmount.
          const exiting=triggers.length===0&&previous?.main===main&&previous.path===loc.pathname&&previous.paper===paper&&main.contains(previous.trigger);
          if((triggers.length!==1&&!exiting)||!paper||paper.childElementCount!==2||!body||!arrow||labels.length!==2||
            labels.some(e=>!e.matches('p.MuiTypography-root')||e.childElementCount||paintValue(e,'color')!=='rgb(58, 57, 74)'||paintValue(e,'backgroundColor')!==TRANSPARENT||getComputedStyle(e).backgroundImage!=='none'||e.style.getPropertyPriority('color'))||
            paintValue(body,'backgroundColor')!==TRANSPARENT||getComputedStyle(body).backgroundImage!=='none'||
            paintValue(paper,'backgroundColor')!=='rgb(255, 255, 255)'||getComputedStyle(paper).backgroundImage!=='none'||paper.style.getPropertyPriority('background-color')||
            paintValue(arrow,'color')!=='rgb(255, 255, 255)'||paintValue(arrow,'backgroundColor','::before')!=='rgb(255, 255, 255)')continue;
          plan(portal,'data-cg-owner',family);surface(paper,'overlay');
          labels.forEach(e=>plan(e,'data-cg-text','text'));slot(arrow,'workspace-tooltip-arrow');
          if(triggers.length===1)pendingAuditTooltipLinks.push([portal,{main,path:loc.pathname,paper,trigger:triggers[0]}]);
        }
      }
      // Insights tooltips: the disabled Run Analysis button (Conversations) explains itself in a plain white tooltip with navy
      // text; a card title's info icon opens a transparent tooltip holding one white card with one brand-navy line.
      if(insightsRoute)for(const portal of all(doc,'.MuiTooltip-popper[role="tooltip"]')) {
        const triggers=[...page.querySelectorAll('[aria-describedby]')].filter(e=>portal.id&&e.getAttribute('aria-describedby')===portal.id&&(e.matches('span')&&!!unique(e,':scope > button:disabled')||e.matches('svg.MuiSvgIcon-root')));
        const paper=unique(portal,':scope > .MuiTooltip-tooltip:not(.MuiTooltip-tooltipArrow)');
        const previous=auditTooltipLinks.get(portal);
        const exiting=triggers.length===0&&previous?.family==='insights'&&previous.main===main&&previous.path===loc.pathname&&previous.paper===paper&&main.ownerDocument.contains(previous.trigger);
        if((triggers.length!==1&&!exiting)||!paper||portal.childElementCount!==1||paper.style.getPropertyPriority('color')||paper.style.getPropertyPriority('background-color')||getComputedStyle(paper).backgroundImage!=='none')continue;
        const card=paper.childElementCount===1&&paper.firstElementChild.matches('div')&&paper.firstElementChild.childElementCount===1?paper.firstElementChild:null;
        const line=card&&unique(card,':scope > p.MuiTypography-root:not(:has(*))');
        if(!paper.childElementCount&&[...paper.childNodes].some(n=>n.nodeType===3&&n.length)&&paintValue(paper,'color')==='rgb(6, 28, 76)'&&paintValue(paper,'backgroundColor')==='rgb(255, 255, 255)') {
          plan(portal,'data-cg-owner',family);surface(paper,'overlay');plan(paper,'data-cg-text','text');
        } else if(line&&paintValue(paper,'backgroundColor')===TRANSPARENT&&paintValue(card,'backgroundColor')==='rgb(255, 255, 255)'&&getComputedStyle(card).backgroundImage==='none'&&
          paintValue(line,'color')==='rgb(11, 54, 148)'&&!line.style.getPropertyPriority('color')) {
          plan(portal,'data-cg-owner',family);surface(card,'overlay');plan(line,'data-cg-text','accent');
        } else continue;
        if(triggers.length===1)pendingAuditTooltipLinks.push([portal,{family:'insights',main,path:loc.pathname,paper,trigger:triggers[0]}]);
      }
      if(adminRoute&&loc.pathname.includes('/auditevents/'))all(page,'main > div > div:has(#AuditEventViewerDropdownBtn)').forEach(viewer=>{
        surface(viewer,'panel');
        // Monaco's React wrapper briefly renders a plain loading leaf before
        // mounting the protected editor. Qualify that observed leaf, without
        // reading its text or allowing arbitrary descendants through the guard.
        if(!unique(viewer,'button[aria-label="Close audit event viewer"]'))return;
        // The editor host is a sibling while Monaco is loading. Only the
        // single leaf matching the observed loading layout owns this text slot.
        const loaders=[...viewer.querySelectorAll(':scope > div > div > section > div')].filter(loader=>
          !loader.childElementCount&&loader.style.display==='flex'&&
          loader.style.height==='100%'&&loader.style.width==='100%'&&
          loader.style.justifyContent==='center'&&loader.style.alignItems==='center'&&
          paintValue(loader,'backgroundColor')===TRANSPARENT&&getComputedStyle(loader).backgroundImage==='none');
        if(loaders.length===1)text(loaders[0]);
      });
      if(adminRoute&&/\/resources\/global-connections\/?$/.test(loc.pathname)) {
        const dialog=unique(doc,'.MuiDialog-paper[role="dialog"][aria-labelledby="connectionEditorDialogTitle"]');
        if(dialog&&unique(dialog,'h1#connectionEditorDialogTitle')&&unique(dialog,'form')) {
          boundaries.push([dialog,family]);plan(dialog.closest('.MuiDialog-root'),'data-cg-owner',family);
          if(!surface(dialog,'overlay'))rejected.add(family);else workspaceComponents(dialog);
        }
      }
      if(adminRoute&&loc.pathname.includes('/opscenter/')) {
        const dialog=unique(doc,'.MuiDialog-paper[role="dialog"]');
        if(dialog&&unique(dialog,'button[aria-label="Close ops center activation dialog"]')&&unique(dialog,'img[alt="AI Ops Center Preview"]')&&unique(dialog,'.MuiDialogTitle-root h2')) {
          boundaries.push([dialog,family]);plan(dialog.closest('.MuiDialog-root'),'data-cg-owner',family);
          if(!surface(dialog,'overlay'))rejected.add(family);else {workspaceComponents(dialog);all(dialog,'.MuiDialogContent-root .MuiTypography-root > strong').forEach(e=>text(e));}
        }
      }
      // Menus expose a reverse aria-labelledby relationship to their unique
      // button. Do not adopt an unlinked third-party popover on the same page.
      for(const paper of all(doc,'.MuiPopover-paper')) {
        const menu=unique(paper,'[role="menu"][aria-labelledby]');
        const triggerId=menu?.getAttribute('aria-labelledby');
        const trigger=triggerId&&!/\s/.test(triggerId)?unique(page,'#'+CSS.escape(triggerId)):null;
        const linked=trigger?.matches('[aria-haspopup="true"],[aria-haspopup="menu"]')&&menu.id==='menuForButton-'+triggerId;
        const timeframe=insightsRoute&&unique(page,'[data-test="GlobalFilter-timeframe-panel"]');
        const picker=unique(doc,'.MuiPopover-paper .MuiPickersBasePicker-container');
        const calendar=timeframe&&getComputedStyle(timeframe).display!=='none'&&getComputedStyle(timeframe).visibility==='visible'&&timeframe.getBoundingClientRect().height>0&&
          unique(timeframe,'[data-test="GlobalFilter-timeframe-customPeriod"] input[type="radio"]:checked')&&timeframe.querySelectorAll('input[readonly].MuiInputBase-input').length===2&&
          picker?.parentElement===paper&&unique(picker,'.MuiPickersDatePickerRoot-toolbar')&&unique(picker,'.MuiPickersCalendarHeader-daysHeader');
        // Insights' More Filters card has no aria-controls link. Its two
        // observed filter families and the page's primary filters identify it;
        // do not adopt arbitrary MUI popovers by heading or generated class.
        const moreFilters=insightsRoute&&!!timeframe&&
          !!unique(page,'[data-test="GlobalFilter-snapshot-toggle"]')&&
          !!unique(paper,':scope > .MuiCard-root > div > h2.MuiTypography-root')&&
          ['locales','rating'].every(key=>{
            const root=unique(paper,':scope > .MuiCard-root > div > [data-test="InputLabel"] > [data-test="GlobalFilter-'+key+'-root"]');
            return root&&unique(root,':scope > button[data-test="GlobalFilter-'+key+'-toggle"]')&&
              unique(root,':scope > .MuiPaper-root[data-test="GlobalFilter-'+key+'-panel"]');
          });
        // An unlabelled Admin Center menu (user details Assign project / role / global role pickers): a menu paper holding one
        // menu list of menu items, subheaders and dividers. Identified by structure; its ink is guarded by the coverage pass.
        const assignList=adminRoute&&!menu&&paper.matches('.MuiMenu-paper')?unique(paper,':scope > ul.MuiMenu-list[role="menu"]:not([aria-labelledby])'):null;
        const assignPicker=!!assignList&&paper.childElementCount===1&&assignList.childElementCount>0&&[...assignList.children].every(li=>li.matches('li.MuiMenuItem-root[role="menuitem"],li.MuiListSubheader-root,hr,[role="separator"]'))&&
          [...assignList.children].some(li=>li.matches('[role="menuitem"]'));
        // Audit Events Activity Type / Performed By filters: unlinked menus of [empty marker, text] items under their two labelled filters.
        const auditFilter=adminRoute&&!menu&&/^\/admincenter\/auditevents(?:\/[0-9a-f]{24})?\/?$/.test(loc.pathname)&&doc.querySelectorAll('.MuiPopover-paper').length===1&&
          !!unique(page,'[role="banner"] label#FilterByTypeLabel')&&!!unique(page,'[role="banner"] label#FilterByPerformerLabel')&&paper.childElementCount===1&&
          paper.firstElementChild.matches('div')&&paper.firstElementChild.childElementCount===1&&paper.firstElementChild.firstElementChild.matches('div')&&
          paper.firstElementChild.firstElementChild.childElementCount>0&&[...paper.firstElementChild.firstElementChild.children].every(li=>li.matches('li.MuiMenuItem-root[role="menuitem"][aria-selected]')&&
            li.childElementCount===2&&li.lastElementChild.matches('p.MuiTypography-root:not(:has(*))')&&li.firstElementChild.matches('div')&&
            // The marker is empty, or on the selected item holds one checked-box icon (white on blue), kept native.
            (!li.firstElementChild.childNodes.length||li.getAttribute('aria-selected')==='true'&&li.firstElementChild.childElementCount===1&&
              li.firstElementChild.firstElementChild.matches('svg.MuiSvgIcon-root')&&paintValue(li.firstElementChild.firstElementChild,'backgroundColor')==='rgb(94, 169, 253)'));
        if(auditFilter)for(const li of all(paper,'li.MuiMenuItem-root')) {
          const label=li.lastElementChild;
          if(paintValue(label,'color')==='rgb(94, 169, 253)'&&!label.style.getPropertyPriority('color'))plan(label,'data-cg-text','text');
          if(li.getAttribute('aria-selected')==='true'&&paintValue(li,'backgroundColor')==='rgb(236, 245, 254)')slot(li,'workspace-selected');
        }
        // Insights header "Data expiration" button opens an unlinked popover whose transparent paper holds one white info card.
        // The project switcher beside the report title opens the same shape: a transparent paper holding the AgentSwitcherPaper card.
        const ttlInfo=insightsRoute&&!menu&&paper.childElementCount===1&&doc.querySelectorAll('.MuiPopover-paper').length===1&&
          (paper.firstElementChild.matches('.MuiPaper-root[data-test-id="TTLInfoPaper"]')&&!!unique(page,'#TTLInfoButton[aria-haspopup="true"]')||
            paper.firstElementChild.matches('.MuiPaper-root[data-test-id="AgentSwitcherPaper"]')&&!!unique(page,'[data-test-id="AgentBadgeDropdownButton"]'))?paper.firstElementChild:null;
        if(ttlInfo) {
          const portal=paper.closest('.MuiPopover-root');
          if(!portal||paintValue(paper,'backgroundColor')!==TRANSPARENT||getComputedStyle(paper).backgroundImage!=='none'){rejected.add(family);continue;}
          boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
          if(!surface(ttlInfo,'overlay')){rejected.add(family);continue;}
          // Its title strip is a faint brand-blue tint; it takes the dark tile fill.
          all(ttlInfo,':scope > div > p.MuiTypography-root').forEach(e=>{if(paintValue(e,'backgroundColor')==='rgba(61, 159, 255, 0.15)')surface(e,'node',['rgba(61, 159, 255, 0.15)']);});
          workspaceComponents(ttlInfo);all(ttlInfo,'li.MuiMenuItem-root[role="menuitem"]').forEach(e=>slot(e,'menu-item'));continue;
        }
        if(!linked&&!calendar&&!moreFilters&&!assignPicker&&!auditFilter)continue;
        const portal=paper.closest('.MuiPopover-root');
        if(!portal){rejected.add(family);continue;}
        boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
        if(!surface(paper,'overlay')){rejected.add(family);continue;}
        workspaceComponents(paper);
        // A hovered or keyboard-active item (e.g. LLM editor Copy ID) takes the light-blue ink.
        if(linked)all(menu,':scope > li.MuiMenuItem-root[role="menuitem"]').forEach(e=>{if(safe(e)&&paintValue(e,'color')==='rgb(94, 169, 253)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','accent');});
        // The user menu (Insights header) ends with Logout, whose label wraps a version line, as in the global user menu.
        if(linked&&menu.id==='menuForButton-globalmenu_user') {
          const logout=unique(menu,'[data-test="LogoutButton"] > .MuiListItemText-root > .MuiTypography-root > div');
          const version=logout&&unique(logout,':scope > p[aria-label]');
          if(logout?.childElementCount===1&&version&&!version.childElementCount){text(logout);text(version,'secondary');}
        }
        if(assignPicker)all(assignList,':scope > li .MuiListItemText-root > :is(span,p), :scope > li.MuiListSubheader-root').forEach(e=>{if(paintValue(e,'color')==='rgb(94, 169, 253)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','accent');else text(e);});
        if(moreFilters)for(const key of ['locales','rating']) {
          const toggle=unique(paper,'[data-test="GlobalFilter-'+key+'-root"] > button.MuiToggleButton-root:is([aria-pressed="true"],[aria-pressed="false"])[data-test="GlobalFilter-'+key+'-toggle"]');
          // The same native fill is used while hovered but not selected,
          // including the closing transition before the pointer leaves.
          if(toggle)surface(toggle,'workspace-toggle',[...LIGHT,'rgb(227, 233, 248)']);
        }
        all(paper,'.MuiMenuItem-root').forEach(e=>slot(e,'menu-item'));
        if(calendar) {
          all(paper,'button.MuiPickersCalendarHeader-iconButton:not(:disabled):not(.Mui-disabled)').forEach(e=>surface(e,'secondary-button'));
          all(paper,'.MuiPickersToolbar-toolbar').forEach(e=>{if(LINK.includes(paintValue(e,'backgroundColor')))slot(e,'workspace-selected');});
          all(paper,'.MuiPickersToolbarText-toolbarTxt').forEach(e=>{
            if(['rgba(255, 255, 255, 0.54)','rgb(255, 255, 255)'].includes(paintValue(e,'color')))plan(e,'data-cg-text',e.classList.contains('MuiPickersToolbarText-toolbarBtnSelected')?'text':'secondary');
          });
          all(paper,'.MuiPickersDay-daySelected').forEach(e=>{const label=unique(e,'.MuiTypography-root');if(label&&LINK.includes(paintValue(e,'backgroundColor'))&&['rgb(255, 255, 255)',...TEXT].includes(paintValue(label,'color'))){slot(e,'calendar-selected-day');plan(label,'data-cg-text','on-selected');}});
        }
      }
    }
    if(loc.origin==='https://trial.cognigy.ai') {
      const app=unique(doc,'#app-container');
      if(!app) return {applied:false,partial:true};
      const route=/^\/project\/[^/]+\/[^/]+(?:\/(flow\/[^/]+(?:\/(chart|nlu|settings)(?:\/intent\/[^/]+|\/[^/]+)?)?|flows|ai-agents(?:\/edit\/[^/]+\/(?:jobs(?:\/[^/]+)?|persona)|\/[^/]+(?:\/[^/]+)?)?|knowledge(?:\/[^/]+(?:\/[^/]+)?)?|endpoints|endpoint\/[^/]+|snapshots|large-language-models|playbooks|settings|lexicons|goals|goal\/new|connections|nlu-connectors|functions|handover-providers|locales|tokens|members|contacts|simulator(?:\/(?:overview|scenarios|runner|create))?|logs|trainer|extensions|packaging|ai-agents-v2(?:\/new\/manual\/config)?|knowledge-v2|simulator-v2|goals-v2|logs-v2|endpoints-v2|handover-providers-v2|connections-v2|functions-v2|playbooks-v2|nlu-settings|snapshot-2|copilot|ai-voice-providers|directory|contact-profiles|platform-agent))?\/?$/.test(loc.pathname);
      // Project pages built from the shared shadcn components (see the c26-page family below).
      const c26Page=/^\/project\/[^/]+\/[^/]+\/(?:ai-agents-v2|flows|knowledge-v2|simulator-v2|goals-v2|logs-v2|endpoints-v2|handover-providers-v2|connections-v2|functions-v2|playbooks-v2|snapshot-2|packaging|locales|tokens|members|settings|ai-voice-providers|directory|contact-profiles|nlu-connectors|lexicons|trainer|copilot|extensions|platform-agent)(?:\/[^/]+)*\/?$/.test(loc.pathname)||/^\/project\/[^/]+\/[^/]+\/ai-agents\/?$/.test(loc.pathname)&&!!unique(app,'[data-unified-layout-root="true"] main > [data-test="aiAgentRoot"]');
      // A project route no adapter claims (not_found, a new page) still has the unified shell: the shell paints and the unknown page fails closed.
      const unclaimed=!route&&!c26Page&&/^\/project\/[^/]+\/[^/]+\/[^/]+/.test(loc.pathname)&&!!unique(app,'[data-unified-layout-root="true"]');
      if(!route&&!workspaceRoute&&!c26Page&&!voiceAdminRoute&&!unclaimed) return {applied:false,partial:true};
      if(unclaimed)partial=true;
      if(workspaceRoute)workspacePage(app);
      // Account navigation is rendered outside the workspace page. Own only
      // the exact reverse-linked global menu, on already recognized app routes.
      family='global';
      if(enabled(family)) {
        const bar=unique(doc,'#complementaryApplicationMenu[role="menubar"]');
        const trigger=bar&&unique(bar,'button#globalmenu_user[role="menuitem"][aria-haspopup="true"]');
        const menu=trigger&&unique(doc,'.MuiPopover-paper > #menuForButton-globalmenu_user[role="menu"][aria-labelledby="globalmenu_user"]');
        const paper=menu?.parentElement,portal=paper?.closest('.MuiPopover-root');
        if(portal) {
          boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
          if(!surface(paper,'overlay'))rejected.add(family);
          workspaceComponents(paper);
          all(menu,':scope > .MuiMenuItem-root[role="menuitem"]').forEach(e=>{text(e);slot(e,'menu-item');});
          const logout=unique(menu,'[data-test="LogoutButton"] > .MuiListItemText-root > .MuiTypography-root > div');
          const version=logout&&unique(logout,':scope > p[aria-label]');
          if(logout?.childElementCount===1&&version&&!version.childElementCount) {text(logout);text(version,'secondary');}
          if(paintValue(paper,'boxShadow')==='rgba(0, 0, 0, 0.1) 0px 2px 10px 0px')slot(paper,'popover-shadow');
        }
      }
      // Say node "+" channel menu: a Material popover listing channels, each a menu item with a logo avatar and a name.
      if(enabled('global')) {
        family='global';
        const portal=unique(doc,'#multiChannelForm-channelsMenu.MuiPopover-root');
        const paper=portal&&unique(portal,':scope > .MuiPopover-paper');
        const menu=paper?.childElementCount===1&&unique(paper,':scope > ul.MuiList-root[role="menu"]');
        if(menu) {
          boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
          if(!surface(paper,'overlay'))rejected.add(family);
          for(const item of all(menu,':scope > li.MuiMenuItem-root[role="menuitem"]')) {
            if(!surface(item,'menu-item',[TRANSPARENT,'rgb(236, 245, 254)'])){rejected.add(family);continue;}
            text(item);
          }
        }
      }
      // Node picker popover (the + under a flow node): By Function / Extensions tabs,
      // a search field, category tabs and a function list. Anything unexpected stays native.
      if(enabled('global')) {
        family='global';
        const picker=unique(doc,'.MuiPopover-root[role="dialog"][aria-label^="Select a function or a"]');
        const paper=picker&&unique(picker,'.MuiPopover-paper');
        const list=paper&&unique(paper,'ul.MuiList-root[role="menu"]');
        if(paper&&list&&paper.querySelectorAll('[role="tablist"]').length===2&&unique(paper,'input.MuiInputBase-input[type="text"]')) {
          boundaries.push([paper,family]);plan(picker,'data-cg-owner',family);
          if(!surface(paper,'overlay'))rejected.add(family);
          controls(paper);
          all(paper,'.MuiTab-wrapper, p.MuiTypography-root').forEach(e=>{
            if(!e.childElementCount&&paintValue(e,'color')==='rgb(58, 57, 74)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          });
          for(const item of all(list,'li.MuiMenuItem-root[role="menuitem"]')) {
            if(!surface(item,paintValue(item,'backgroundColor')==='rgb(227, 233, 248)'?'menu-item workspace-selected':'menu-item',[TRANSPARENT,'rgb(227, 233, 248)']))rejected.add(family);
            all(item,':scope > .MuiListItemIcon-root').forEach(icon=>{if(!surface(icon,'panel',[TRANSPARENT,'rgb(236, 236, 237)']))rejected.add(family);});
          }
        }
      }
      // Native confirmation portal: identify its stable title/body hooks and
      // three-button structure; preserve the semantic warning badge/border.
      if(enabled('global')) {
        family='global';
        const dialog=unique(doc,'.MuiDialog-paper.c26PaperOptOut[role="dialog"]:has(#hiddenDialogTitle):has(p#dialogText)');
        const panel=dialog&&unique(dialog,':scope > div:only-child');
        const actions=panel&&unique(panel,'div:has(> button[type="button"]):has(> button:not([type]))');
        const close=panel&&unique(panel,'button.MuiIconButton-root:has(.sr-only):has(svg.MuiSvgIcon-root)');
        if(panel&&actions&&actions.children.length===2&&close&&panel.querySelectorAll('button').length===3) {
          boundaries.push([panel,family]);plan(dialog.closest('.MuiDialog-root'),'data-cg-owner',family);
          if(!surface(panel,'overlay'))rejected.add(family);
          controls(panel);
          all(panel,'#hiddenDialogTitle,#dialogText,.sr-only').forEach(e=>text(e));
          all(actions,':scope > button').forEach(e=>{
            if(LINK.includes(paintValue(e,'backgroundColor')))slot(e,'primary');
            else if(!surface(e,'secondary-button',[...LIGHT,TRANSPARENT,'rgb(227, 233, 248)','rgba(11, 54, 148, 0.04)']))rejected.add(family);
            if(paintValue(e,'color')==='rgb(6, 28, 76)')plan(e,'data-cg-text','accent');else text(e);
          });
        }
      }
      // Unified layout (shadcn/Radix micro-frontends). Identified by data-scope / data-slot
      // structure only. Page content that is not listed here stays native with its own light surface.
      {
      const layout=unique(app,'[data-unified-layout-root="true"]');
      const uFamily=indexRoute?'project-index':'shell';
      if(layout&&(enabled(uFamily)||enabled('global')||enabled('c26-page')||enabled('chat'))) {
        family=uFamily;
        const owns=enabled(uFamily);
        // An unclaimed route's page (not_found) sits on the shell's dark canvas: the shell owns it, so its ink is mapped or its region returns to native.
        if(unclaimed&&owns){const m=unique(layout,'main');if(m){boundaries.push([m,uFamily]);surface(m,'canvas',[...LIGHT,TRANSPARENT,'rgb(249, 250, 251)']);}}
        const INK=['rgb(5, 39, 96)','rgb(28, 28, 28)','rgb(17, 24, 39)','rgb(31, 41, 55)','rgb(55, 65, 81)','rgb(11, 35, 61)','rgb(23, 23, 23)','rgb(0, 0, 0)','rgba(0, 0, 0, 0.87)','oklab(0.210081 -0.00294439 -0.0316202 / 0.9)'];
        const SUB=['rgba(0, 0, 0, 0.54)','rgb(102, 102, 102)','rgb(105, 105, 105)','rgb(75, 85, 99)','rgb(107, 114, 128)','rgb(156, 163, 175)','rgba(11, 35, 61, 0.5)','color(srgb 0.121569 0.160784 0.215686 / 0.8)'];
        // Validation messages and invalid-field glyphs: Cognigy red plus the Tailwind destructive shades.
        // oklch(0.577 0.245 27.325) is the Tailwind v4 red-600 (MCP endpoint OAuth required-field asterisks).
        const ERR=['rgb(227, 41, 38)','rgb(220, 38, 38)','rgb(185, 28, 28)','rgb(199, 29, 26)','oklch(0.577 0.245 27.325)'];
        const HOVER=[TRANSPARENT,'rgb(236, 245, 254)','rgb(229, 242, 255)','rgb(210, 231, 254)','rgb(243, 244, 246)','rgb(249, 250, 251)'];
        const planned=new Set(),cleared=new Set();
        const paint=(el,kind,allowed=LIGHT)=>{if(surface(el,kind,allowed)){planned.add(el);return true;}return false;};
        // Native tinted pills and badges are repainted with dark tints so their ink never sits on a light chip.
        const BADGES={'rgb(229, 242, 255)':['c26-badge','text'],'rgb(236, 245, 254)':['c26-badge','text'],'rgb(238, 240, 251)':['c26-badge','text'],'rgb(243, 244, 246)':['c26-badge','text'],'rgb(229, 231, 235)':['c26-badge','text'],'rgb(239, 251, 241)':['c26-badge-ok','success'],'oklch(0.982 0.018 155.826)':['c26-badge-ok','success'],'rgb(255, 246, 224)':['c26-badge-warn','warning'],'oklch(0.987 0.022 95.277)':['c26-badge-warn','warning'],'rgb(255, 237, 191)':['c26-badge-warn','warning'],'rgb(253, 234, 234)':['c26-tile-err','error'],'rgb(255, 239, 230)':['c26-badge-warn','warning'],'rgb(199, 208, 248)':['c26-badge','accent'],'rgb(210, 231, 254)':['c26-badge','accent'],'rgb(255, 255, 255)':['c26-clear',null],'rgb(227, 41, 38)':['c26-badge-err','on-button'],'rgb(18, 107, 206)':['primary','on-button']};
        const ownText=e=>Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length);
        // Semi-transparent light fills (muted panels) still read as a light surface under dark ink.
        const lightTint=bg=>{
          let m=/^oklab\(([\d.]+) [-\d.e]+ [-\d.e]+(?: \/ ([\d.]+))?\)$/.exec(bg);
          if(m)return +m[1]>=0.9&&+(m[2]??1)<1&&+(m[2]??1)>0;
          m=/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(bg);
          return !!m&&+m[1]>=200&&+m[2]>=200&&+m[3]>=200&&+m[4]<1&&+m[4]>0;
        };
        const badge=e=>{
          // A grey avatar fallback (knowledge store initial) is clipped round by its avatar, not by its own radius.
          // A bordered text-only tooltip-trigger span is a chip too (MCP endpoint "Exposed tools" parameter chips).
          // So is a text-only span in a table cell (Simulator > Simulations "Type" and success-rate chips).
          const pill=e.matches('[data-slot$="badge"],span[data-testid$="-badge"]')||e.matches('span[data-slot="tooltip-trigger"]')&&!e.childElementCount&&ownText(e)&&parseFloat(getComputedStyle(e).borderTopWidth)>0||e.matches('[data-slot="table-cell"] span')&&!e.childElementCount&&ownText(e)||e.matches('span[data-slot="avatar-fallback"]')&&['rgb(229, 231, 235)','rgb(243, 244, 246)','rgb(229, 242, 255)'].includes(paintValue(e,'backgroundColor'))&&ownText(e)||(e.tagName==='SPAN'||e.matches('[data-testid="onboarding-stepper"] div[aria-hidden="true"]'))&&parseFloat(getComputedStyle(e).borderTopLeftRadius)>=999&&ownText(e);
          const bg=paintValue(e,'backgroundColor'),kind=pill&&BADGES[bg];
          if(!kind||!paint(e,kind[0],[bg]))return false;
          // A white outline badge keeps its own ink role (mapped by the walk, unknown ink refuses).
          if(ownText(e)&&kind[1])plan(e,'data-cg-text',kind[1]);
          return true;
        };
        // Text inside an unpainted opaque native surface (badge, avatar, image mat) keeps its own ink.
        // Opaque oklab/oklch fills (Tailwind v4 palette chips) count too.
        const island=el=>{
          for(let p=el;p&&p!==app;p=p.parentElement){
            if(planned.has(p))return false;
            if(cleared.has(p))continue;
            if(getComputedStyle(p).backgroundImage!=='none'||/^(?:rgb|oklab|oklch)\([^/]*\)$/.test(paintValue(p,'backgroundColor'))||lightTint(paintValue(p,'backgroundColor')))return true;
          }
          return false;
        };
        const ink=(el,role='text')=>{
          if(paintValue(el,'color')===TRANSPARENT&&getComputedStyle(el).backgroundImage!=='none'&&ownText(el)){slot(el,'c26-nogradient');planned.add(el);plan(el,'data-cg-text','accent');return;}
          if(island(el))return;
          const c=paintValue(el,'color');
          if(INK.includes(c))plan(el,'data-cg-text',role);
          else if(SUB.includes(c))plan(el,'data-cg-text','secondary');
          // oklch(0.424 0.199 265.638) is Tailwind v4 blue-800 (the "Node" span badge label in the advanced-mode trace).
          else if(c==='rgb(18, 107, 206)'||c==='rgb(23, 86, 155)'||c==='rgb(22, 68, 121)'||c==='oklch(0.488 0.243 264.376)'||c==='oklch(0.424 0.199 265.638)'||c==='oklab(0.536287 -0.0422337 -0.166585)')plan(el,'data-cg-text','accent');
          else if(ERR.includes(c))plan(el,'data-cg-text','error');
          else if(c==='rgb(24, 99, 41)'||c==='oklch(0.527 0.154 150.069)'||c==='rgb(32, 131, 55)')plan(el,'data-cg-text','success');
          // Teal "Flow" kind ink (endpoint Target picker group label and badges).
          else if(c==='rgb(0, 128, 112)')plan(el,'data-cg-text','teal');
          else if(c==='rgb(122, 88, 0)'||c==='oklch(0.555 0.163 48.998)'||c==='oklch(0.476 0.114 61.907)')plan(el,'data-cg-text','warning');
        };
        const walk=root=>{
          // Brand initials discs (speech provider choices without a logo): small round spans of white initials on an
          // opaque dark or brand fill. They stay native; their white ink is owned so a mapped parent label cannot leak in.
          for(const e of all(root,'span.rounded-full:not(:has(*))')) {
            const bg=paintValue(e,'backgroundColor'),m=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(bg);
            if(m&&Math.max(+m[1],+m[2],+m[3])<=230&&ownText(e)&&paintValue(e,'color')==='rgb(255, 255, 255)'&&getComputedStyle(e).backgroundImage==='none'&&parseFloat(getComputedStyle(e).height)<=24&&!e.style.getPropertyPriority('color')){slot(e,'native-semantic-surface');plan(e,'data-cg-text','on-button');}
          }
          for(const e of all(root,'*')) {
            if(stateTint(e,p=>!!p&&!island(p)))planned.add(e);
            // A gradient-ring card (agent "Speech to speech") draws its white fill as a padding-box image layer over a border-box
            // gradient. The fill layer is repainted; the ring layer is restated from the app's own ring variables, so it keeps animating.
            else if(!planned.has(e)&&paintValue(e,'backgroundColor')===TRANSPARENT&&getComputedStyle(e).backgroundClip==='padding-box, border-box'&&
              /^linear-gradient\(rgb\(255, 255, 255\), rgb\(255, 255, 255\)\), (?:conic|linear|radial)-gradient\(/.test(getComputedStyle(e).backgroundImage)){slot(e,'c26-ring');planned.add(e);}
            // A card filled only with images (agent "Voice prompt": a faint brand tint over solid white) is a light fill.
            else if(!planned.has(e)&&paintValue(e,'backgroundColor')===TRANSPARENT&&imageFill(getComputedStyle(e).backgroundImage)){slot(e,'c26-image-fill');planned.add(e);}
            if(e.tagName.toLowerCase()==='svg')ink(e,'icon');
            else if(e.closest('svg'))continue;
            else if(e.matches('input,textarea')||Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length))ink(e);
          }
          // Disabled shadcn buttons stay native, but one with no surface of its own would keep dark ink on the dark page.
          // The interaction panel's empty "Select Agent or Flow" picker and its "Info" tab are disabled buttons with no data-slot;
          // locked sidebar entries (Proactive) are disabled sub-button links.
          for(const b of root.querySelectorAll('button[aria-disabled="true"][data-slot],a[aria-disabled="true"][data-slot="sidebar-menu-sub-button"],button[disabled][data-slot],button[disabled][role="combobox"][aria-haspopup="listbox"],button[disabled][role="tab"]')) {
            // A disabled secondary button (agent Advanced "Open Flow") keeps its pale accent fill; it takes the dark selected fill.
            // A disabled white outline button (skill editor "Optimize") is cleared to the dark surface under it.
            // A disabled white picker (MCP endpoint "Node" before a Flow is chosen) takes the field fill.
            const fill=paintValue(b,'backgroundColor'),flat=getComputedStyle(b).backgroundImage==='none';
            const pale=flat&&(b.matches('button[data-variant="secondary"]')&&['rgb(229, 242, 255)','rgb(236, 245, 254)'].includes(fill)?'c26-selected':b.matches('button[data-variant="outline"]')&&fill==='rgb(255, 255, 255)'?'c26-clear':b.matches('button[role="combobox"][data-slot="tooltip-trigger"]')&&fill==='rgb(255, 255, 255)'?'c26-field':'');
            if(b.closest(PROTECTED)||!pale&&(fill!==TRANSPARENT||!flat))continue;
            if(pale){plan(b,'data-cg-slot',pale);planned.add(b);}
            // Its light outline (a disabled chooser tile) would glare on the dark page too.
            const st=getComputedStyle(b);
            if(['Top','Right','Bottom','Left'].some(side=>parseFloat(st['border'+side+'Width'])>0&&LINES.includes(paintValue(b,'border'+side+'Color'))))plan(b,'data-cg-slot','c26-line');
            // A grey tile that only frames the leading icon takes the dark glyph fill.
            for(const t of b.querySelectorAll('span'))if(paintValue(t,'backgroundColor')==='rgb(243, 244, 246)'&&!t.textContent.trim()&&t.querySelector('svg')&&!t.querySelector('img,canvas,video')){plan(t,'data-cg-slot','node');planned.add(t);}
            // A tinted badge on a disabled tile (New endpoint "Deprecated") takes its dark tint; its ink is mapped below.
            for(const t of b.querySelectorAll('span[data-slot="badge"]')){const k=BADGES[paintValue(t,'backgroundColor')];if(k&&/^c26-badge/.test(k[0])&&!t.querySelector('img,canvas,video')){plan(t,'data-cg-slot',k[0]);planned.add(t);}}
            for(const e of [b,...b.querySelectorAll('*')]) {
              if(e.tagName.toLowerCase()==='svg')ink(e,'icon');
              else if(!e.closest('svg')&&Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length))ink(e);
            }
          }
        };
        const LINES=['rgb(229, 231, 235)','rgb(209, 213, 219)'];
        // strict: supplement older-style families, touching only elements of the shared components that the
        // older code has not already slotted.
        // Small neutral grey circles that only frame an icon (project card glyphs).
        const greyGlyph=e=>{const bg=paintValue(e,'backgroundColor');return bg==='rgb(243, 244, 246)'&&e.matches('span,div')&&parseFloat(getComputedStyle(e).borderTopLeftRadius)>=999&&parseFloat(getComputedStyle(e).height)<=48&&!e.textContent.trim()&&!!e.querySelector('svg')&&!e.querySelector('img,canvas,video')&&paint(e,'node',[bg]);};
        const c26Surfaces=(region,strict=false)=>{
          for(const e of all(region,'*')) {
            if(e.closest('svg'))continue;
            if(strict&&(slotted.has(e)||!e.closest('[data-slot],[role="tablist"],[role="tab"],[data-scope="c26-foundation"]')))continue;
            const bg=paintValue(e,'backgroundColor'),light=[...LIGHT,'rgb(249, 250, 251)'].includes(bg);
            if(badge(e)){}
            // A rounded pale accent text box with nothing interactive in it (playbook run sheet: the step's input message).
            else if(e.tagName==='DIV'&&bg==='rgb(236, 245, 254)'&&parseFloat(getComputedStyle(e).borderTopLeftRadius)>0&&e.textContent.trim()&&!e.querySelector('button,a,input,textarea,select,img,canvas,video,svg,[role]')&&paint(e,'c26-badge',[bg])){}
            // A chosen radio option card (Agent Copilot widget "Update the same card"): a pale accent box around its checked native radio.
            else if(e.tagName==='DIV'&&['rgb(236, 245, 254)','rgb(229, 242, 255)'].includes(bg)&&e.querySelector(':scope > input[type="radio"]:checked')&&paint(e,'c26-selected',[bg])){}
            // The open step of a playbook's step list: a pale accent list item holding the current-page link.
            else if(e.matches('ol > li:has(a[aria-current="page"])')&&['rgb(229, 242, 255)','rgb(236, 245, 254)'].includes(bg)&&paint(e,'c26-selected',[bg])){}
            // A shadcn alert box (A2A endpoint Advanced warning) on a listed tint takes that tint's dark fill; its ink is mapped by the walk.
            else if(e.matches('div[data-slot="alert"]')&&BADGES[bg]&&/^c26-badge/.test(BADGES[bg][0])&&paint(e,BADGES[bg][0],[bg])){}
            // Pale accent tiles that only frame an icon (empty states, avatars, step markers).
            else if(['rgb(236, 245, 254)','rgb(229, 242, 255)'].includes(bg)&&(e.tagName==='DIV'||e.tagName==='SPAN'&&e.closest('[data-slot="avatar-fallback"],[data-testid="scope-picker-trigger"],[data-testid="session-config-voice-studio-button"],[data-testid="voice-studio-overlay"],td'))&&!e.textContent.trim()&&e.querySelector('svg')&&!e.querySelector('img,canvas,video')&&paint(e,'c26-badge',[bg])){}
            else if(greyGlyph(e)){}
            // The pale red tile framing the warning icon of a delete confirmation.
            else if(bg==='rgb(253, 234, 234)'&&e.tagName==='DIV'&&!e.textContent.trim()&&e.querySelector('svg')&&!e.querySelector('img,canvas,video')&&paint(e,'c26-tile-err',[bg])){}
            else if(e.matches('[data-slot="card"]')&&light)paint(e,'panel',[...LIGHT,'rgb(249, 250, 251)']);
            else if(e.matches('[role="banner"]')&&light)paint(e,'shell',[...LIGHT,'rgb(249, 250, 251)']);
            // The interaction panel's settings sheet is an absolute layer over the chat; clearing it would show the chat through.
            else if(e.matches('[data-slot="settings-panel"]')&&light)paint(e,'panel',[...LIGHT,'rgb(249, 250, 251)']);
            // Pale accent gradient card (the "Advanced mode" setting): the gradient is dropped and the card keeps a dark outline.
            else if(e.tagName==='DIV'&&bg==='rgb(229, 242, 255)'&&getComputedStyle(e).backgroundImage==='linear-gradient(in oklab, rgb(229, 242, 255) 0%, rgb(210, 231, 254) 100%)'&&safe(e)){slot(e,'c26-nogradient c26-line');planned.add(e);}
            // Section chips inside the agent system prompt preview: grey bordered text-only spans set in the prose.
            else if(e.tagName==='SPAN'&&bg==='rgb(243, 244, 246)'&&!e.childElementCount&&ownText(e)&&parseFloat(getComputedStyle(e).borderTopWidth)>0&&paintValue(e,'borderTopColor')==='rgb(107, 114, 128)'&&paint(e,'c26-badge',[bg])){}
            // Pale accent info notice (Add tool "Voice tools"): a bordered box with an icon and a sentence; it takes the dark accent tint.
            else if(e.tagName==='DIV'&&bg==='rgb(236, 245, 254)'&&parseFloat(getComputedStyle(e).borderTopWidth)>0&&paintValue(e,'borderTopColor')==='rgb(210, 231, 254)'&&e.querySelector(':scope > svg')&&e.querySelector(':scope > p')&&paint(e,'c26-badge',[bg]))slot(e,'c26-line');
            else if(e.matches('[role="columnheader"],th')&&['rgb(243, 244, 246)','rgb(229, 231, 235)'].includes(bg))paint(e,'c26-head',[bg]);
            else if(e.matches('[role="tablist"]')&&bg!==TRANSPARENT&&(light||HOVER.includes(bg)))paint(e,'c26-head',[bg]);
            // Segmented choice (Voice Studio): a grey radiogroup track whose unselected items are ghost buttons.
            else if(e.matches('[data-slot="button-group"][role="radiogroup"]')&&bg==='rgb(243, 244, 246)')paint(e,'c26-head',[bg]);
            else if(e.matches('[data-slot="button-group"][role="radiogroup"] > [data-slot="button-group-item"][data-state="off"]')&&paint(e,'c26-row',HOVER)){}
            // Radix slider rail: a thin pale accent bar behind the blue range.
            else if(e.matches('[data-slot="slider-track-bar"]')&&['rgb(236, 245, 254)','rgb(229, 242, 255)','rgb(229, 231, 235)'].includes(bg)&&paint(e,'c26-sep',[bg])){}
            // The flow editor's sliders (LLM Prompt Maximal Tokens, flow Settings thresholds) draw a light grey rail holding the range.
            else if(e.matches('[data-slot="slider-track"] > div')&&e.childElementCount<=1&&['rgb(209, 213, 219)','rgb(229, 231, 235)'].includes(bg)&&paint(e,'c26-sep',[bg])){}
            else if(e.matches('[data-slot="input-group"],[data-slot="select-trigger"],[data-slot="popover-trigger"],[role="radiogroup"],textarea,select,input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]):not([data-slot="input-group-control"])')&&light)paint(e,'c26-field',[...LIGHT,'rgb(249, 250, 251)']);
            // A read-only shadcn input (New Connection "Connection type") is filled grey-200; it takes the field fill.
            else if(e.matches('input[data-slot="input"][readonly]:not([disabled])')&&bg==='rgb(229, 231, 235)'&&paint(e,'c26-field',[bg])){}
            // An older Material outlined field (Flow agents search): the box holds its input and the fieldset that draws the outline.
            else if(!strict&&e.tagName==='DIV'&&light&&e.querySelector(':scope > input[type="text"]')&&e.querySelector(':scope > fieldset')&&paint(e,'c26-field',[bg])) {
              all(e,':scope > fieldset').forEach(o=>slot(o,'field-outline'));
              all(e,':scope > input[placeholder]').forEach(i=>{if(paintValue(i,'opacity','::placeholder')==='0.42')slot(i,'placeholder');});
            }
            // Endpoint detail: the grey backdrop behind the live preview pane.
            else if(e.matches('div:has(> aside[role="region"][data-testid="endpoint-preview-pane"])')&&bg==='rgb(243, 244, 246)'&&paint(e,'canvas',[bg])){}
            // Read-only value boxes: a bordered grey div standing in for a disabled field.
            else if(e.tagName==='DIV'&&bg==='rgb(243, 244, 246)'&&parseFloat(getComputedStyle(e).borderTopWidth)>0&&paintValue(e,'borderTopColor')==='rgb(209, 213, 219)'&&paint(e,'c26-field',[bg])){}
            // The opaque blue-to-violet gradient call-to-action (Flow agents "Try new Agents") keeps its gradient over the button fill.
            else if(e.matches('button,a')&&bg===TRANSPARENT&&getComputedStyle(e).backgroundImage==='linear-gradient(120deg, rgb(4, 114, 236) 0%, rgb(129, 51, 255) 100%)'&&safe(e)){slot(e,'primary');planned.add(e);}
            else if(e.matches('button,a')&&bg==='rgb(18, 107, 206)'&&paint(e,'primary',[bg])) {
              if(ownText(e))plan(e,'data-cg-text','on-button');
            }
            else if(e.matches('button,a')&&bg==='rgb(227, 41, 38)'&&paint(e,'c26-badge-err',[bg])) {
              if(ownText(e))plan(e,'data-cg-text','on-button');
            }
            else if(e.matches('[data-slot="panel-root"]')&&getComputedStyle(e).backgroundImage.startsWith('radial-gradient')) {
              slot(e,'c26-nogradient');planned.add(e);
            }
            // A checkbox list row (Packaging "Select resources to export") is a label that takes a near-white hover fill.
            else if(e.matches('label:has(> button[role="checkbox"])')&&HOVER.includes(bg)&&paint(e,'c26-row',HOVER)){}
            // A table row hovered on neutral-100 (it stays hovered while its row menu is open and the page requalifies).
            else if(e.matches('tr[data-slot="table-row"],[role="row"]')&&bg==='rgb(229, 231, 235)'&&paint(e,'c26-row',[bg])){}
            else if(e.matches('button,[role="tab"],[role="radio"],a[role="link"],[role="row"] a,tr,[role="row"]')&&(light||HOVER.includes(bg))) {
              const chosen=bg!==TRANSPARENT&&(!light&&e.matches('[role="tab"],[role="radio"],button[data-state="on"],button[data-active="true"],button[aria-pressed="true"],[aria-selected="true"],[aria-current="true"]')||e.matches('[role="tab"][data-state="active"]')&&!!e.parentElement?.matches('[role="tablist"][data-variant="contained"]'));
              paint(e,chosen?'c26-selected':'c26-row',[...HOVER,...LIGHT]);
            }
            else if(strict&&e.matches('[data-scope="c26-foundation"]')&&light){if(surface(e,'c26-clear',[...LIGHT,'rgb(249, 250, 251)']))cleared.add(e);}
            // Cells paint a pale hover fill natively; keep them clear so only the row's hover shows.
            else if(e.matches('td[data-slot="table-cell"],th[data-slot="table-head"]')&&bg===TRANSPARENT){if(surface(e,'c26-clear',[TRANSPARENT]))cleared.add(e);}
            else if(strict){}
            else if(e.matches('main,[data-scope$="-microfrontend"],main > [data-test="aiAgentRoot"]')&&light)paint(e,'canvas',[...LIGHT,'rgb(249, 250, 251)']);
            // Skeleton bars and progress tracks: empty grey boxes.
            else if(e.tagName==='DIV'&&['rgb(243, 244, 246)','rgb(229, 231, 235)'].includes(bg)&&!e.childElementCount&&!e.textContent.trim()&&parseFloat(getComputedStyle(e).height)<=40&&paint(e,'c26-sep',[bg])){}
            // The highlighted bar of a schematic thumbnail (Agent Copilot "Hybrid" layout tile): an empty pale accent box.
            else if(e.tagName==='DIV'&&bg==='rgb(210, 231, 254)'&&!e.childElementCount&&!e.textContent.trim()&&parseFloat(getComputedStyle(e).height)<=40&&paint(e,'c26-selected',[bg])){}
            // An open accordion header (project Settings) is an h3 on a translucent muted tint.
            else if(lightTint(bg)&&e.matches('div,section,aside,header,li,ul,thead,tbody,tfoot,tr,th,td,h3[data-state]'))paint(e,'c26-head',[bg]);
            else if(light&&e.matches('div,section,header,nav,ul,li,table,thead,tbody,tfoot,tr,td,h1,h2,h3,h4,h5,h6,form,fieldset,aside,article,footer,dl,dt,dd'))if(surface(e,'c26-clear',[...LIGHT,'rgb(249, 250, 251)']))cleared.add(e);
            const st=getComputedStyle(e);
            if(!strict&&!e.matches('[data-slot="card"],[role="banner"]')&&['Top','Right','Bottom','Left'].some(side=>parseFloat(st['border'+side+'Width'])>0&&LINES.includes(paintValue(e,'border'+side+'Color'))))slot(e,'c26-line');
          }
          // Disabled shadcn fields stay interactive-native, but a bright white box on the dark page is paint-only fixable.
          if(!strict) for(const e of region.querySelectorAll('[data-slot="select-trigger"][disabled],[data-slot="input"][disabled],[data-slot="textarea"][disabled]')) {
            if(e.closest(PROTECTED)||!LIGHT.includes(paintValue(e,'backgroundColor'))||getComputedStyle(e).backgroundImage!=='none')continue;
            const leaves=[e,...e.querySelectorAll('*')].filter(t=>t.tagName.toLowerCase()==='svg'||!t.closest('svg')&&(t.matches('input,textarea')||ownText(t)));
            // The text guard skips disabled subtrees, so a leaf with unmapped ink would sit unreadable on the repainted box.
            if(leaves.some(t=>![...INK,...SUB,'rgb(18, 107, 206)','rgb(23, 86, 155)',...ERR,'rgb(24, 99, 41)'].includes(paintValue(t,'color'))))continue;
            plan(e,'data-cg-slot','c26-field');planned.add(e);
            for(const t of leaves)ink(t,t.tagName.toLowerCase()==='svg'?'icon':'text');
          }
          // A disabled fieldset (AI Agent Knowledge tab "Select an existing knowledge store" before a search mode is chosen)
          // dims its rows to half opacity; safe() skips the subtree, so its inks and grey avatar fallbacks are mapped here.
          if(!strict) for(const fs of region.querySelectorAll('fieldset:disabled')) {
            if(fs.closest(PROTECTED))continue;
            const nodes=[...fs.querySelectorAll('*')].filter(t=>!t.closest(PROTECTED));
            const fills=nodes.filter(t=>paintValue(t,'backgroundColor')!==TRANSPARENT||getComputedStyle(t).backgroundImage!=='none');
            if(fills.some(t=>!t.matches('span[data-slot="avatar-fallback"]')||!['rgb(229, 231, 235)','rgb(243, 244, 246)'].includes(paintValue(t,'backgroundColor'))||getComputedStyle(t).backgroundImage!=='none'))continue;
            const leaves=nodes.filter(t=>t.tagName.toLowerCase()==='svg'||!t.closest('svg')&&ownText(t));
            // Gray-300 radio glyphs already read on the dark page and stay native.
            const mapped=leaves.filter(t=>paintValue(t,'color')!=='rgb(196, 205, 218)');
            if(mapped.some(t=>![...INK,...SUB,'rgb(18, 107, 206)','rgb(23, 86, 155)'].includes(paintValue(t,'color'))))continue;
            fills.forEach(t=>{plan(t,'data-cg-slot','c26-badge');planned.add(t);});
            for(const t of mapped)ink(t,t.tagName.toLowerCase()==='svg'?'icon':'text');
          }
        };
        c26Run=r=>c26Surfaces(r,true);
        const sideScope=unique(layout,'[data-scope="sidebar-microfrontend"]');
        const side=sideScope&&unique(sideScope,'[data-slot="sidebar-container"] > [data-slot="sidebar-inner"][data-sidebar="sidebar"]');
        if(owns&&sideScope&&side&&unique(side,'[data-slot="sidebar-header"]')&&unique(side,'[data-slot="sidebar-content"]')&&unique(side,'[data-slot="sidebar-footer"]')) {
          boundaries.push([sideScope,family]);
          if(!paint(sideScope,'shell')||!paint(side,'shell'))rejected.add(family);
          if(getComputedStyle(side.parentElement).borderRightColor==='rgb(229, 231, 235)')slot(side.parentElement,'rail-boundary');
          // A pinned sidebar keeps its header Pin button on the pale sub-accent fill; it takes the selected fill instead.
          all(side,'[data-slot="sidebar-menu-button"],[data-slot="sidebar-menu-sub-button"],[data-slot="button"],[data-slot="popover-trigger"],[data-slot="dropdown-menu-trigger"]').forEach(e=>paint(e,e.matches('[data-slot="sidebar-header"] button[data-slot="button"].bg-sidebar-sub-accent')?'c26-selected':'c26-nav',HOVER));
          // Group headers wrap their menu button in a collapsible trigger that takes the same pale hover fill.
          all(side,'button[data-slot="collapsible-trigger"]').forEach(e=>paint(e,'c26-row',HOVER));
          all(side,'[data-slot$="badge"]').forEach(badge);
          // The sidebar footer user menu trigger shows the initials on an avatar fallback that can be a pale tint while it loads.
          all(side,'[data-slot="sidebar-footer"] span[data-slot="avatar-fallback"]').forEach(badge);
          all(side,'[data-slot="sidebar-separator"]').forEach(e=>paint(e,'c26-sep',['rgb(209, 213, 219)']));
          walk(side);
        }
        const toolScope=unique(layout,'[data-scope="global-toolbar-microfrontend"]');
        const toolInner=toolScope&&unique(toolScope,':scope > div');
        if(owns&&toolScope&&toolInner) {
          if(!paint(toolScope,'shell')||!paint(toolInner,'shell'))rejected.add(family);
          // The AI Assist label is native gradient ink; only the labelled icon buttons are repainted.
          for(const b of all(toolScope,'button[aria-label][data-slot],a[aria-label][data-slot="button"]')) {
            // A pressed toggle (the open interaction panel) keeps a pale accent fill; it takes the selected fill instead.
            const on=b.matches('[aria-pressed="true"],[aria-expanded="true"]')&&['rgb(229, 242, 255)','rgb(236, 245, 254)'].includes(paintValue(b,'backgroundColor'));
            // The Projects home user menu trigger shows the initials on a pale primary-50 avatar fallback.
            boundaries.push([b,family]);paint(b,on?'c26-selected':'c26-nav',HOVER);all(b,'span[data-slot="avatar-fallback"]').forEach(badge);walk(b);
          }
          // "Toggle search bar" opens a white input group in the toolbar; it is painted as a field with mapped ink.
          for(const g of all(toolScope,'[data-slot="input-group"]'))if(paint(g,'c26-field',[...LIGHT,'rgb(249, 250, 251)'])){boundaries.push([g,family]);walk(g);}
          // While the AI Assist panel is open its toggle sits on a pale accent fill; only that fill is repainted.
          // The toggle is usually still hovered when it opens, so its fill is then the hover tint.
          for(const b of all(toolScope,'button[data-slot="button"][aria-expanded="true"]:not([aria-label])'))if(['rgb(229, 242, 255)','rgb(236, 245, 254)'].includes(paintValue(b,'backgroundColor')))paint(b,'c26-selected',['rgb(229, 242, 255)','rgb(236, 245, 254)']);
        }
        // The layout sits on a white holder inside the app wrapper; the holder shows through gaps in the top bar.
        const frame=layout.parentElement?.parentElement;
        if(owns&&frame?.id==='platform-agent-app-wrapper'&&frame.parentElement===app&&unique(frame,':scope > aside[data-platform-agent-root]'))paint(layout.parentElement,'c26-clear',LIGHT);
        const headerRoot=unique(layout,'#main-content-toolbar-root');
        const logoScope=headerRoot&&(unique(headerRoot,':scope > [data-scope]')||unique(headerRoot,':scope > div:not([data-scope]):has(> div[data-scope="c26-foundation"]:only-child)'));
        if(owns&&logoScope&&paint(logoScope,'shell')) {
          const bar=headerRoot.parentElement?.parentElement;
          // A transparent bar shows the layout holder above and below the toolbar scope; give it the shell fill.
          if(bar&&getComputedStyle(bar).borderBottomColor==='rgb(229, 231, 235)')slot(bar,paintValue(bar,'backgroundColor')===TRANSPARENT?'shell c26-header-line':'c26-header-line');
          all(logoScope,'div,header').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))paint(e,'shell');});
          all(logoScope,'[data-slot="select-trigger"]').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))paint(e,'c26-field');});
          all(logoScope,'svg[role="img"]').forEach(s=>{mono(s);logoInk(s);});
          // Plain round spans count too (Agent Copilot "Not saved yet" pill); badge() still requires a pill and a listed tint.
          all(logoScope,'[data-slot$="badge"],span[data-testid$="-badge"],span').forEach(badge);
          boundaries.push([logoScope,family]);walk(logoScope);
        }
        if(owns&&indexRoute) {
          const pageScope=unique(layout,'main [data-scope="project-overview-microfrontend"]');
          const page=pageScope&&unique(pageScope,':scope > div');
          const content=pageScope&&unique(pageScope,'#mainContent');
          const projects=pageScope&&unique(pageScope,'nav[aria-label="Projects"]');
          if(pageScope&&page&&content&&projects&&unique(content,'h1')&&content.querySelector('[data-slot="card"]')) {
            boundaries.push([pageScope,family]);
            if(!paint(pageScope,'canvas')||!paint(page,'canvas',[...LIGHT,'rgb(249, 250, 251)'])||!paint(projects,'shell'))rejected.add(family);
            if(getComputedStyle(projects).borderRightColor==='rgb(229, 231, 235)')slot(projects,'rail-boundary');
            all(pageScope,'[data-slot="card"]').forEach(e=>{if(!paint(e,'panel'))rejected.add(family);});
            all(pageScope,'[data-slot="input-group"]').forEach(e=>paint(e,'c26-field'));
            // Project rows reveal a "More options" dropdown trigger that takes a pale hover fill; pinned projects get their own list.
            all(pageScope,'[data-slot="button"],[data-slot="dropdown-menu-trigger"]').forEach(e=>paint(e,'c26-nav',HOVER));
            all(pageScope,'ul[aria-label="All projects"] > li,ul[aria-label="Pinned projects"] > li,[data-slot="card-content"] ul > li > a').forEach(e=>paint(e,'c26-row',HOVER));
            all(pageScope,':scope > div > a[href="#mainContent"]').forEach(e=>paint(e,'panel'));
            // Card badges and glyph circles take the same dark tints as on module pages.
            all(pageScope,'[data-slot$="badge"]').forEach(badge);
            all(pageScope,'[data-slot="card"] span:not([data-slot]),[data-slot="card"] div:not([data-slot])').forEach(greyGlyph);
            // Loading skeleton bars of the activity and recent lists: empty grey boxes.
            all(pageScope,'div:empty').forEach(e=>{const bg=paintValue(e,'backgroundColor');if(['rgb(243, 244, 246)','rgb(229, 231, 235)'].includes(bg)&&parseFloat(getComputedStyle(e).height)<=64)paint(e,'c26-sep',[bg]);});
            // Product Updates carousel: the grey well around a letterboxed slide image. Only the well is painted; the image stays native.
            all(pageScope,'[data-slot="card"] [aria-roledescription="slide"] > div').forEach(e=>{if(e.childElementCount===1&&e.firstElementChild.tagName==='IMG'&&!Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))paint(e,'canvas',['rgb(243, 244, 246)']);});
            walk(pageScope);
          } else rejected.add(family);
        }
        // Project pages built from the shared shadcn components. Every known light surface in <main>
        // is repainted and every text leaf must carry known ink, otherwise the page stays native.
        family='c26-page';
        if(enabled(family)&&(c26Page||voiceAdminRoute)) {
          // Pages nest <main id="mainContent"> inside the layout's own <main>; the outer one is the root.
          const mains=layout.querySelectorAll('main'),main=mains.length&&mains.length<=2?mains[0]:null;
          if(main&&main.querySelector('[data-scope]')) {
            boundaries.push([main,family]);
            c26Surfaces(main);
            walk(main);
          }
          // Create / edit side panel of the module pages (a Paper outside <main>).
          const sidePanel=unique(app,'#editSidebarWrapper[data-test="EditSidebar"][role="region"][aria-labelledby="editSidebarTitle"]');
          if(sidePanel&&unique(sidePanel,'#editSidebarTitle')) {
            boundaries.push([sidePanel,family]);
            if(paint(sidePanel,'panel'))slot(sidePanel,'c26-line');else rejected.add(family);
            c26Surfaces(sidePanel);
            walk(sidePanel);
          }
          // A legacy MUI menu opened from a button in the page (Flow agents card "More options"): the menu and its button name each other by id.
          // Its MUI v4 classes carry generated suffixes (MuiPopover-paper-308), so roles and the id link identify it.
          for(const paper of all(doc,'[role="presentation"] > [class*="MuiPopover-paper"]')) {
            const menu=unique(paper,':scope > ul[role="menu"][aria-labelledby]'),id=menu?.getAttribute('aria-labelledby');
            const trigger=id&&!/\s/.test(id)?unique(layout,'#'+CSS.escape(id)):null;
            if(!trigger?.matches('[aria-haspopup="true"],[aria-haspopup="menu"]')||menu.id!=='menuForButton-'+id||paper.childElementCount!==1)continue;
            const portal=paper.parentElement;
            if(![...menu.children].every(li=>li.matches('li[role="menuitem"],hr,[role="separator"]'))){rejected.add(family);continue;}
            boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
            if(!surface(paper,'overlay')){rejected.add(family);continue;}
            // The focused or hovered item keeps the native pale-blue highlight: it takes the selected fill.
            all(menu,':scope > li[role="menuitem"]').forEach(e=>{if(!safe(e))return;slot(e,'menu-item');text(e);const bg=paintValue(e,'backgroundColor');if(['rgba(236, 245, 254, 0.84)','rgb(236, 245, 254)'].includes(bg))surface(e,'workspace-selected',[bg]);});
          }
        }
        // Chat panels of the unified layout: the interaction panel and the AI Assist side panel.
        family='chat';
        const HLJS={'rgb(36, 41, 46)':'text','rgb(106, 115, 125)':'secondary','rgb(0, 92, 197)':'accent','rgb(111, 66, 193)':'accent','rgb(3, 47, 98)':'success','rgb(34, 134, 58)':'success','rgb(215, 58, 73)':'error'};
        if(enabled(family)) {
          for(const [host,scope] of [['aside#interactionPanel','[data-scope="interaction-panel-microfrontend"]'],['aside[data-platform-agent-root]:not([data-platform-agent-view="closed"])','[data-scope="platform-agent-microfrontend"]']]) {
            const aside=unique(app,host),sc=aside&&unique(aside,scope);
            if(!sc)continue;
            boundaries.push([sc,family]);
            if(!paint(sc,'panel',[...LIGHT,TRANSPARENT]))rejected.add(family);
            // The open side panel pads the app wrapper around the layout, which shows its own pale frame.
            const frame=aside.parentElement;
            if(frame?.id==='platform-agent-app-wrapper'&&frame.parentElement===app&&paintValue(frame,'backgroundColor')!==TRANSPARENT)paint(frame,'canvas',[...LIGHT,'rgb(249, 250, 251)']);
            c26Surfaces(sc);
            // Chat history rows (each carries its own options trigger): the open one keeps a pale accent fill.
            all(sc,'div[role="button"][tabindex="0"]:has(> [data-slot="dropdown-menu-trigger"])').forEach(e=>paint(e,e.matches('[aria-current="true"]')&&paintValue(e,'backgroundColor')!==TRANSPARENT?'c26-selected':'c26-row',HOVER));
            // Usage quota tracks: a grey bar that holds only its blue fill.
            all(sc,'[role="progressbar"][aria-valuemax]').forEach(e=>{if(e.childElementCount===1&&!e.textContent.trim()&&paintValue(e.firstElementChild,'backgroundColor')==='rgb(18, 107, 206)')paint(e,'c26-sep',['rgb(243, 244, 246)','rgb(229, 231, 235)']);});
            // Tool-call payloads are highlight.js blocks in its GitHub light token colours; an unlisted token colour refuses.
            for(const code of all(sc,'pre > code.hljs'))for(const e of [code,...all(code,'span[class^="hljs-"]')]){const role=HLJS[paintValue(e,'color')];if(role)plan(e,'data-cg-text',role);}
            walk(sc);
          }
          // The interaction panel's scope picker opens in its own floating root portalled to <body>.
          const floatRoot=unique(doc,'body > [data-scope="interaction-panel-microfrontend"][data-testid="interaction-panel-floating-root"]');
          const picker=floatRoot&&unique(floatRoot,':scope > [data-testid="scope-picker-popover"]');
          if(picker&&unique(picker,'ul[role="listbox"]')) {
            boundaries.push([picker,family]);
            if(!paint(picker,'overlay'))rejected.add(family);
            if(LINES.includes(paintValue(picker,'borderTopColor'))&&parseFloat(getComputedStyle(picker).borderTopWidth)>0)slot(picker,'c26-line');
            c26Surfaces(picker);
            all(picker,'[data-testid="scope-row-icon"]').forEach(e=>paint(e,'c26-badge',['rgb(229, 242, 255)','rgb(236, 245, 254)']));
            all(picker,'ul[role="listbox"] > li[role="option"]').forEach(e=>paint(e,e.matches('[aria-selected="true"]')&&paintValue(e,'backgroundColor')!==TRANSPARENT?'c26-selected':'c26-row',HOVER));
            // Search mode: a grey round close button that only holds its icon, and a half-alpha dark placeholder.
            all(picker,'button').forEach(b=>{if(paintValue(b,'backgroundColor')==='rgb(229, 231, 235)'&&!b.textContent.trim()&&b.querySelector('svg'))paint(b,'node',['rgb(229, 231, 235)']);});
            all(picker,'input[type="search"][placeholder]').forEach(e=>{if(paintValue(e,'color','::placeholder')==='oklab(0.210081 -0.00294439 -0.0316202 / 0.5)')slot(e,'placeholder');});
            walk(picker);
          }
          // Full-screen onboarding of the AI Assist (a modal dialog portal outside the aside).
          const onboarding=unique(doc,'[data-scope="platform-agent-microfrontend"][role="dialog"][aria-modal="true"]:has([data-testid="onboarding-stepper"])');
          if(onboarding) {
            boundaries.push([onboarding,family]);
            if(!paint(onboarding,'panel',[...LIGHT,TRANSPARENT]))rejected.add(family);
            c26Surfaces(onboarding);
            all(onboarding,'[data-testid="onboarding-stepper"] div.h-px[aria-hidden="true"]').forEach(e=>paint(e,'c26-sep',['rgb(229, 231, 235)']));
            walk(onboarding);
          }
        }
        // Radix popover / dropdown portals of the unified layout.
        family='global';
        // An item-aligned Radix select has no popper wrapper: its listbox sits in a plain fixed div in the portal host.
        // A select inside the flow editor's Edit Node panel portals into a host under #app-container instead of <body>.
        const aligned=[...doc.querySelectorAll('body > [data-scope] > div:not([data-radix-popper-content-wrapper]) > [data-slot="select-content"][role="listbox"],#app-container > [data-scope] > div > div:not([data-radix-popper-content-wrapper]) > [data-slot="select-content"][role="listbox"]')].map(e=>e.parentElement).filter(w=>getComputedStyle(w).position==='fixed');
        // A Base UI combobox (endpoint Target picker) portals a presentation positioner holding its popup.
        const based=all(doc,'[data-base-ui-portal] > [role="presentation"]').filter(w=>w.children.length===1&&w.firstElementChild.matches('[data-slot="combobox-content"]'));
        // A Base UI combobox popup can also sit in its portal without a single-child positioner (endpoint Snapshot, simulator Scenario).
        const loose=all(doc,'[data-base-ui-portal] [data-slot="combobox-content"]').filter(c=>!based.some(w=>w.firstElementChild===c)).map(c=>[c.closest('[data-base-ui-portal]'),c]);
        if(enabled(family)) for(const [wrap,pop] of [...[...doc.querySelectorAll('[data-radix-popper-content-wrapper]'),...aligned,...based].map(w=>[w,w.children.length===1?w.firstElementChild:null]),...loose]) {
          if(!pop||!pop.matches('[data-slot="popover-content"],[data-slot="dropdown-menu-content"],[data-slot="select-content"],[data-slot="prompt-template-token-menu"],[data-slot="prompt-template-token-reference"],[data-slot="combobox-content"]'))continue;
          boundaries.push([pop,family]);plan(wrap,'data-cg-owner',family);
          if(!paint(pop,'overlay'))rejected.add(family);
          if(LINES.includes(paintValue(pop,'borderTopColor'))&&parseFloat(getComputedStyle(pop).borderTopWidth)>0)slot(pop,'c26-line');
          c26Surfaces(pop);
          all(pop,'button,[role="menuitem"],[role="option"]').forEach(e=>{
            if(paintValue(e,'backgroundColor')==='rgb(210, 231, 254)')paint(e,'c26-selected',['rgb(210, 231, 254)']);
            // The active option of a combobox list (snippet menu) keeps a pale accent fill.
            else if(e.matches('[role="option"][aria-selected="true"]')&&paint(e,'c26-selected',['rgb(236, 245, 254)','rgb(229, 242, 255)'])){}
            // A highlighted destructive item (Delete) takes a pale red fill natively; it keeps the dark row.
            else if(e.matches('[data-variant="destructive"]'))paint(e,'c26-row',[...HOVER,'rgb(253, 234, 234)']);
            else paint(e,'c26-row',HOVER);
          });
          all(pop,'[data-slot="separator"],[data-slot="dropdown-menu-separator"],[role="separator"],[role="none"]').forEach(e=>paint(e,'c26-sep',['rgb(229, 231, 235)','rgb(209, 213, 219)']));
          // Brand persona picker: radio rows, the checked one on a pale accent fill.
          all(pop,'[data-testid="persona-select-options"] > div:has(> label > input[type="radio"])').forEach(e=>paint(e,e.matches(':has(> label > input:checked)')&&paintValue(e,'backgroundColor')!==TRANSPARENT?'c26-selected':'c26-row',HOVER));
          walk(pop);
          // Disabled menu items keep their native dimming, but their dark ink would vanish on the repainted overlay.
          for(const it of pop.querySelectorAll('[role="menuitem"][aria-disabled="true"][data-slot]')) {
            const leaves=[it,...it.querySelectorAll('*')].filter(t=>t.tagName.toLowerCase()==='svg'||!t.closest('svg')&&ownText(t));
            if(it.closest(PROTECTED)||paintValue(it,'backgroundColor')!==TRANSPARENT||getComputedStyle(it).backgroundImage!=='none'||leaves.some(t=>![...INK,...SUB,...ERR].includes(paintValue(t,'color'))&&(t.tagName.toLowerCase()==='svg'||!inkRole(paintValue(t,'color'))))){rejected.add(family);continue;}
            for(const t of leaves)ink(t,t.tagName.toLowerCase()==='svg'?'icon':'text');
          }
        }
        // Radix dialogs (confirmations, wizards). The overlay stays native; only the dialog surface is repainted.
        if(enabled(family)) for(const dlg of all(doc,'[role="dialog"][data-slot$="dialog-content"],[role="alertdialog"][data-slot$="dialog-content"]')) {
          const host=dlg.closest('[data-scope]');
          boundaries.push([dlg,family]);if(host)plan(host,'data-cg-owner',family);
          if(!paint(dlg,'overlay'))rejected.add(family);
          slot(dlg,'c26-line');
          c26Surfaces(dlg);
          walk(dlg);
        }
        // Radix toasts in the fixed notification region. A natively coloured toast stays native; its semantic border is kept.
        if(enabled(family)) for(const toast of all(doc,'[role="region"] > ol[data-slot="toast-viewport"] > li[data-slot="toast"]')) {
          if(!LIGHT.includes(paintValue(toast,'backgroundColor')))continue;
          boundaries.push([toast,family]);
          if(!paint(toast,'overlay'))rejected.add(family);
          c26Surfaces(toast);
          walk(toast);
        }
      }
      }
      if(!workspaceRoute) {
      const nav=unique(app,'.SIDEBAR_WRAPPER nav');
      family='shell';
      if(enabled(family)&&nav && nav.querySelector('#sidebarGroupBuildList') && surface(nav,'shell')) {
        boundaries.push([nav,family]);
        controls(nav);applied++;
        all(nav,'.MuiListItem-button').forEach(e=>slot(e,'nav-item'));
        all(nav,'.MuiListItemIcon-root > svg:not(.MuiSvgIcon-root)').forEach(mono);
        if(getComputedStyle(nav.parentElement).borderRightColor==='rgb(227, 233, 248)')slot(nav.parentElement,'rail-boundary');
        all(nav,'li:has(> .MuiCollapse-root > .MuiCollapse-wrapper > .MuiCollapse-wrapperInner > ul[id^="sidebarGroup"])').forEach(e=>surface(e,'shell',['rgb(227, 233, 248)',TRANSPARENT]));
      }
      const banner=unique(app,'[role="banner"]');
      const list=unique(app,'main#mainContent:has([role="table"]),div#mainContent:has([role="table"])');
      const table=list?unique(list,'[role="table"]'):null;
      // Heading IDs and table labels differ on several native Cognigy pages.
      // Keep both identities explicit instead of treating every table as a list.
      const resourceMap={
        endpoints:['AgentEndpointsHeader','endpointListHeader'],snapshots:['AgentSnapshotsHeader','snapshotListHeader'],
        playbooks:['AgentPlaybooksHeader','playbookListHeader'],flows:['AgentFlowsHeader','flowListHeader'],
        knowledge:['AgentKnowledgeStoresHeader','knowledgeStoresListHeader','functionListHeader'],
        'large-language-models':['AgentLargeLanguageModelsHeader','largeLanguageModelListHeader','largeLanguageModelsListHeader'],
        lexicons:['AgentLexiconsHeader','lexiconListHeader'],goals:['AgentGoalsHeader','goalListHeader','goalsListHeader'],
        connections:['AgentConnectionsHeader','connectionListHeader'],'nlu-connectors':['AgentNLUConnectorsHeader','nluConnectorListHeader'],
        functions:['AgentFunctionsHeader','functionListHeader'],'handover-providers':['AgentHandoverProvidersHeader','handoverProviderListHeader'],
        locales:['LocalizationHeader','localeListHeader'],tokens:['AgentTokensHeader','tokenListHeader'],
        members:['AgentMembersHeader','memberListHeader'],contacts:['ContactProfilesHeader','genericHeaderId']
      };
      const resource=/^\/project\/[^/]+\/[^/]+\/([^/]+)\/?$/.exec(loc.pathname)?.[1];
      const resourceHooks=resourceMap[resource];
      const resourceMatch=!!resourceHooks&&banner?.getAttribute('data-test')===resourceHooks[0]&&
        !!unique(banner,'h1#'+resourceHooks[1])&&table?.getAttribute('aria-labelledby')===(resourceHooks[2]||resourceHooks[1]);
      const listPage=!!resource && table && table.querySelectorAll('[role="rowgroup"]').length===2&&resourceMatch;
      const knowledgeWizardMain=resource==='knowledge'&&banner?.getAttribute('data-test')==='AgentKnowledgeStoresHeader'&&unique(banner,'h1#knowledgeStoresListHeader')&&unique(app,'main#mainContent:has(.MuiStepper-root):has(input#field-name):has(input[type="radio"])');
      const knowledgeWizard=!!knowledgeWizardMain&&knowledgeWizardMain.querySelectorAll('.MuiStep-root').length===4&&knowledgeWizardMain.querySelectorAll('form').length===2;
      // Knowledge mounts a spinner-only main before choosing list or onboarding.
      // Match its actual bounded structure, never a generic application spinner.
      const knowledgeLoadingMain=resource==='knowledge'&&banner?.getAttribute('data-test')==='AgentKnowledgeStoresHeader'&&unique(banner,'h1#knowledgeStoresListHeader')&&unique(app,'main#mainContent');
      const knowledgeLoader=knowledgeLoadingMain?.firstElementChild;
      const knowledgeLoading=!!knowledgeLoadingMain&&knowledgeLoadingMain.childElementCount===1&&knowledgeLoader?.matches('div')&&knowledgeLoader.childElementCount===1&&knowledgeLoader.firstElementChild.matches('.MuiCircularProgress-root[role="progressbar"]')&&!knowledgeLoadingMain.querySelector('input,button,form,[role="table"]');
      const flowRoute=/^\/project\/[^/]+\/[^/]+\/flow\/[^/]+\/(chart|nlu|settings)(?:\/intent\/[^/]+|\/[^/]+)?\/?$/.exec(loc.pathname)?.[1];
      // In the unified layout the gallery is the Flows > Flow agents tab, painted by the c26-page family instead.
      const gallery=unique(app,'main#mainContent[data-test="aiAgentMainContent"]:has([data-pa-id="agents-grid"]):not([data-unified-layout-root="true"] *)');
      // The named gallery header mounts before its grid and title finish loading.
      // Its own native paint/text guards do not depend on those sibling contents.
      const galleryHeader=resource==='ai-agents'&&banner?.getAttribute('data-test')==='AIAgentListHeader';
      family='banner';
      if(enabled(family)&&banner && ((flowRoute&&banner.querySelector('#flowChartEditorTabItem'))||listPage||gallery||galleryHeader||knowledgeWizard||knowledgeLoading) && surface(banner,'shell',resource==='contacts'?[...LIGHT,TRANSPARENT]:LIGHT)) {
        boundaries.push([banner,family]);
        controls(banner);workspaceText(banner);if(resource==='contacts')workspaceComponents(banner);applied++;
        // List-page banner keeps its native inner project-picker strip.
        if(listPage||gallery||galleryHeader||knowledgeWizard||knowledgeLoading)all(banner,':scope > div:has([data-test-id="AgentBadgeDropdownButton"])').forEach(e=>surface(e,'shell'));
        // Before the project resolves, the native picker strip is empty white.
        if(listPage||knowledgeLoading||galleryHeader) {
          const pendingPicker=banner.firstElementChild;
          if(pendingPicker?.matches('div:empty'))surface(pendingPicker,'shell');
        }
        all(banner,'[role="button"] .MuiSvgIcon-root').forEach(mono);
        const picker=banner.querySelector('[data-test-id="AgentBadgeDropdownButton"]');
        if(picker && surface(picker.parentElement,'panel')) {
          text(picker.parentElement);
          all(picker,'.MuiSvgIcon-root').forEach(e=>text(e,'icon'));
        }
        if(resource==='flows'||resource==='large-language-models')for(const button of banner.querySelectorAll('button[data-test="manage-llm-settings-button"].MuiButton-outlinedPrimary.Mui-disabled:disabled')) {
          const label=unique(button,':scope > .MuiButton-label');
          const icon=label&&unique(label,':scope > .MuiButton-startIcon > .MuiSvgIcon-root');
          if(label&&icon&&button.childElementCount===1&&label.childElementCount===1&&paintValue(button,'backgroundColor')==='rgb(255, 255, 255)'&&getComputedStyle(button).backgroundImage==='none'&&[button,label,icon].every(e=>paintValue(e,'color')==='rgba(0, 0, 0, 0.26)'&&!e.style.getPropertyPriority('color'))) {
            plan(button,'data-cg-slot','disabled-action');plan(label,'data-cg-slot','disabled-action-label');plan(icon,'data-cg-text','muted');
          }
        }
        if(resource==='snapshots')for(const button of banner.querySelectorAll('button.MuiButton-containedPrimary')) {
          if(button.classList.contains('Mui-disabled')!==button.disabled){rejected.add(family);continue;}
          if(!button.disabled)continue;
          const label=unique(button,':scope > span.MuiButton-label');
          const svg=label&&unique(label,':scope > span.MuiButton-startIcon > svg.MuiSvgIcon-root');
          const paths=svg?Array.from(svg.querySelectorAll('path')):[];
          if(button.childElementCount!==1||!label||label.childElementCount!==1||!svg||paths.length!==1||svg.childElementCount!==1||
            paintValue(button,'backgroundColor')!=='rgba(0, 0, 0, 0.12)'||paintValue(button,'color')!=='rgba(0, 0, 0, 0.26)'||
            paintValue(button,'boxShadow')!=='none'||getComputedStyle(button).backgroundImage!=='none'||getComputedStyle(button).opacity!=='1'||
            paintValue(label,'color')!=='rgba(0, 0, 0, 0.26)'||getComputedStyle(label).backgroundColor!==TRANSPARENT||getComputedStyle(label).opacity!=='1'||
            button.style.getPropertyPriority('color')||label.style.getPropertyPriority('color')||paths[0].style.getPropertyPriority('fill')||
            getComputedStyle(paths[0]).fill!=='rgba(0, 0, 0, 0.26)'||getComputedStyle(paths[0]).stroke!=='none') {rejected.add(family);continue;}
          // Explicit disabled-state exception, like disabled Send. No semantic,
          // opacity, shadow or hit-area changes; native disabled attributes stay.
          plan(button,'data-cg-slot','disabled-action');plan(label,'data-cg-slot','disabled-action-label');plan(paths[0],'data-cg-slot','disabled-action-icon');
        }
      }
      // Utility pages have a qualified header and body, separate from lists.
      if(enabled('list')&&resource==='connections'&&banner?.getAttribute('data-test')==='AgentConnectionsHeader') {
        family='list';
        const dialog=unique(doc,'.MuiDialog-paper[role="dialog"][aria-labelledby="connectionEditorDialogTitle"]');
        if(dialog&&unique(dialog,'h1#connectionEditorDialogTitle')&&unique(dialog,'form')) {
          boundaries.push([dialog,family]);plan(dialog.closest('.MuiDialog-root'),'data-cg-owner',family);
          if(!surface(dialog,'overlay'))rejected.add(family);else workspaceComponents(dialog);
        }
      }
      family='utility';
      const utilityHooks={logs:['AgentLogsHeader','genericCollapsibleHeaderId'],trainer:['IntentTrainerHeader','genericCollapsibleHeaderId'],extensions:['AgentExtensionsHeader','genericHeaderId'],packaging:['AgentPackagesHeader','genericHeaderId']};
      const utility=utilityHooks[resource];
      let utilityPage=knowledgeWizard?knowledgeWizardMain:knowledgeLoading?knowledgeLoadingMain:null;
      if(utility&&banner?.getAttribute('data-test')===utility[0]&&unique(banner,'h1#'+utility[1])) {
        const main=unique(app,'#mainContent');
        if(main?.parentElement===banner.parentElement)utilityPage=main.parentElement;
      }
      if(/\/simulator\/(overview|scenarios|runner)\/?$/.test(loc.pathname)) {
        const simulator=unique(app,'[data-test="SimulationEditorHeader"]');
        const tab={overview:'simulationOverviewTabItem',scenarios:'scenarioListEditorTabItem',runner:'simulationRunsEditorTabItem'}[loc.pathname.replace(/\/$/,'').split('/').at(-1)];
        const scenariosHeader=simulator&&unique(simulator,'[role="banner"][data-test="AgentSimulationsHeader"]:has(h1#simulationListHeader)');
        const scenariosMain=simulator&&unique(simulator,'main#mainContent');
        const standaloneScenarios=loc.pathname.endsWith('/simulator/scenarios')&&scenariosHeader&&scenariosMain&&
          scenariosHeader.parentElement===scenariosMain.parentElement&&
          scenariosHeader.parentElement.parentElement===simulator&&
          unique(simulator,':scope > [role="banner"]')&&unique(scenariosHeader,'[role="search"]');
        if(simulator&&unique(simulator,'#simulationListHeader')&&(unique(simulator,'#'+tab+'[aria-selected="true"]')||standaloneScenarios))utilityPage=simulator;
      }
      const scenarioCreate=loc.pathname.endsWith('/simulator/create')&&unique(app,'div[data-test="SimulationEditorHeader"]:not([role])');
      const scenarioForm=scenarioCreate&&unique(scenarioCreate,'form:has(input#field-name[required]):has(input#field-personaName[required]):has(textarea#field-persona[required]):has(textarea#field-mission[required]):has(input[name="maxTurns"][type="hidden"])');
      if(scenarioForm&&unique(scenarioCreate,'[role="banner"][data-test="SimulationEditorHeader"] h1#simulationListHeader')&&
        scenarioCreate.querySelectorAll('.MuiCard-root[role="button"]:has(img):has(button)').length===2)utilityPage=scenarioCreate;
      const knowledgeDetail=/^\/project\/[^/]+\/[^/]+\/knowledge\/[^/]+\/?$/.test(loc.pathname);
      if(knowledgeDetail&&banner?.getAttribute('data-test')==='AgentKnowledgeSourcesHeader'&&unique(banner,'#knowledgeSourcesListHeader')) {
        const main=unique(banner.parentElement,':scope > main#mainContent');
        if(main?.parentElement===banner.parentElement&&unique(main,'#KnowledgeSource-Tab-sources')&&unique(main,'#KnowledgeSource-Tab-connectors'))utilityPage=main.parentElement;
      }
      const endpointDetail=/^\/project\/[^/]+\/[^/]+\/endpoint\/[^/]+\/?$/.test(loc.pathname);
      if(endpointDetail&&banner?.getAttribute('data-test')==='EndpointEditorHeader'&&unique(banner,'#endpointEditorHeader')) {
        const page=banner.parentElement;
        if(unique(page,'main#mainContent form[aria-labelledby="endpointEditorHeader"]'))utilityPage=page;
      }
      const newGoal=loc.pathname.endsWith('/goal/new')&&banner?.getAttribute('data-test')==='GoalDetailsHeader'&&unique(banner,'h1#genericHeaderId');
      const goalPage=newGoal?banner.parentElement?.parentElement:null;
      const goalBody=goalPage&&unique(goalPage,':scope > div:has(> .MuiDialogContent-root):has(> .MuiDialogActions-root[role="group"])');
      if(goalBody&&goalBody.querySelectorAll(':scope > .MuiDialogContent-root').length===3&&
        goalBody.querySelectorAll('input.MuiInputBase-input[type="text"][required]').length===2&&
        goalBody.querySelectorAll('textarea.MuiInputBase-input:not([aria-hidden])').length===2&&
        unique(goalBody,'.MuiDialogActions-root > button[type="button"]')&&unique(goalBody,'.MuiDialogActions-root > div > button[type="submit"]'))utilityPage=goalPage;
      // Create AI Agent: its named header, the six-step stepper and one step body.
      const agentWizard=/^\/project\/[^/]+\/[^/]+\/ai-agents\/new\/?$/.test(loc.pathname)&&banner?.getAttribute('data-test')==='AI-Agent-Wizard'&&unique(banner,'h1#genericHeaderId');
      const agentWizardMain=agentWizard&&unique(banner.parentElement,':scope > #mainContent');
      if(agentWizardMain&&agentWizardMain.querySelectorAll('.MuiStepper-root > .MuiStep-root').length===6)utilityPage=banner.parentElement;
      if(flowRoute==='nlu') {
        const body=unique(app,'#flowNLUEditorTabContent[role="main"]');
        const selected=body&&unique(body,'[role="tab"][aria-selected="true"][id^="flowNLU"]');
        const hooks={'intents':['flowNLUIntentsTabItem','intentsTabContent'],'flow-attachments':['flowNLUFlowAttachmentsTabItem','flowAttachmentsTabContent'],'lexicon-attachments':['flowNLULexiconAttachmentsTabItem','lexiconAttachmentsTabContent'],'slots-filler':['flowNLUSlotFillersTabItem','slotFillersTabContent']};
        // An opened intent (nlu/intent/<id>) stays under the Intents tab.
        const hook=hooks[/\/nlu\/intent\/[^/]+\/?$/.test(loc.pathname)?'intents':loc.pathname.split('/').filter(Boolean).at(-1)];
        if(hook&&selected?.id===hook[0]&&unique(body,'#'+hook[1]))utilityPage=body;
      }
      if(flowRoute==='settings') {
        const body=unique(app,'#flowSettingsTabContent[role="main"]');
        const hook=loc.pathname.endsWith('/configuration')?'flowSettingsConfigurationTabContent':loc.pathname.endsWith('/default-context')?'flowSettingsDefaultContextTabContent':null;
        if(hook&&body&&unique(body,'#'+hook))utilityPage=body;
      }
      if(enabled(family)&&utilityPage) {
        boundaries.push([utilityPage,family]);plan(utilityPage,'data-cg-owner',family);
        if(!surface(utilityPage,'canvas',[...LIGHT,TRANSPARENT]))rejected.add(family);
        workspaceComponents(utilityPage);autocomplete(utilityPage);
        // NLU intent list rows: the opened intent keeps a faint grey selected fill, a hovered row a fainter one.
        if(flowRoute==='nlu')all(utilityPage,'[data-test="IntentListItem"] a.MuiListItem-button[role="link"]').forEach(e=>{
          if(surface(e,'workspace-row',[TRANSPARENT,'rgba(0, 0, 0, 0.04)','rgba(0, 0, 0, 0.08)'])&&e.matches('.Mui-selected[aria-current="page"]'))slot(e,'workspace-selected');
        });
        // Opened intent: each example sentence is a Slate textbox in two boxes. The outer box is grey and the
        // textbox turns a darker grey while focused; sentences added since the last save carry a faint blue on all
        // three (stronger on hover). Any other fill refuses.
        if(flowRoute==='nlu')for(const box of all(utilityPage,'div[role="textbox"][contenteditable="true"][data-test^="IntentEditorExampleSentence"]')) {
          if(!/^IntentEditorExampleSentence\d+$/.test(box.getAttribute('data-test'))){rejected.add(family);continue;}
          const inner=box.parentElement,outer=inner?.parentElement,TINT=['rgba(144, 202, 249, 0.1)','rgba(144, 202, 249, 0.3)'];
          const bgs=[box,inner,outer].map(e=>e?paintValue(e,'backgroundColor'):null);
          const FOCUS=[TRANSPARENT,'rgb(236, 236, 237)',...TINT];
          if(!FOCUS.includes(bgs[0])||!FOCUS.includes(bgs[1])||!['rgb(245, 245, 246)',...TINT].includes(bgs[2])){rejected.add(family);continue;}
          surface(outer,TINT.includes(bgs[2])?'c26-badge':'c26-field',['rgb(245, 245, 246)',...TINT]);
          surface(inner,'c26-clear',FOCUS);surface(box,'c26-clear',FOCUS);
          all(box,'span[data-slate-string],span[data-slate-zero-width]').forEach(e=>{if(paintValue(e,'color')==='rgb(17, 24, 39)')plan(e,'data-cg-text','text');});
        }
        if(flowRoute==='nlu')all(utilityPage,'[data-test^="IntentEditorExampleSentenceWrapper"] .sr-only').forEach(e=>{if(paintValue(e,'color')==='rgb(17, 24, 39)')plan(e,'data-cg-text','text');});
        // The Default Reply Reset button is a shadcn outline button, disabled (half opacity) until the reply changes.
        if(flowRoute==='nlu')Array.from(utilityPage.querySelectorAll('button[data-test="IntentEditorDefaultReplyResetButton"]:disabled')).filter(b=>!b.closest(PROTECTED)).forEach(b=>{if(!b.childElementCount&&paintValue(b,'color')==='rgb(11, 35, 61)'&&!b.style.getPropertyPriority('color'))plan(b,'data-cg-text','text');});
        // Add Slot stays disabled until text is selected; its grey glyph is mapped to muted ink.
        if(flowRoute==='nlu')Array.from(utilityPage.querySelectorAll('[data-test^="IntentEditorExampleSentenceWrapper"] button.MuiIconButton-root.Mui-disabled[aria-label="Add Slot"]:disabled')).filter(b=>!b.closest(PROTECTED)).forEach(b=>{
          if(paintValue(b,'color')==='rgba(0, 0, 0, 0.26)'){plan(b,'data-cg-text','muted');Array.from(b.querySelectorAll('svg')).forEach(s=>plan(s,'data-cg-text','muted'));}
        });
        if(resource==='extensions') {
          // Data-handling notice: a bordered white box with an icon, a sentence and a "Show More" link-button.
          const notice=unique(utilityPage,'div:has(> div > svg.MuiSvgIcon-root + div > p.MuiTypography-root + button.MuiButton-text)');
          if(notice&&paintValue(notice,'borderTopColor')==='rgb(94, 169, 253)') {
            if(!surface(notice,'panel'))rejected.add(family);
            all(notice,'p.MuiTypography-root').forEach(e=>{if(e.closest('button')){if(paintValue(e,'color')==='rgb(94, 169, 253)')plan(e,'data-cg-text','accent');}else text(e);});
            all(notice,':scope > div > svg.MuiSvgIcon-root').forEach(e=>text(e,'icon'));
          }
        }
        if(scenarioCreate&&utilityPage===scenarioCreate) {
          sliders(scenarioForm,['maxTurns']);
          all(scenarioForm,'textarea#field-persona[placeholder],textarea#field-mission[placeholder]').forEach(e=>{
            if(paintValue(e,'opacity','::placeholder')==='0.42')slot(e,'placeholder');
          });
          const help=unique(scenarioForm,'div:has(> h6.MuiTypography-root) > div:has(> svg.MuiSvgIcon-root:only-child)');
          if(help&&paintValue(help,'backgroundColor')==='rgb(255, 255, 255)'&&paintValue(help,'color')==='rgb(48, 48, 48)') {
            surface(help,'panel');plan(help,'data-cg-text','secondary');
            all(help,'svg.MuiSvgIcon-root').forEach(e=>{if(paintValue(e,'color')==='rgb(48, 48, 48)')plan(e,'data-cg-text','secondary');});
          }
          for(let box=scenarioForm.parentElement;box&&box!==scenarioCreate;box=box.parentElement)
            if(LIGHT.includes(paintValue(box,'backgroundColor')))surface(box,'panel');
          all(scenarioCreate,'.MuiCard-root[role="button"]').forEach(card=>{
            surface(card,'panel');
            all(card,'div:has(> img:only-child)').forEach(mat=>{if(paintValue(mat,'backgroundColor')==='rgb(227, 233, 248)')slot(mat,'workspace-selected');});
          });
          all(scenarioCreate,'button:not(.MuiButtonBase-root):not(:disabled)').forEach(button=>{
            surface(button,'secondary-button',[TRANSPARENT,...LIGHT,'rgb(227, 233, 248)','rgba(11, 54, 148, 0.04)']);
            if(paintValue(button,'color')==='rgb(6, 28, 76)')plan(button,'data-cg-text','accent');else text(button);all(button,'span:not(:has(*)),svg').forEach(e=>text(e));
          });
          all(scenarioCreate,'p.MuiTypography-root').forEach(e=>{if(['rgb(48, 48, 48)','rgb(104, 104, 104)'].includes(paintValue(e,'color')))plan(e,'data-cg-text','secondary');});
        }
        if(agentWizardMain&&utilityPage===agentWizardMain.parentElement) {
          all(banner,':scope > div').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'shell');});
          const picker=banner.querySelector('[data-test-id="AgentBadgeDropdownButton"]');
          if(picker&&surface(picker.parentElement,'panel')){text(picker.parentElement);all(picker,'.MuiSvgIcon-root').forEach(e=>text(e,'icon'));}
          all(agentWizardMain,':scope > div,:scope > div > div').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'panel');});
          sliders(agentWizardMain,['speakingStyle.completeness','speakingStyle.formality']);
          for(const e of agentWizardMain.querySelectorAll('label.MuiFormLabel-root.Mui-disabled > span#label > p.MuiTypography-root:not(:has(*))'))if(!e.closest(PROTECTED)&&paintValue(e,'color')==='rgba(0, 0, 0, 0.38)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          for(const e of agentWizardMain.querySelectorAll('.MuiStepLabel-root.Mui-disabled .MuiStepLabel-label'))if(paintValue(e,'color')==='rgba(0, 0, 0, 0.54)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          all(agentWizardMain,'p.MuiTypography-root > i:not(:has(*))').forEach(e=>{if(paintValue(e,'color')==='rgb(104, 104, 104)')plan(e,'data-cg-text','secondary');});
          all(agentWizardMain,'p.MuiTypography-root > div,p.MuiTypography-root > div *').forEach(e=>{if(paintValue(e,'color')==='rgb(244, 67, 54)')plan(e,'data-cg-text','error');});
          // Job tiles keep their image icons on the native pale mat.
          all(agentWizardMain,'ul > li').forEach(e=>{if(getComputedStyle(e).borderTopStyle==='solid'&&paintValue(e,'borderTopColor')==='rgb(227, 233, 248)')slot(e,'knowledge-border');});
          all(agentWizardMain,'li div:has(> img:only-child)').forEach(e=>{if(paintValue(e,'backgroundColor')==='rgb(245, 246, 253)')slot(e,'native-media-mat');});
          all(agentWizardMain,'button:not(.MuiButtonBase-root)').forEach(e=>{
            if(LINK.includes(paintValue(e,'backgroundColor'))&&paintValue(e,'color')==='rgb(255, 255, 255)'&&getComputedStyle(e).backgroundImage==='none'){slot(e,'primary');plan(e,'data-cg-text','on-button');}
          });
        }
        if(newGoal&&utilityPage===goalPage) {
          // The legacy Goal editor has no main/form identity. Its named header,
          // three native sections, paired fields and footer define this owner.
          const dialog=unique(doc,'.MuiDialog-paper[role="dialog"]:has(> form[action="#"])');
          if(dialog&&['field-name','field-description','field-completionStep','field-metrics.currency','field-metrics.revenue','field-metrics.duration.value','field-metrics.duration.unit'].every(id=>unique(dialog,'[id="'+id+'"]'))&&
            unique(dialog,'input#field-completionStep[type="checkbox"]')&&unique(dialog,'.MuiDialogActions-root[role="group"] > button[type="button"]')&&unique(dialog,'.MuiDialogActions-root[role="group"] > button[type="submit"]')) {
            boundaries.push([dialog,family]);plan(dialog.closest('.MuiDialog-root'),'data-cg-owner',family);
            if(!surface(dialog,'overlay'))rejected.add(family);
            workspaceComponents(dialog);autocomplete(dialog);
            all(dialog,'.MuiDialogActions-root[role="group"] > button[type="button"]').forEach(button=>{
              if(!button.childElementCount&&[...LINK,'rgb(6, 28, 76)'].includes(paintValue(button,'color'))&&surface(button,'secondary-button',[...LIGHT,TRANSPARENT,'rgb(227, 233, 248)','rgba(11, 54, 148, 0.04)']))plan(button,'data-cg-text','accent');
            });
          }
          all(banner,':scope > div, h1#genericHeaderId > span').forEach(e=>{
            if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'shell');
          });
          all(goalBody,':scope > div:has(> span), :scope > div > span').forEach(e=>{
            text(e);if(paintValue(e,'color')==='rgb(104, 104, 104)')plan(e,'data-cg-text','secondary');
          });
          all(goalBody,':scope > .MuiDialogContent-root > button').forEach(e=>{
            if(surface(e,'primary',LINK))all(e,'.MuiSvgIcon-root').forEach(icon=>plan(icon,'data-cg-text','on-button'));
          });
        }
        if(knowledgeWizard) {
          const card=unique(utilityPage,':scope > div > div > div:has(> p.MuiTypography-root)');
          if(card&&surface(card,'panel')&&paintValue(card,'boxShadow')==='rgba(0, 0, 0, 0.1) 0px 2px 20px 0px')slot(card,'dashboard-shadow');
          // Provider artwork stays native; only its surrounding UI is coloured.
          all(utilityPage,'.MuiTypography-root').forEach(e=>{if(paintValue(e,'color')==='rgb(58, 57, 74)')plan(e,'data-cg-text','secondary');});
          for(const e of utilityPage.querySelectorAll('.MuiStepLabel-root.Mui-disabled .MuiStepLabel-label'))if(paintValue(e,'color')==='rgba(0, 0, 0, 0.54)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          if(card)all(card,':scope > p > div > div > div,.MuiIconButton-label > div:has([id$="-itemName"])').forEach(e=>{
            const border=paintValue(e,'borderTopColor');
            if(getComputedStyle(e).borderTopWidth==='1px'&&getComputedStyle(e).borderTopStyle==='solid'&&['rgb(236, 236, 237)','rgb(11, 54, 148)'].includes(border))slot(e,border==='rgb(11, 54, 148)'?'knowledge-selected-border':'knowledge-border');
          });
          all(utilityPage,'span:has(> img:only-child)').forEach(e=>{if(e.childElementCount===1&&paintValue(e,'backgroundColor')===TRANSPARENT)slot(e,'native-media-mat');});
        }
        if(flowRoute==='settings') {
          // Flow configuration owns this sticky action bar and its disabled
          // legacy select. Keep disabled semantics and native geometry intact.
          const config=unique(utilityPage,'#flowSettingsConfigurationTabContent > form > [data-test="FlowConfigForm"]');
          if(config) {
            const footer=unique(config,':scope > div > div:has(> hr.MuiDivider-root):has(> div > button[type="submit"].MuiButton-root)');
            if(footer&&footer.children.length===2&&getComputedStyle(footer).position==='sticky')surface(footer,'panel');
            const select=unique(config,'#field-field-agentYesNoLogic.MuiSelect-root.Mui-disabled[role="button"][aria-disabled="true"]');
            const native=select&&unique(select.parentElement,':scope > input#field-agentYesNoLogic.MuiSelect-nativeInput[aria-hidden="true"][tabindex="-1"]');
            const neutral=[...TEXT,...SECONDARY,'rgba(0, 0, 0, 0.38)','rgba(0, 0, 0, 0.26)'];
            if(native&&select.parentElement.matches('.MuiInputBase-root.Mui-disabled')&&!select.closest(PROTECTED)&&paintValue(select,'backgroundColor')==='rgb(245, 245, 246)'&&getComputedStyle(select).backgroundImage==='none'&&!select.style.getPropertyPriority('background-color')&&neutral.includes(paintValue(select,'color'))&&!select.style.getPropertyPriority('color')) {
              plan(select,'data-cg-slot','workspace-disabled-field');plan(select,'data-cg-text','secondary');
              const label=unique(config,'label#labelFor-field-agentYesNoLogic.Mui-disabled');
              const ink=[...select.parentElement.querySelectorAll('.MuiSelect-icon.Mui-disabled'),...(label?[label,...label.querySelectorAll(':scope > span')]:[])];
              for(const e of ink)if(neutral.includes(paintValue(e,'color'))&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
            }
          }
          // Unified flow settings: a sticky white action bar (Cancel / Save changes, both disabled until an edit) closes
          // each form, and a disabled tab trigger (Locale Settings) keeps half-alpha dark ink.
          for(const bar of all(utilityPage,'[data-scope="c26-foundation"] form div:has(button[data-slot="button"])')) {
            const buttons=bar.querySelectorAll('button');
            if(getComputedStyle(bar).position!=='sticky'||buttons.length!==2||[...buttons].some(b=>!b.matches('[data-slot="button"]')))continue;
            if(!surface(bar,'panel')){rejected.add(family);continue;}
            for(const b of buttons)if(b.disabled&&b.matches('[data-variant="outline"]')&&paintValue(b,'backgroundColor')===TRANSPARENT&&!b.closest(PROTECTED)) {
              for(const e of [b,...b.querySelectorAll('*')])if(e.tagName.toLowerCase()==='svg'||Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length)){if([...TEXT,...SECONDARY].includes(paintValue(e,'color')))plan(e,'data-cg-text','text');else rejected.add(family);}
            }
          }
          for(const tab of utilityPage.querySelectorAll('[role="tablist"][data-slot="tabs-list"] > button[role="tab"][data-slot="tabs-trigger"]:disabled'))
            if(!tab.closest(PROTECTED)&&paintValue(tab,'color')==='rgba(11, 35, 61, 0.5)'&&!tab.childElementCount)plan(tab,'data-cg-text','muted');
          for(const tab of utilityPage.querySelectorAll('a.MuiTab-root.Mui-disabled[role="tab"][aria-disabled="true"]')) {
            if(!tab.closest(PROTECTED)&&TEXT.includes(paintValue(tab,'color'))&&!tab.style.getPropertyPriority('color'))plan(tab,'data-cg-text','muted');
          }
        }
        if(utilityPage.matches('[data-test="SimulationEditorHeader"]')) {
          for(const button of utilityPage.querySelectorAll('[data-test="AgentSimulationsHeader"] button[data-test="manage-llm-settings-button"].MuiButton-outlinedPrimary.Mui-disabled:disabled')) {
            const label=unique(button,':scope > span.MuiButton-label:not(:has(*))');
            if(label&&!button.closest(PROTECTED)&&paintValue(button,'backgroundColor')==='rgb(255, 255, 255)'&&
              paintValue(button,'color')==='rgba(0, 0, 0, 0.26)'&&paintValue(label,'color')==='rgba(0, 0, 0, 0.26)'&&
              paintValue(button,'borderTopColor')==='rgba(0, 0, 0, 0.12)'&&!button.style.getPropertyPriority('background-color')) {
              plan(button,'data-cg-slot','disabled-action');plan(label,'data-cg-slot','disabled-action-label');
            }
          }
          const emptyState=unique(utilityPage,'#mainContent > div > div:has(> img):has(button[data-test="simulatorCreateButton"])');
          if(emptyState)all(emptyState,'h1.MuiTypography-root,p.MuiTypography-root').forEach(e=>{
            if(e.matches('h1')&&paintValue(e,'color')==='rgb(42, 85, 179)')plan(e,'data-cg-text','accent');
            if(e.matches('p')&&paintValue(e,'color')==='rgb(48, 48, 48)')plan(e,'data-cg-text','secondary');
          });
          all(utilityPage,'svg[role="img"] text').forEach(e=>{if(TEXT.includes(paintValue(e,'fill'))&&!e.style.getPropertyPriority('fill'))slot(e,'dashboard-tick');});
          all(utilityPage,'.MuiSelect-select > span').forEach(e=>text(e));
          all(utilityPage,'.MuiListItemText-primary > figure').forEach(e=>{
            if(paintValue(e,'backgroundColor')==='rgb(213, 242, 223)'&&paintValue(e,'color')==='rgb(13, 128, 70)') {slot(e,'native-semantic-surface');plan(e,'data-cg-text','native-success');}
          });
        }
        all(utilityPage,':scope > div,[role="banner"],[role="banner"] > div,#mainContent,#mainContent > div,#mainContent > div > div,#collapsibleHeaderContent,[role="tabpanel"],[role="tabpanel"] > div').forEach(e=>{
          if([...LIGHT,'rgb(245, 245, 246)'].includes(paintValue(e,'backgroundColor')))surface(e,e.matches('[role="banner"],[role="banner"] > div')?'shell':'canvas',[...LIGHT,'rgb(245, 245, 246)']);
        });
        all(utilityPage,'div:has(> [data-test-id="AgentBadgeDropdownButton"])').forEach(e=>{if(surface(e,'panel'))text(e);});
        all(utilityPage,'.MuiListSubheader-root,.MuiFormHelperText-root,.MuiTypography-root,.MuiTypography-root > strong,[role="columnheader"],span[id^="intentNameTooltipContent-"],#dropPackageForImportLabel,[data-test="IntentTrainerHeader"] div:has(> .MuiSvgIcon-root) > span').forEach(e=>{
          text(e);
          if(['rgba(0, 0, 0, 0.6)','rgba(37, 37, 37, 0.6)','rgb(58, 57, 74)'].includes(paintValue(e,'color')))plan(e,'data-cg-text','secondary');
        });
        // Packaging's "not included in packages" notice is a leaf div two levels below the banner.
        if(resource==='packaging')all(utilityPage,'[data-test="AgentPackagesHeader"] > div > div:not(:has(*))').forEach(e=>{
          if(paintValue(e,'color')==='rgb(58, 57, 74)'&&surface(e,'panel',['rgb(227, 233, 248)']))plan(e,'data-cg-text','secondary');
        });
        if(knowledgeDetail||endpointDetail) {
          if(knowledgeDetail)all(utilityPage,'main#mainContent a.MuiListItem-root > div > span').forEach(e=>text(e));
          if(endpointDetail)all(utilityPage,'form[aria-labelledby="endpointEditorHeader"] > div').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'panel');});
          if(endpointDetail)all(utilityPage,'form[aria-labelledby="endpointEditorHeader"] div:not(:has(*))').forEach(e=>text(e));
          if(endpointDetail)all(utilityPage,'form[aria-labelledby="endpointEditorHeader"] [id$="FormSection"],form[aria-labelledby="endpointEditorHeader"] .MuiAccordionDetails-root div:not(:has(*)),form[aria-labelledby="endpointEditorHeader"] .MuiFormLabel-root span').forEach(e=>{text(e);if(paintValue(e,'color')==='rgb(58, 57, 74)')plan(e,'data-cg-text','secondary');});
          const compact=unique(app,'aside[aria-labelledby="compactListHeader"]');
          if(compact&&unique(compact,'#compactListHeader')) {
            boundaries.push([compact,family]);plan(compact,'data-cg-owner',family);workspaceComponents(compact);
            all(compact,'.MuiListItemText-primary div:not(:has(*))').forEach(e=>text(e));
            for(const e of [compact,...all(compact,':scope > div,:scope > div > div')])if([...LIGHT,TRANSPARENT].includes(paintValue(e,'backgroundColor')))surface(e,'shell',[...LIGHT,TRANSPARENT]);
          }
          const drawer=unique(app,'#editSidebarWrapper[role="region"][aria-labelledby="editSidebarTitle"][data-test="EditSidebar"]');
          if(knowledgeDetail&&drawer&&unique(drawer,'#editSidebarTitle')&&unique(drawer,'#field-field-type[aria-haspopup="listbox"]')) {
            boundaries.push([drawer,family]);plan(drawer,'data-cg-owner',family);
            if(!surface(drawer,'overlay'))rejected.add(family);else workspaceComponents(drawer);
            const menu=unique(doc,'#menuFor-field-type.MuiPopover-root [role="listbox"][aria-labelledby="labelFor-field-type"]');
            const paper=menu?.closest('.MuiPopover-paper');
            if(paper&&unique(drawer,'#labelFor-field-type')) {
              boundaries.push([paper,family]);plan(paper.closest('.MuiPopover-root'),'data-cg-owner',family);
              if(!surface(paper,'overlay'))rejected.add(family);else {
                workspaceComponents(paper);all(paper,'[role="option"]').forEach(e=>{text(e);slot(e,'menu-item');});
                all(paper,'[role="option"] > div').forEach(e=>{if(paintValue(e,'backgroundColor')==='rgb(152, 71, 175)'&&paintValue(e,'color')==='rgb(255, 255, 255)')slot(e,'native-semantic-surface');});
              }
            }
          }
        }
        if(['logs','trainer'].includes(resource)) {
          const toggle=unique(utilityPage,'button.MuiIconButton-root[aria-controls="collapsibleHeaderContent"][aria-expanded]');
          if(toggle&&unique(utilityPage,'#collapsibleHeaderContent')&&unique(toggle,'svg[viewBox="0 0 50 50"]'))
            surface(toggle,'secondary-button',['rgb(245, 245, 246)']);
        }
        if(resource==='trainer') {
          all(utilityPage,'[role="gridcell"],[role="gridcell"] > span,#mainContent > div > div:not(:has(*))').forEach(e=>text(e));
          for(const button of utilityPage.querySelectorAll('#mainContent [role="columnheader"] > button.MuiButton-textPrimary.Mui-disabled:disabled')) {
            const label=unique(button,':scope > .MuiButton-label:not(:has(*))');
            if(label&&paintValue(button,'backgroundColor')===TRANSPARENT&&[button,label].every(e=>paintValue(e,'color')==='rgba(0, 0, 0, 0.26)')) {
              plan(button,'data-cg-text','muted');plan(label,'data-cg-text','muted');
            }
          }
          const footer=unique(utilityPage,'#mainContent > div:last-child > [role="group"]:has(> button[type="button"]:disabled):has(> button:not([type]):disabled)');
          const dismiss=footer&&footer.children.length===2&&unique(footer,':scope > button[type="button"]:disabled:not(:has(*))');
          if(dismiss&&paintValue(dismiss,'backgroundColor')==='rgb(255, 255, 255)'&&paintValue(dismiss,'color')==='rgb(11, 54, 148)'&&paintValue(dismiss,'opacity')==='0.5') {
            plan(dismiss,'data-cg-slot','secondary-button');plan(dismiss,'data-cg-text','accent');
          }
          // This avatar-shaped counter contains text only, never an agent image.
          for(const counter of utilityPage.querySelectorAll('#mainContent [role="gridcell"] > .MuiAvatar-root.MuiAvatar-colorDefault[aria-hidden="true"]:not(:has(*))')) {
            if(counter.previousElementSibling?.matches('span.sr-only')&&paintValue(counter,'backgroundColor')==='rgb(230, 234, 244)'&&paintValue(counter,'color')==='rgb(11, 54, 148)') {
              plan(counter,'data-cg-slot','workspace-selected');plan(counter,'data-cg-text','accent');
            }
          }
          const preset=unique(utilityPage,'[role="button"][aria-labelledby="filterPresetsId"][aria-haspopup="listbox"][aria-expanded="true"]');
          const presetList=preset&&unique(doc,'.MuiPopover-paper > [role="listbox"][aria-labelledby="filterPresetsId"]');
          const menuButton=unique(utilityPage,'button#intentTrainerHeaderSecBtn[aria-haspopup="true"]');
          const headerMenu=menuButton&&unique(doc,'.MuiPopover-paper > #menuForButton-intentTrainerHeaderSecBtn[role="menu"][aria-labelledby="intentTrainerHeaderSecBtn"]');
          for(const menu of [presetList,headerMenu].filter(Boolean)) {
            const paper=menu.parentElement;
            boundaries.push([paper,family]);plan(paper.closest('.MuiPopover-root'),'data-cg-owner',family);
            if(!surface(paper,'overlay'))rejected.add(family);
            workspaceComponents(paper);
            all(menu,':scope > .MuiMenuItem-root').forEach(option=>{
              if(!surface(option,'overlay',[...LIGHT,TRANSPARENT,'rgba(0, 0, 0, 0.04)','rgba(0, 0, 0, 0.08)','rgba(61, 159, 255, 0.05)',...(menu===presetList?['rgb(227, 233, 248)']:[])]))rejected.add(family);
              slot(option,'menu-item');text(option);
            });
          }
        }
        if(resource==='packaging')all(utilityPage,'#mainContent .MuiList-root,#mainContent .MuiList-root > li,#mainContent .MuiList-root > li > div,#mainContent .MuiListSubheader-root').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'panel');});
        if(resource==='packaging')all(utilityPage,'div:has(> #dropPackageForImportLabel),div:has(> #dropPackageForImportLabel) > button').forEach(e=>surface(e,'panel',['rgba(236, 236, 237, 0.7)']));
        if(resource==='extensions')all(utilityPage,'a[id^="installedExtensionCard-"],a[id^="marketPlaceExtensionCard-"]').forEach(card=>{
          surface(card.parentElement,'panel');
          all(card,'div:has(> p.MuiTypography-root)').forEach(e=>{
            // Version badge: Cognigy navy tint, or the unified layout's blue tint.
            const bg=paintValue(e,'backgroundColor');if(['rgba(11, 54, 148, 0.1)','rgba(18, 107, 206, 0.1)'].includes(bg))surface(e,'panel',[bg]);
          });
          all(card,'.MuiTypography-root').forEach(e=>{
            const c=paintValue(e,'color');
            if(['rgba(11, 54, 148, 0.8)','rgba(18, 107, 206, 0.8)'].includes(c))plan(e,'data-cg-text','accent');
            else if(c==='rgb(58, 57, 74)'&&!e.childElementCount&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          });
          if(!surface(card,'panel',[...LIGHT,TRANSPARENT]))rejected.add(family);
          all(card,'span[id^="installedExtensionCardVersionNumberId-"],span[id^="marketPlaceExtensionCardVersionNumberId-"]').forEach(e=>{text(e);if(paintValue(e,'color')==='rgb(0, 0, 238)')plan(e,'data-cg-text','accent');});
        });
        if(resource==='extensions') {
          // Data-sharing notice: icon, helper paragraph and a "Show more" text button.
          all(utilityPage,':scope > div:has(> div > svg.MuiSvgIcon-root):has(p.MuiTypography-root)').forEach(notice=>{
            if(!surface(notice,'panel',[...LIGHT,TRANSPARENT]))rejected.add(family);
            all(notice,'p.MuiTypography-root').forEach(e=>{
              if(!e.closest('button')&&!e.childElementCount&&paintValue(e,'color')==='rgb(58, 57, 74)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
            });
          });
          // Plain divs with their own text: the project name in the header strip and empty-section messages.
          all(utilityPage,'[role="banner"] div,.MuiCollapse-wrapperInner div').forEach(e=>{
            if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))text(e);
          });
        }
      }
      // The project dashboard owns its four cards, chart and period portal as
      // one atomic family. No generated class names, labels or chart values.
      family='dashboard';
      const dashboard=unique(app,'div#mainContent[role="main"]');
      const dashboardPage=dashboard?.parentElement;
      const dashboardBanner=dashboardPage&&unique(dashboardPage,':scope > [role="banner"][data-test="AgentDashboardHeader"]');
      // Widgets settle independently. A protected or unrelated spinner must not
      // suppress qualification of an already populated card.
      const cardLoading=card=>!!card?.children[1]&&all(card.children[1],'.MuiCircularProgress-root[role="progressbar"]').length>0;
      if(enabled(family)&&/^\/project\/[^/]+\/[^/]+\/?$/.test(loc.pathname)&&dashboardBanner&&dashboardPage.childElementCount===2) {
        boundaries.push([dashboardPage,family]);
        if(!surface(dashboardPage,'canvas',['rgb(249, 249, 254)'])||!surface(dashboard,'canvas',['rgb(249, 249, 254)']))rejected.add(family);
        if(!surface(dashboardBanner,'canvas',[TRANSPARENT]))rejected.add(family);
        controls(dashboardPage);
        // The native project picker mounts after this exact empty header strip.
        const pendingStrip=dashboardBanner.childElementCount===3&&unique(dashboardBanner,':scope > div:nth-child(2) > a[href$="#complementaryApplicationMenu"]')&&unique(dashboardBanner,':scope > div:nth-child(3) > div > h1#genericHeaderId')?unique(dashboardBanner,':scope > div:first-child:empty'):null;
        const strip=unique(dashboardBanner,':scope > div:has([data-test-id="AgentBadgeDropdownButton"])')||pendingStrip;
        if(!surface(strip,'shell'))rejected.add(family);
        const picker=strip?.querySelector('[data-test-id="AgentBadgeDropdownButton"]');
        if(picker) {if(!surface(picker.parentElement,'panel'))rejected.add(family);else text(picker.parentElement);}
        else if(!pendingStrip)rejected.add(family);
        all(dashboardPage,'.MuiSvgIcon-root').forEach(e=>{text(e,'icon');monoPaths(e,[...TEXT,...SECONDARY,...LINK,'none']);});
        all(dashboardPage,'.sr-only').forEach(e=>text(e));
        const headings=['dashboardAnalyticsWidgetHeading','dashboardGetStartedWidgetHeading','dashboardMembersWidgetHeading','dashboardRecentWidgetHeading'];
        const cards=headings.map(id=>unique(dashboard,':scope > div:has(> h2 p#'+id+')'));
        const cardShadow='rgba(0, 0, 0, 0.1) 0px 2px 20px 0px';
        if(dashboard.childElementCount!==4||cards.some(e=>!e))rejected.add(family);
        for(const card of cards.filter(Boolean)) {
          if(card.childElementCount!==2||!card.children[0].matches('h2')||!card.children[1].matches('div')||
            paintValue(card,'boxShadow')!==cardShadow||!surface(card,'panel',['rgb(255, 255, 255)']))rejected.add(family);
          else slot(card,'dashboard-shadow');
        }
        for(const [index,id] of [[2,'dashboardMembersWidgetHeading'],[3,'dashboardRecentWidgetHeading']]) {
          const rows=unique(dashboard,'ul.MuiList-root[aria-labelledby="'+id+'"]');
          if(!rows&&!cardLoading(cards[index]))rejected.add(family);
          else if(rows)all(rows,':scope > li > a.MuiListItem-button[role="button"]').forEach(e=>{
            if(!surface(e,'settings-row',[TRANSPARENT,'rgba(0, 0, 0, 0.04)']))rejected.add(family);
          });
        }
        all(dashboard,'ul[aria-labelledby="dashboardRecentWidgetHeading"] .MuiListItemText-primary > div > div:not(:has(*))').forEach(e=>text(e));
        // Original Explore background images and avatar subtrees are untouched.
        all(dashboard,'ul[aria-labelledby="dashboardGetStartedWidgetHeading"] > li > a.MuiLink-root > div > p.MuiTypography-root').forEach(e=>{
          if(paintValue(e,'color')==='rgb(116, 116, 129)')plan(e,'data-cg-text','secondary');
          else if(paintValue(e,'color')==='rgb(6, 28, 76)'&&e.closest('a.MuiLink-root:focus'))plan(e,'data-cg-text','accent');
        });
        // Analytics uses this text-only placeholder, without a spinner or period
        // control, while the other cards may already be loading or populated.
        const emptyAnalytics=cards[0]&&unique(cards[0],':scope > div > div:only-child > div:only-child > p.MuiTypography-root:only-child:not(:has(*))');
        const analyticsPending=!!emptyAnalytics&&safe(emptyAnalytics)&&paintValue(emptyAnalytics,'color')==='rgb(58, 57, 74)';
        if(analyticsPending)plan(emptyAnalytics,'data-cg-text','text');
        if(!analyticsPending&&(!cardLoading(cards[0])||cards[0]?.querySelector('.recharts-responsive-container'))) {
        const analytics=cards[0];
        const plot=analytics&&unique(analytics,'.recharts-responsive-container > .recharts-wrapper');
        const svg=plot&&unique(plot,':scope > svg.recharts-surface');
        const curve=svg&&unique(svg,'.recharts-line > path.recharts-line-curve');
        const dots=svg?all(svg,'.recharts-line-dots > circle.recharts-dot.recharts-line-dot'):[];
        const ticks=svg?all(svg,'text.recharts-text.recharts-cartesian-axis-tick-value'):[];
        const active=svg?all(svg,'.recharts-active-dot > circle.recharts-dot'):[];
        // Recharts draws the qualified curve and ticks before mounting its dots.
        if(!svg||!curve||svg.querySelectorAll('.recharts-line').length!==1||!ticks.length||active.length>1)rejected.add(family);
        else {
          const known=new Set([curve,...dots,...active,...ticks,...all(svg,'text.recharts-cartesian-axis-tick-value > tspan'),...all(svg,'defs > clipPath > rect')]);
          if(all(svg,'path,circle,line,polyline,polygon,rect,ellipse,text,tspan,image,use,foreignObject').some(e=>!known.has(e)))rejected.add(family);
          const svgPaint=(e,fill,stroke,value)=>{
            const g=getComputedStyle(e);
            if(g.fill!==fill||g.stroke!==stroke||g.opacity!=='1'||e.style.getPropertyPriority('fill')||e.style.getPropertyPriority('stroke'))rejected.add(family);
            else slot(e,value);
          };
          svgPaint(curve,'none','rgb(11, 54, 148)','dashboard-line');
          dots.forEach(e=>svgPaint(e,'rgb(255, 255, 255)','rgb(11, 54, 148)','dashboard-dot'));
          active.forEach(e=>svgPaint(e,'rgb(11, 54, 148)','rgb(255, 255, 255)','dashboard-active-dot'));
          for(const tick of ticks) {
            svgPaint(tick,'rgb(102, 102, 102)','none','dashboard-tick');
            all(tick,':scope > tspan').forEach(e=>svgPaint(e,'rgb(102, 102, 102)','none','dashboard-tick'));
          }
          const tooltip=unique(plot,':scope > .recharts-tooltip-wrapper');
          if(!tooltip||tooltip.childElementCount>1)rejected.add(family);
          if(tooltip?.childElementCount) {
            const paper=tooltip.firstElementChild;
            if(!paper.matches('div')||paper.childElementCount!==2||
              !Array.from(paper.children).every(e=>e.matches('p.MuiTypography-root'))||
              paintValue(paper,'boxShadow')!==cardShadow||!surface(paper,'overlay',['rgb(255, 255, 255)']))rejected.add(family);
            else {slot(paper,'dashboard-shadow');componentText(paper);}
          }
        }
        // This native select has no ARIA popup ID. Its exact, observed enum
        // structure plus a unique expanded trigger establishes bounded ownership.
        const selectors=analytics?all(analytics,'.MuiSelect-root[role="button"][aria-haspopup="listbox"]'):[];
        const trigger=selectors.length===1?selectors[0]:null;
        const periodInput=trigger&&unique(trigger.parentElement,':scope > input.MuiSelect-nativeInput[aria-labelledby="dashboardAnalyticsWidgetHeading"]');
        if(!trigger||!periodInput||!safe(trigger))rejected.add(family);
        const portal=unique(doc,'#menu-.MuiPopover-root[role="presentation"]');
        if(trigger?.getAttribute('aria-expanded')==='true'||portal) {
          const paper=portal&&unique(portal,':scope > .MuiPaper-root.MuiMenu-paper.MuiPopover-paper');
          const listbox=paper&&unique(paper,':scope > ul.MuiMenu-list[role="listbox"]');
          if(trigger?.getAttribute('aria-expanded')!=='true'||!paper||!listbox||paper.childElementCount!==1||listbox.childElementCount!==2||
            doc.querySelectorAll('.MuiPopover-root').length!==1||
            paintValue(paper,'boxShadow')!=='rgba(0, 0, 0, 0.1) 0px 2px 10px 0px'||!surface(paper,'overlay',['rgb(255, 255, 255)']))rejected.add(family);
          else {
            boundaries.push([paper,family]);slot(paper,'popover-shadow');plan(portal,'data-cg-owner','dashboard');
            let selected=0;
            for(const [i,option] of Array.from(listbox.children).entries()) {
              const label=option.firstElementChild,isSelected=option.getAttribute('aria-selected')==='true',hover=option.matches(':hover');
              if(isSelected)selected++;
              if(!option.matches('li.MuiMenuItem-root[role="option"][aria-disabled="false"]')||option.getAttribute('data-value')!==String(i)||
                ![null,'false','true'].includes(option.getAttribute('aria-selected'))||option.classList.contains('Mui-selected')!==isSelected||
                option.childElementCount!==2||!label?.matches('p.MuiTypography-root')||label.childElementCount||
                !option.lastElementChild.matches('span.MuiTouchRipple-root')||
                !(isSelected||hover?LINK:TEXT).includes(paintValue(option,'color'))||paintValue(label,'color')!==paintValue(option,'color')||
                paintValue(label,'backgroundColor')!==TRANSPARENT||getComputedStyle(label).backgroundImage!=='none'||getComputedStyle(label).opacity!=='1'||
                !surface(option,'dashboard-option',isSelected?['rgba(61, 159, 255, 0.2)']:hover?['rgba(61, 159, 255, 0.11)']:[TRANSPARENT,'rgba(0, 0, 0, 0.08)'])) {rejected.add(family);continue;}
              text(option);slot(label,'dashboard-option-label');
            }
            if(selected!==1)rejected.add(family);
          }
        }
        }
      }
      family='list';
      if(enabled(family)&&listPage&&surface(list,'panel')) {
        boundaries.push([list,family]);controls(list);workspaceText(list);
        if(resource==='locales')for(const chip of all(list,'.MuiChip-root.MuiChip-colorPrimary.MuiChip-sizeSmall')) {
          const label=unique(chip,':scope > .MuiChip-label.MuiChip-labelSmall');
          if(label&&!label.childElementCount&&chip.childElementCount===1&&paintValue(chip,'backgroundColor')==='rgb(144, 202, 249)'&&paintValue(label,'color')==='rgb(58, 57, 74)') {
            slot(chip,'native-semantic-surface');plan(label,'data-cg-text','native-dark');
          }
        }
        all(table,'.MuiPaper-root').forEach(e=>{if(!surface(e,'panel'))rejected.add(family);});
        all(table,'[role="row"] .MuiListItem-button').forEach(e=>{
          if(surface(e,'list-row',[TRANSPARENT,...LIGHT,'rgba(61, 159, 255, 0.05)']))componentText(e);else rejected.add(family);
          // Native Endpoint virtual rows overlap their preceding 1px divider.
          // Preserve transparency so recolouring never hides that existing line.
          if(resource==='endpoints')slot(e,'resource-row');
        });
        if(resource==='snapshots') {
          const body=table.querySelectorAll('[role="rowgroup"]')[1];
          for(const row of all(body,'[role="row"]')) {
            const cell=unique(row,'.MuiListItemText-root[role="cell"][aria-describedby]');
            const id=cell?.getAttribute('aria-describedby');
            const description=id&&!/\s/.test(id)?unique(doc,'#'+CSS.escape(id)):null;
            const shadow=paintValue(row,'boxShadow');
            if(!row.querySelector(':scope > .MuiAvatar-root[aria-hidden="true"]')||!description?.matches('span.sr-only')||!row.contains(description)||
              !['none','rgba(0, 0, 0, 0.1) 0px 2px 10px 0px'].includes(shadow)||
              !surface(row,'snapshot-row',[TRANSPARENT,'rgb(255, 255, 255)'])) {rejected.add(family);continue;}
            text(description);
            if(shadow!=='none')slot(row,'popover-shadow');
          }
        }
        all(table,'[data-test="llmListItem"] .MuiListItem-root:not(.MuiListItem-button)').forEach(e=>{
          if(!surface(e,'panel',[TRANSPARENT,...LIGHT]))rejected.add(family);
        });
        all(table,'[data-test="llmListItem"] .MuiListItemText-primary > span').forEach(e=>text(e));
        // Provider artwork remains byte-for-byte native, including black logos.
        // Retain its original white backing within the existing image box.
        all(table,'[data-test="llmListItem"] .MuiListItem-root > img').forEach(e=>{
          if(getComputedStyle(e).backgroundColor===TRANSPARENT)slot(e,'native-media-mat');
        });
        all(table,'.MuiDivider-root').forEach(e=>{
          if(['rgba(0, 0, 0, 0.08)','rgba(0, 0, 0, 0.12)'].includes(getComputedStyle(e).backgroundColor))slot(e,'divider');
        });
      }
      family='agents';
      if(enabled(family)&&gallery&&surface(gallery,'canvas')) {
        boundaries.push([gallery,family]);
        if(!surface(gallery.parentElement,'canvas',[TRANSPARENT]))rejected.add(family);
        const grid=unique(gallery,'[data-pa-id="agents-grid"].MuiPaper-root');
        if(!surface(grid,'canvas'))rejected.add(family);
        if(grid)all(grid,'.MuiListItem-container > a.MuiListItem-button').forEach(e=>{if(!e.parentElement.parentElement.matches('[data-test="ai-agent-card"]'))rejected.add(family);});
        for(const card of all(gallery,'[data-test="ai-agent-card"]')) {
          if(!card.querySelector(':scope > .MuiListItem-container > a.MuiListItem-button')||
             !card.querySelector('[data-test="ai-agent-name"]')||
             !['rgb(227, 233, 248)','rgb(11, 54, 148)'].includes(paintValue(card,'borderTopColor'))||
             !surface(card,'gallery-card')) {rejected.add(family);continue;}
          controls(card);
          all(card,'[data-test="ai-agent-description"]').forEach(e=>{
            if(paintValue(e,'color')==='rgb(104, 104, 104)')plan(e,'data-cg-text','secondary');
          });
        }
      }
      // The editor wrapper owns its banner, canvas and form together. Qualification
      // is structural; neither agent names nor form contents are inspected.
      const agentMain=unique(app,'div#mainContent:has(#AIAgent-Tab-jobs):has(#AIAgent-Tab-persona)');
      const agentPage=agentMain?.parentElement;
      const agentView=/\/ai-agents\/edit\/[^/]+\/(jobs|persona)(?:\/[^/]+)?\/?$/.exec(loc.pathname)?.[1];
      const agentBanner=agentPage&&unique(agentPage,':scope > [role="banner"][data-test="AI-Agent-Edit"]');
      if(enabled(family)&&agentBanner&&surface(agentPage,'canvas',[TRANSPARENT])) {
        boundaries.push([agentPage,family]);controls(agentPage);
        const frame=unique(agentMain,':scope > div:has([role="tablist"])');
        const editorLoader=frame&&!frame.querySelector('form')&&frame.children.length===3&&
          frame.children[1].matches('div:empty')&&frame.lastElementChild.matches('div:has(> svg.MuiSvgIcon-root.loading:only-child > g.loading-ai-container)');
        if(!frame||(!frame.querySelector('form')&&!editorLoader)||!surface(frame,'panel'))rejected.add(family);
        if(frame) {
        all(agentBanner,':scope > div:has([data-test-id="AgentBadgeDropdownButton"])').forEach(e=>{if(!surface(e,'shell'))rejected.add(family);});
        const picker=agentBanner.querySelector('[data-test-id="AgentBadgeDropdownButton"]');
        // The named editor header mounts its empty picker strip first.
        const pendingPicker=unique(agentBanner,':scope > div:first-child:empty');
        if(!picker&&pendingPicker&&!surface(pendingPicker,'shell'))rejected.add(family);
        if(picker&&surface(picker.parentElement,'panel')) {text(picker.parentElement);all(picker,'.MuiSvgIcon-root').forEach(e=>text(e,'icon'));}
        all(frame,':scope > div:empty').forEach(e=>{
          if(getComputedStyle(e).backgroundColor==='rgb(227, 233, 248)')slot(e,'divider');
        });
        all(agentPage,'.sr-only').forEach(e=>text(e));
        all(agentPage,'.MuiTypography-root').forEach(e=>{if(paintValue(e,'color')==='rgb(104, 104, 104)')plan(e,'data-cg-text','secondary');});
        all(frame,'button:not(.MuiButtonBase-root):not(:has(img))').forEach(e=>{
          if(safe(e)&&LINK.includes(paintValue(e,'color'))&&surface(e,'secondary-button')) {slot(e,'button');text(e);all(e,':scope > span:not(:has(*))').forEach(label=>text(label));}
        });
        // Native tabs use .7 opacity and generated active classes. The observed
        // route plus the form's structural content identifies the selected tab.
        all(frame,'#AIAgent-Tab-jobs,#AIAgent-Tab-persona').forEach(e=>{
          if(getComputedStyle(e).opacity==='0.7') {slot(e,'agent-tab');if(agentView===e.id.slice('AIAgent-Tab-'.length))slot(e,'agent-tab-active');}else rejected.add(family);
        });
        const form=unique(frame,'form');
        if(form)all(form,':scope > div:last-child:has(> div > button[type="submit"])').forEach(e=>{if(!surface(e,'panel',[TRANSPARENT,...LIGHT]))rejected.add(family);});
        // A route commits before React replaces the outgoing form. Classify
        // the mounted form independently so that valid outgoing paint survives.
        const jobs=!!agentView&&form?.querySelector('[data-test="CognigyTextEditableField"]')&&!form.querySelector('#field-name');
        const persona=!!agentView&&form?.querySelector('#field-name')&&!form.querySelector('[data-test="CognigyTextEditableField"]');
        // Jobs mounts its profile/list and placeholder before the detail fields.
        const pendingBody=!jobs&&!persona&&form?.children.length===2?form.firstElementChild:null;
        const pendingMaster=pendingBody?.children[0],pendingDivider=pendingBody?.children[1];
        const pendingOuter=pendingBody?.children[2],pendingDetail=pendingOuter?.firstElementChild;
        const pendingProfile=pendingMaster&&unique(pendingMaster,':scope > div:first-child:has(> div > div > img:only-child):has(> div > div > p.MuiTypography-root)');
        const pendingList=pendingMaster?.children[1];
        const pendingMessage=pendingDetail?.firstElementChild;
        const pendingJobs=!!agentView&&pendingBody?.children.length===3&&pendingProfile&&pendingMaster.children.length===2&&
          pendingDivider?.matches('div:empty')&&pendingOuter?.matches('div')&&pendingOuter.children.length===1&&
          pendingDetail?.matches('div')&&pendingDetail.children.length===1&&
          (pendingList?.matches('ul.MuiList-root')||pendingList?.matches('div:has(> p.MuiTypography-body2.MuiTypography-colorTextSecondary:only-child)'))&&
          (pendingMessage?.matches('p.MuiTypography-body1:not(:has(*))')||pendingMessage?.matches('div:has(> svg):has(> h6.MuiTypography-root):has(> p.MuiTypography-body2)')&&pendingMessage.children.length===3)&&
          !pendingDetail.querySelector('input,textarea,button,[contenteditable],a');
        if(!jobs&&!persona&&!editorLoader&&!pendingJobs)rejected.add(family);
        if(pendingJobs) {
          if(!surface(pendingMaster,'panel')||!surface(pendingDetail,'panel')||
            !surface(pendingProfile,'agent-profile',[TRANSPARENT,'rgba(0, 0, 0, 0.04)']))rejected.add(family);
          if(paintValue(pendingDivider,'backgroundColor')==='rgba(0, 0, 0, 0.12)')slot(pendingDivider,'divider');else rejected.add(family);
          componentText(pendingMaster);componentText(pendingDetail);
          all(pendingMaster,':scope > div > div > div').forEach(e=>text(e));
          all(pendingMaster,'.MuiListItem-root').forEach(e=>{if(surface(e,'agent-job',[TRANSPARENT,'rgb(227, 233, 248)']))componentText(e);else rejected.add(family);});
          all(pendingMaster,'.MuiSvgIcon-root').forEach(e=>{text(e,'icon');mono(e);});
          all(pendingDetail,'svg').forEach(e=>{text(e,'icon');mono(e);});
        }
        if(jobs&&form) {
          // Monaco renders a plain loading leaf before its protected editor mounts.
          all(form,'.MuiAccordionDetails-root .MuiGrid-root.MuiGrid-container > div > section:first-child').forEach(section=>{
            const [loading,mount]=section.children;
            if(section.children.length===2&&loading.matches('div:not(:has(*))')&&mount.matches('div:empty')&&
              getComputedStyle(loading).display==='flex'&&getComputedStyle(mount).display==='none')text(loading);
          });
          switches(form);
          sliders(form,['config.knowledgeSearchTopK','config.maxTokens','config.temperature']);
          // Match only the two observed disabled Advanced slider labels.
          // Hidden inputs stay untouched; the disabled state and warning SVGs remain native.
          for(const name of ['config.maxTokens','config.temperature']) {
            const input=unique(form,`.MuiSlider-root.Mui-disabled > input[name="${name}"]`);
            const group=input?.closest('.MuiGrid-container.MuiGrid-direction-xs-column');
            const label=group&&unique(group,':scope > div > div > span > label.MuiFormLabel-root.Mui-disabled');
            if(label&&!label.closest(PROTECTED)&&paintValue(label,'color')==='rgba(0, 0, 0, 0.38)'&&
              !label.style.getPropertyPriority('color')) {
              for(const leaf of label.querySelectorAll(':scope > span:not(:has(*))'))
                if(paintValue(leaf,'color')==='rgba(0, 0, 0, 0.38)'&&!leaf.style.getPropertyPriority('color'))plan(leaf,'data-cg-text','secondary');
            }
          }
          // Preserve provider artwork; its existing wrapper supplies a light mat.
          all(form,'.MuiInputBase-root:has(> input[id="field-config.llmProviderReferenceId"]) > span:has(> img:only-child)').forEach(e=>{
            if(!surface(e,'native-media-mat',[TRANSPARENT]))rejected.add(family);
          });
          const toolsBox=unique(form,'div:has(> div > [role="button"][tabindex="0"]:not(.MuiButtonBase-root))');
          if(!toolsBox)rejected.add(family);
          if(toolsBox) {
            if(!surface(toolsBox,'panel'))rejected.add(family);
            all(toolsBox,':scope > div > [role="button"]').forEach(e=>{
              if(!['true','false'].includes(e.getAttribute('aria-pressed')))rejected.add(family);
              if(!surface(e,'agent-tool',[TRANSPARENT,'rgba(0, 0, 0, 0.04)']))rejected.add(family);
              all(e,'.MuiSvgIcon-root').forEach(svg=>text(svg,'icon'));
            });
            for(const portal of all(doc,'.MuiTooltip-popper[role="tooltip"]')) {
              const paper=unique(portal,':scope > .MuiTooltip-tooltip.MuiTooltip-tooltipArrow');
              const arrow=paper&&unique(paper,':scope > span.MuiTooltip-arrow');
              const triggers=[...toolsBox.querySelectorAll('[role="button"][tabindex="0"] > div > div > div[aria-describedby]')]
                .filter(e=>portal.id&&(e.getAttribute('aria-describedby')||'').split(/\s+/).includes(portal.id));
              const previous=agentTooltipLinks.get(portal);
              const exiting=triggers.length===0&&previous?.form===form&&previous.path===loc.pathname&&previous.paper===paper&&toolsBox.contains(previous.trigger);
              if((triggers.length!==1&&!exiting)||!paper||paper.children.length!==1||!arrow||arrow.children.length||
                paintValue(paper,'backgroundColor')!=='rgb(255, 255, 255)'||getComputedStyle(paper).backgroundImage!=='none'||
                paintValue(paper,'color')!=='rgb(58, 57, 74)'||paper.style.getPropertyPriority('color')||
                paintValue(arrow,'color')!=='rgb(255, 255, 255)'||paintValue(arrow,'backgroundColor','::before')!=='rgb(255, 255, 255)')continue;
              boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
              surface(paper,'overlay');plan(paper,'data-cg-text','text');slot(arrow,'workspace-tooltip-arrow');
              if(triggers.length===1)pendingAgentTooltipLinks.push([portal,{form,path:loc.pathname,paper,trigger:triggers[0]}]);
            }
          }
          const master=unique(form,':scope > div:first-child > div:has(> ul.MuiList-root)');
          const detail=unique(form,':scope > div:first-child > div > div:has(> div [data-test="CognigyTextEditableField"])');
          if(!surface(master,'panel')||!surface(detail,'panel'))rejected.add(family);
          if(master) {
            // The profile summary is hovered immediately after gallery navigation.
            // Its translucent native hover must remain within the editor owner.
            const profile=unique(master,':scope > div:first-child:has(> div > div > img:only-child):has(> div > div > p.MuiTypography-root)');
            if(profile) {
              if(surface(profile,'agent-profile',[TRANSPARENT,'rgba(0, 0, 0, 0.04)']))componentText(profile);
              else rejected.add(family);
            }
            componentText(master);
            all(master,'.MuiSvgIcon-root').forEach(e=>{text(e,'icon');mono(e);});
            all(master,':scope > div > div > div').forEach(e=>text(e));
            all(master,'.MuiListItem-root').forEach(e=>{
              if(surface(e,'agent-job',[TRANSPARENT,'rgb(227, 233, 248)']))componentText(e);else rejected.add(family);
            });
          }
          all(form,':scope > div:first-child > div:empty').forEach(e=>{
            if(getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0.12)')slot(e,'divider');
          });
        }
        if(persona) {
          const disabledKnowledge=unique(form,'input#field-type.MuiInputBase-input:disabled');
          const disabledField=disabledKnowledge?.parentElement;
          if(disabledKnowledge&&disabledField?.matches('.MuiInputBase-root.Mui-disabled')&&!disabledField.closest(PROTECTED)&&
            getComputedStyle(disabledField).backgroundImage==='none'&&LIGHT.includes(paintValue(disabledField,'backgroundColor'))&&
            paintValue(disabledKnowledge,'backgroundColor')===TRANSPARENT&&paintValue(disabledKnowledge,'color')==='rgba(0, 0, 0, 0.38)'&&
            !disabledKnowledge.style.getPropertyPriority('color')&&!disabledKnowledge.style.getPropertyPriority('-webkit-text-fill-color')) {
            plan(disabledField,'data-cg-slot','workspace-disabled-field');plan(disabledKnowledge,'data-cg-text','secondary');
            const label=unique(disabledKnowledge.closest('section'),'label.Mui-disabled[for="field-type"]');
            if(label&&paintValue(label,'color')==='rgba(0, 0, 0, 0.38)')plan(label,'data-cg-text','secondary');
            for(const icon of disabledField.querySelectorAll('.MuiSvgIcon-root'))if(paintValue(icon,'color')==='rgba(0, 0, 0, 0.26)')plan(icon,'data-cg-text','secondary');
          }
          // The Knowledge setup warning is native semantic text, not body ink.
          const knowledgePath=loc.pathname.replace(/\/ai-agents\/edit\/[^/]+\/(?:persona|jobs(?:\/[^/]+)?)\/?$/,'/knowledge');
          all(form,'section:has(input#field-type) p.MuiTypography-root > div:has(> a.MuiButton-containedPrimary)').forEach(warning=>{
            const link=unique(warning,':scope > a.MuiButton-containedPrimary');
            if(link?.getAttribute('href')===knowledgePath&&paintValue(warning,'color')==='rgb(244, 67, 54)'&&paintValue(warning.parentElement,'color')==='rgb(244, 67, 54)') {
              plan(warning,'data-cg-text','error');plan(warning.parentElement,'data-cg-text','error');
            }
          });
          all(form,'section p.MuiTypography-colorTextSecondary > i:only-child').forEach(e=>{
            if(!e.childElementCount&&paintValue(e,'color')==='rgb(104, 104, 104)')plan(e,'data-cg-text','secondary');
          });
          all(form,'section > div > div > span').forEach(e=>text(e));
          sliders(form,['speakingStyle.completeness','speakingStyle.formality']);
          switches(form);
          all(form,':scope > div > div:last-child:has(> div > button[type="submit"])').forEach(e=>{if(!surface(e,'panel',[TRANSPARENT,...LIGHT]))rejected.add(family);});
        }
        // Agent autocomplete portals share the form's atomic owner. Both native
        // ARIA links must identify the same unique listbox; generated IDs/classes
        // are never recorded. Parent field failure also restores the portal.
        if(form)autocomplete(form);
        }
      }
      // A settings page owns its banner, form and explicitly linked portals.
      // The main has no stable id after SPA navigation; use the direct sibling.
      family='settings';
      const settingsBanner=unique(app,'[role="banner"][data-test="AgentSettingsHeader"]');
      const settingsPage=settingsBanner?.parentElement;
      const settingsMain=settingsPage&&unique(settingsPage,':scope > div[role="main"]');
      const settingsForm=settingsMain&&unique(settingsMain,':scope > form');
      const settingsRoute=/^\/project\/[^/]+\/[^/]+\/settings\/?$/.test(loc.pathname);
      // The Settings header mounts before the form and project picker resolve.
      // Admit only this named header; never darken an unidentified loading page.
      if(enabled(family)&&settingsRoute&&settingsBanner&&!settingsForm&&unique(settingsBanner,'h1#genericHeaderId')) {
        boundaries.push([settingsBanner,family]);
        if(!surface(settingsBanner,'shell',[TRANSPARENT]))rejected.add(family);
        controls(settingsBanner);
        const strip=settingsBanner.firstElementChild;
        const picker=unique(settingsBanner,'[data-test-id="AgentBadgeDropdownButton"]');
        if(strip?.matches('div:empty')) {
          if(!surface(strip,'shell'))rejected.add(family);
        } else if(strip?.matches('div')&&picker&&strip.contains(picker)&&surface(strip,'shell')&&surface(picker.parentElement,'panel')) {
          text(picker.parentElement);all(picker,'.MuiSvgIcon-root').forEach(e=>text(e,'icon'));
        } else rejected.add(family);
      }
      if(enabled(family)&&settingsPage&&settingsForm&&settingsRoute&&
        unique(settingsBanner,'h1#genericHeaderId')&&unique(settingsForm,'#saveSettingsButton')) {
        boundaries.push([settingsPage,family]);
        if(!surface(settingsPage,'canvas',[TRANSPARENT])||!surface(settingsMain,'canvas',['rgb(249, 249, 254)'])||
          !surface(settingsBanner,'shell',[TRANSPARENT]))rejected.add(family);
        const sections=['generativeAISettings','audioPreviewSettings','knowledgeAISettings','translationSettings','currencySettings','nluSettings','liveAgentSettings'];
        if(sections.some(id=>!unique(settingsForm,'#'+id+'CollapsableSection')))rejected.add(family);
        controls(settingsPage);switches(settingsForm);sliders(settingsForm,['intentThreshold','yesNoIntentThreshold'],{intentThreshold:2});
        all(settingsPage,'.sr-only').forEach(e=>text(e));
        all(settingsForm,'.MuiAccordionSummary-content label.MuiInputLabel-root > span > div').forEach(e=>{if(!e.childElementCount)text(e);});
        // Native redaction summaries pair a labelled category with scope chips.
        all(settingsForm,'label.MuiInputLabel-root > span > div:has(> span > label.MuiInputLabel-root):has(> div > span > .MuiChip-outlinedPrimary)').forEach(summary=>{
          all(summary,':scope > span,:scope > div > span').forEach(e=>{if(!e.childElementCount)text(e,'secondary');});
        });
        all(settingsForm,'.MuiListSubheader-root').forEach(e=>text(e));
        // Plain helper paragraphs inside a section body use a neutral grey no shared list knows.
        all(settingsForm,'.MuiAccordionDetails-root p.MuiTypography-root.MuiTypography-body1').forEach(e=>{
          if(!e.childElementCount&&paintValue(e,'color')==='rgb(58, 57, 74)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
        });
        // A configured speech provider adds a "Type: …" helper line whose text sits in a child span.
        all(settingsForm,'.MuiFormHelperText-root:not(.Mui-error) > span').forEach(e=>{if(!e.childElementCount)text(e);});
        all(settingsForm,'#generativeAISettingsCollapsableSection .MuiSvgIcon-colorPrimary').forEach(e=>text(e,'icon'));
        all(settingsForm,'#generativeAISettingsCollapsableSection .MuiAccordionSummary-content label.MuiInputLabel-root > span > .MuiGrid-container > .MuiGrid-item').forEach(e=>{if(!e.childElementCount)text(e);});
        all(settingsForm,'.MuiInputBase-root:has(> input[id^="field-generativeAISettings."]) > span:has(> img:only-child)').forEach(e=>{
          if(!surface(e,'native-media-mat',[TRANSPARENT]))rejected.add(family);
        });
        all(settingsForm,'button[type="button"]:not(.MuiButtonBase-root):not(:has(img))').forEach(e=>{
          const bg=paintValue(e,'backgroundColor'),ink=paintValue(e,'color'),image=paintValue(e,'backgroundImage');
          const primaryInk=ink==='rgb(255, 255, 255)',dark='rgb(6, 28, 76)';
          const rim=primaryInk?[...LINK,dark]:[...LINK,dark,'rgb(227, 233, 248)'];
          if(paintValue(e,'boxShadow')!=='none'||getComputedStyle(e).opacity!=='1'||
            ['borderTopColor','borderRightColor','borderBottomColor','borderLeftColor'].some(p=>!rim.includes(paintValue(e,p)))||
            ['color','border','border-color','border-top-color','border-right-color','border-bottom-color','border-left-color'].some(p=>e.style.getPropertyPriority(p)))rejected.add(family);
          else if(primaryInk&&[...LINK,dark].includes(bg)&&
            (image==='none'||image==='radial-gradient(circle, rgba(0, 0, 0, 0) 1%, rgb(6, 28, 76) 1%)'))slot(e,'settings-primary-button');
          else if([...LINK,dark].includes(ink)&&image==='none'&&['rgb(255, 255, 255)','rgba(11, 54, 148, 0.04)','rgb(227, 233, 248)'].includes(bg)){
            slot(e,'settings-secondary-button');plan(e,'data-cg-text','accent');
            for(const svg of all(e,'svg.MuiSvgIcon-root')) {
              const path=unique(svg,':scope > path:only-child');
              if(!path||getComputedStyle(path).fill!=='rgb(11, 54, 148)'||getComputedStyle(path).stroke!=='none'||
                [svg,path].some(g=>g.style.getPropertyPriority('fill')||g.style.getPropertyPriority('color')))rejected.add(family);
              else {slot(svg,'settings-action-icon');slot(path,'settings-action-icon');}
            }
          }
          else rejected.add(family);
        });
        for(const badge of all(settingsForm,'.MuiChip-outlinedPrimary')) {
          const label=unique(badge,':scope > span.MuiChip-label');
          if(badge.childElementCount!==1||!label||label.childElementCount||paintValue(badge,'backgroundColor')!==TRANSPARENT||
            getComputedStyle(badge).backgroundImage!=='none'||paintValue(badge,'boxShadow')!=='none'||
            ['borderTopColor','borderRightColor','borderBottomColor','borderLeftColor'].some(p=>paintValue(badge,p)!=='rgb(11, 54, 148)')||
            ['border','border-color','border-top-color','border-right-color','border-bottom-color','border-left-color'].some(p=>badge.style.getPropertyPriority(p)))rejected.add(family);
          else {slot(badge,'settings-badge');text(label);}
        }
        all(settingsBanner,':scope > div:has([data-test-id="AgentBadgeDropdownButton"])').forEach(e=>{if(!surface(e,'shell'))rejected.add(family);});
        const picker=unique(settingsBanner,'[data-test-id="AgentBadgeDropdownButton"]');
          const pendingPicker=settingsBanner.firstElementChild;
          if(picker&&surface(picker.parentElement,'panel')){text(picker.parentElement);all(picker,'.MuiSvgIcon-root').forEach(e=>text(e,'icon'));}
          // The form can mount while the named header's picker is still empty.
          // Keep the same verified form contract; only this empty strip is pending.
          else if(!picker&&pendingPicker?.matches('div:empty')&&surface(pendingPicker,'shell')){}
          else rejected.add(family);
        const footer=unique(settingsForm,':scope > div:has(> div > #saveSettingsButton)');
        if(!surface(footer,'panel',['rgb(249, 249, 254)']))rejected.add(family);
        all(settingsForm,'.MuiAccordion-root').forEach(e=>{
          if(paintValue(e,'boxShadow')!=='none'||paintValue(e,'backgroundColor','::before')!=='rgba(0, 0, 0, 0.12)')rejected.add(family);
          else slot(e,'settings-accordion');
        });
        all(settingsForm,'.MuiSelect-select[role="button"]').forEach(e=>{
          if(!surface(e,'field',['rgb(245, 245, 246)','rgb(236, 236, 237)']))rejected.add(family);
        });
        all(settingsForm,'.MuiSelect-select > .MuiListItemIcon-root:has(> img:only-child)').forEach(e=>{
          if(!surface(e,'native-media-mat',[TRANSPARENT]))rejected.add(family);
        });
        all(settingsForm,'.MuiSelect-icon').forEach(e=>text(e,'icon'));
        // Radio glyphs inherit one verified ink; the native dot/ring transforms
        // retain checked state, focus, shape and interaction semantics.
        for(const radio of all(settingsForm,'.MuiRadio-root')) {
          const input=unique(radio,'input[type="radio"]'),svgs=Array.from(radio.querySelectorAll('svg.MuiSvgIcon-root'));
          const checked=radio.classList.contains('Mui-checked'),ink=checked?'rgb(11, 54, 148)':'rgba(0, 0, 0, 0.54)';
          if(!input||input.checked!==checked||!safe(input)||!input.getAttribute('name')?.startsWith('piiDataRedactionSettings.')||
            svgs.length!==2||paintValue(radio,'color')!==ink||radio.style.getPropertyPriority('color')||
            svgs.some(svg=>svg.childElementCount!==1||!svg.firstElementChild.matches('path')||getComputedStyle(svg).fill!==ink||
              getComputedStyle(svg.firstElementChild).fill!==ink||getComputedStyle(svg.firstElementChild).stroke!=='none'||
              svg.style.getPropertyPriority('color')||svg.style.getPropertyPriority('fill')||svg.firstElementChild.style.getPropertyPriority('fill'))) {rejected.add(family);continue;}
          text(radio,'icon');
          for(const svg of svgs){slot(svg,'settings-radio-glyph');slot(svg.firstElementChild,'settings-radio-path');}
        }
        const save=unique(settingsForm,'#saveSettingsButton');
        if(save.classList.contains('Mui-disabled')!==save.disabled)rejected.add(family);
        if(save.disabled) {
          const label=unique(save,':scope > span.MuiButton-label');
          if(save.childElementCount!==1||!label||label.childElementCount||paintValue(save,'backgroundColor')!=='rgba(0, 0, 0, 0.12)'||
            paintValue(save,'color')!=='rgba(0, 0, 0, 0.26)'||paintValue(label,'color')!=='rgba(0, 0, 0, 0.26)'||
            paintValue(save,'boxShadow')!=='none'||getComputedStyle(save).backgroundImage!=='none'||getComputedStyle(save).opacity!=='1'||
            getComputedStyle(label).backgroundColor!==TRANSPARENT||getComputedStyle(label).opacity!=='1'||
            save.style.getPropertyPriority('color')||label.style.getPropertyPriority('color'))rejected.add(family);
          else {plan(save,'data-cg-slot','disabled-action');plan(label,'data-cg-slot','disabled-action-label');}
        }
        autocomplete(settingsForm);
        for(const trigger of all(settingsForm,'.MuiSelect-select[role="button"][aria-expanded="true"]')) {
          const input=unique(trigger.parentElement,':scope > input.MuiSelect-nativeInput[id]');
          const id=input?.id,label=id&&unique(settingsForm,'#'+CSS.escape('labelFor-'+id));
          const listbox=label&&unique(doc,'[role="listbox"][aria-labelledby="'+CSS.escape(label.id)+'"]');
          const paper=listbox?.parentElement,portal=paper?.closest('.MuiPopover-root');
          if(!input||!['audioPreviewProviderInput','translationProvider','field-yesNoLogic'].includes(id)||
            !label||trigger.id!=='field-'+id||trigger.getAttribute('aria-labelledby')!==label.id+' '+trigger.id||
            !paper?.matches('.MuiMenu-paper.MuiPopover-paper')||portal?.id!=='menuFor-'+id||
            paintValue(paper,'boxShadow')!=='rgba(0, 0, 0, 0.1) 0px 2px 10px 0px'||!surface(paper,'overlay')) {rejected.add(family);continue;}
          plan(portal,'data-cg-owner',family);
          boundaries.push([paper,family]);slot(paper,'popover-shadow');
          const options=Array.from(listbox.children);
          if(!options.length||options.filter(e=>e.getAttribute('aria-selected')==='true').length>1)rejected.add(family);
          for(const option of options) {
            if(!option.matches('li.MuiMenuItem-root[role="option"][data-value]')||!safe(option)||
              ![null,'false','true'].includes(option.getAttribute('aria-selected'))||
              option.classList.contains('Mui-selected')!==(option.getAttribute('aria-selected')==='true')||
              ![...TEXT,...LINK].includes(paintValue(option,'color'))||
              Array.from(option.children).some(e=>!e.matches('.MuiTouchRipple-root,.MuiListItemIcon-root:has(> img:only-child)'))||
              !surface(option,'settings-select-option',[TRANSPARENT,'rgba(0, 0, 0, 0.08)','rgba(61, 159, 255, 0.11)','rgb(227, 233, 248)'])) {rejected.add(family);continue;}
            text(option);
            all(option,':scope > .MuiListItemIcon-root').forEach(e=>{if(!surface(e,'native-media-mat',[TRANSPARENT]))rejected.add(family);});
          }
        }
      }
      family='menu';
      if(enabled(family)&&listPage)for(const menu of doc.querySelectorAll('.MuiPopover-paper > [role="menu"][aria-labelledby]')) {
        const label=menu.getAttribute('aria-labelledby');
        const trigger=label&&!/\s/.test(label)?unique(doc,'#'+CSS.escape(label)):null;
        if(!trigger?.matches('button[aria-haspopup="true"]')||!table.contains(trigger))continue;
        const paper=menu.parentElement;
        if(!surface(paper,'overlay'))continue;
        boundaries.push([paper,family]);
        all(menu,':scope > [role="menuitem"]').forEach(e=>{text(e);slot(e,'menu-item');});
        if(getComputedStyle(paper).boxShadow==='rgba(0, 0, 0, 0.1) 0px 2px 10px 0px')slot(paper,'popover-shadow');
      }
      const chart=unique(app,'#chartContent');
      family='chart';
      if(enabled(family)&&flowRoute==='chart'&&chart && chart.closest('#flowChartEditorTabContent')) {
        const paths=all(chart,':scope > svg > path');
        // After a test message runs the flow, the executed path is drawn in green with a highlighted class; that green stays native.
        const executed=e=>e.classList.contains('highlighted')&&getComputedStyle(e).fill==='none'&&getComputedStyle(e).stroke==='rgb(97, 209, 136)';
        const connectorsSafe=paths.length>0&&paths.every(e=>{const g=getComputedStyle(e);return executed(e)||g.fill==='none'&&['rgb(234, 234, 234)','rgb(156, 163, 175)'].includes(g.stroke);});
        if(connectorsSafe && surface(chart,'canvas',['rgb(249, 249, 254)','rgb(249, 250, 251)'])) {
          boundaries.push([chart,family]);
          applied++;
          const page=chart.closest('.chart');if(page)surface(page,'canvas',['rgb(249, 249, 254)','rgb(245, 249, 254)']);
          // The stage behind a panned chart shows through where the chart content does not reach.
          const stage=chart.parentElement;if(stage&&stage.id==='chartEditor')surface(stage,'canvas',['rgb(249, 250, 251)']);
          all(chart,':scope > svg > path').forEach(e=>{
            const g=getComputedStyle(e);
            if(g.fill==='none'&&['rgb(234, 234, 234)','rgb(156, 163, 175)'].includes(g.stroke))slot(e,'connector');else if(!executed(e))partial=true;
          });
          // Category tints (icon tiles, tinted mini nodes) take a dark tint of the same hue when every glyph and text leaf has the hue's native ink.
          const TINTS={'rgb(242, 240, 250)':['c26-tint-violet','violet','rgb(110, 86, 207)'],'rgb(230, 251, 248)':['c26-tint-teal','teal','rgb(0, 128, 112)'],'rgb(251, 230, 242)':['c26-tint-pink','pink','rgb(183, 51, 122)'],'rgb(233, 236, 251)':['c26-tint-indigo','indigo','rgb(59, 67, 159)'],'rgb(255, 239, 224)':['c26-tint-orange','orange','rgb(255, 138, 0)'],'rgb(236, 245, 254)':['c26-badge','accent','rgb(18, 107, 206)'],'rgb(255, 248, 230)':['c26-badge-warn','warning','rgb(122, 88, 0)'],'rgb(239, 251, 241)':['c26-badge-ok','success','rgb(24, 99, 41)'],'rgb(243, 244, 246)':['mini','secondary','rgb(75, 85, 99)']};
          const tint=(e,line)=>{
            const bg=paintValue(e,'backgroundColor'),t=TINTS[bg];
            if(!t||!safe(e)||getComputedStyle(e).backgroundImage!=='none'||e.querySelector('img,canvas,video,input,textarea'))return false;
            const inks=all(e,'*').filter(k=>k.tagName==='svg'||Array.from(k.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()));
            if(!inks.length||Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim())||!inks.every(k=>paintValue(k,'color')===t[2]))return false;
            if(!surface(e,line?t[0]+' c26-tint-line':t[0],[bg]))return false;
            plan(e,'data-cg-text',t[1]);inks.forEach(k=>plan(k,'data-cg-text',t[1]));return true;
          };
          all(chart,'.chartNode-normal').forEach(face=>{
            const wrapper=face.closest('.chartNode[role="button"]');
            if(!wrapper||!face.querySelector('[id^="nodeLabelFor-"]')) {partial=true;return;}
            if(surface(face,'node',['rgb(255, 255, 255)'])) {
              componentText(face);slot(wrapper,'node-owner');
              // The unified layout paints plain wrappers inside nodes white; let the node surface show through.
              all(face,'div').forEach(d=>{if(!d.matches('[class*="MuiInputBase"]')&&!tint(d,false))surface(d,'c26-clear',['rgb(255, 255, 255)']);});
              // Native preview text has .55 opacity. White composites to 5.08:1.
              all(face,'div:has(> [id^="nodeLabelFor-"]) + div > div > div').forEach(e=>text(e,'on-button'));
              all(face,':scope > div:first-child > div').forEach(e=>{
                if(getComputedStyle(e).boxShadow==='rgba(119, 150, 216, 0.2) 0px 0px 15px 0px')surface(e,'port',['rgb(255, 255, 255)']);
              });
            }
          });
          all(chart,'.chartNode-mini').forEach(face=>{
            if(tint(face,true))return;
            if(surface(face,'mini',['rgb(255, 255, 255)'])) {
              componentText(face);
              all(face,'.MuiSvgIcon-root').forEach(mono);
              all(face,':scope > div').forEach(e=>surface(e,'mini-foot',['rgb(248, 248, 248)']));
            }
          });
          all(chart,'.ai-agent-node').forEach(face=>{
            const img=face.querySelector(':scope > img[alt="AI Agent Avatar"]');
            const wrapper=face.closest('.chartNode[role="button"]');
            const g=getComputedStyle(face);
            if(face.matches('.ai-agent-node-c26')&&wrapper&&g.backgroundImage==='none'&&surface(face,'node',['rgb(255, 255, 255)'])) {
              slot(wrapper,'node-owner');
              all(face,'div').forEach(d=>surface(d,'c26-clear',['rgb(255, 255, 255)']));
              return;
            }
            if(!img||!wrapper||g.backgroundImage!==AGENT_GRADIENT||g.boxShadow!==AGENT_SHADOW||
                !['rgb(229, 242, 255)','rgb(61, 159, 255)'].includes(g.borderTopColor)) {partial=true;return;}
            slot(face,'agent');slot(wrapper,'agent-owner');componentText(face);
            all(face,':scope > div > div:first-child > div:first-child').forEach(e=>text(e));
            if(getComputedStyle(img).boxShadow===AVATAR_SHADOW)slot(img,'avatar');
          });
          const chartPanel=chart.closest('#chart');
          all(chartPanel,':scope > div:has(> button[aria-label="Zoom Out"]), :scope > div:has(> button[aria-label="Search Nodes"])').forEach(toolbar=>{
            if(surface(toolbar,'toolbar',['rgba(248, 248, 248, 0.85)'])) {
              all(toolbar,':scope > button, :scope > p, button > .MuiSvgIcon-root').forEach(e=>text(e,'icon'));
              // Hovering a toolbar button paints a light grey square natively; it takes the dark hover instead.
              all(toolbar,':scope > button:not([aria-pressed="true"])').forEach(e=>surface(e,'c26-row',[TRANSPARENT,'rgb(243, 244, 246)']));
            }
          });
          if(unifiedLayout) {
            all(chart,'button[aria-label^="Add "]').forEach(e=>{if(surface(e,'c26-plus',['rgb(255, 255, 255)']))text(e,'icon');});
            for(const e of all(chartPanel,'div,button')) {
              if(chart.contains(e)||e.closest('.chartNode'))continue;
              const bg=paintValue(e,'backgroundColor'),st=getComputedStyle(e);
              if(bg==='rgb(229, 231, 235)'&&e.tagName==='DIV')surface(e,'c26-sep',['rgb(229, 231, 235)']);
              else if(bg==='rgb(255, 255, 255)'&&e.tagName==='DIV'&&parseFloat(st.borderTopWidth)>0){if(surface(e,'toolbar',['rgb(255, 255, 255)'])){slot(e,'c26-line');
                // Its buttons hover to a light grey natively; they take the dark hover.
                all(e,':scope > button:not([aria-pressed="true"])').forEach(b=>surface(b,'c26-row',[TRANSPARENT,'rgb(243, 244, 246)']));}}
              else if(bg==='rgb(255, 255, 255)'&&e.tagName==='BUTTON'){if(surface(e,'c26-field',['rgb(255, 255, 255)']))slot(e,'c26-line');}
              else if(bg==='rgb(255, 255, 255)'&&e.tagName==='DIV')surface(e,'c26-clear',['rgb(255, 255, 255)']);
            }
            c26roots.push([chartPanel,family]);
          }
          // The native history group wraps each icon button in a tooltip span.
          for(const toolbar of all(chartPanel,':scope > div:has(> span > button[aria-label="Undo"])')) {
            const buttons=Array.from(toolbar.querySelectorAll(':scope > span > button.MuiIconButton-root'));
            if(toolbar.children.length!==2||buttons.length!==2||
              buttons[0].getAttribute('aria-label')!=='Undo'||buttons[1].getAttribute('aria-label')!=='Redo'||
              !buttons.every(b=>!b.closest(PROTECTED)&&b.parentElement.children.length===1&&
                (b.disabled?paintValue(b,'color')==='rgba(0, 0, 0, 0.26)':[...TEXT,...SECONDARY].includes(paintValue(b,'color')))))continue;
            if(surface(toolbar,'toolbar',['rgba(248, 248, 248, 0.85)']))for(const button of buttons) {
              if(button.disabled)plan(button,'data-cg-text','muted');else text(button,'icon');
            }
          }
        }
      } else if(enabled(family)&&flowRoute==='chart'&&!chart) {
        // Opening a flow in the unified layout: the chart page holds only the flow banner and a spinner on its pale canvas.
        const page=unique(app,'[data-unified-layout-root="true"] main > .chart'),kids=page?Array.from(page.children):[];
        if(kids.length===2&&kids[0].childElementCount===1&&kids[0].firstElementChild.matches('[role="banner"]')&&kids[1].childElementCount===1&&kids[1].firstElementChild.matches('.MuiCircularProgress-root[role="progressbar"]')&&!kids[1].textContent.trim())surface(page,'canvas',['rgb(245, 249, 254)']);
      }
      const inspector=unique(app,'#editSidebarWrapper');
      family='inspector';
      const slotFillerInspector=flowRoute==='nlu'&&loc.pathname.endsWith('/nlu/slots-filler')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        (['field-name','field-type','field-slot','field-contextKey'].every(id=>unique(inspector,'input#'+id))||
        // The unified New Slot Filler panel renames its fields and makes Type a shadcn select.
        ['flow-editor-text-field-name','flow-editor-text-field-slot','flow-editor-text-field-contextKey'].every(id=>unique(inspector,'input#'+id+'[data-slot="input"]'))&&unique(inspector,'button#flow-editor-select-field-type[data-slot="select-trigger"]'));
      const newFlowInspector=listPage&&loc.pathname.endsWith('/flows')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#field-newName')&&unique(inspector,'textarea#field-description')&&unique(inspector,'input#field-flowGenerationInput.MuiSelect-nativeInput');
      const newLlmInspector=listPage&&loc.pathname.endsWith('/large-language-models')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#field-newName')&&unique(inspector,'textarea#field-description')&&
        unique(inspector,'input#selectFielProvider.MuiAutocomplete-input')&&unique(inspector,'input#selectFieldModel.MuiAutocomplete-input');
      const newLexiconInspector=listPage&&loc.pathname.endsWith('/lexicons')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#field-newName')&&unique(inspector,'textarea#field-description')&&unique(inspector,'input#field-generateEntries[type="checkbox"].MuiSwitch-input');
      const newNluInspector=listPage&&loc.pathname.endsWith('/nlu-connectors')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#field-newName[type="text"]')&&unique(inspector,'[role="radiogroup"][aria-labelledby="tileSelectLabel"]')&&
        ['cognigy','code','alexa','dialogflow','lex','luis','watson'].every(id=>unique(inspector,'input#'+id+'[type="radio"]'));
      const handoverTypes=resource==='handover-providers'&&inspector&&unique(inspector,'[role="radiogroup"][aria-labelledby="tileSelectLabel"]');
      const newHandoverInspector=listPage&&loc.pathname.endsWith('/handover-providers')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#field-name[type="text"][required]')&&handoverTypes&&
        handoverTypes.querySelectorAll('input[type="radio"]').length>0&&
        Array.from(handoverTypes.querySelectorAll('input[type="radio"]')).every(input=>
          /^[a-f0-9]{24}$/.test(input.id)&&input.getAttribute('aria-labelledby')===input.id+'-itemName'&&
          input.getAttribute('aria-describedby')===input.id+'-itemDescription'&&
          unique(handoverTypes,'[id="'+input.id+'-itemName"]')&&unique(handoverTypes,'[id="'+input.id+'-itemDescription"]'));
      const newSingleNameInspector=listPage&&['functions','playbooks'].includes(resource)&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'[data-test="EditSidebarContent"] input#field-newName[type="text"][required]')&&
        inspector.querySelectorAll('input,textarea,select').length===1&&
        unique(inspector,'[role="group"] > button[type="submit"]')&&unique(inspector,'[role="group"] > button[type="button"]');
      const newSnapshotInspector=listPage&&loc.pathname.endsWith('/snapshots')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#field-newName[type="text"][required]')&&unique(inspector,'textarea#field-newDescription')&&
        !inspector.querySelector('select,input:not(#field-newName)')&&
        unique(inspector,'[role="group"] > button[type="submit"]')&&unique(inspector,'[role="group"] > button[type="button"]');
      // Unified NLU Create Intent panel: name, description and the Example Sentence Generation accordion.
      const newIntentInspector=flowRoute==='nlu'&&loc.pathname.endsWith('/nlu/intents')&&
        inspector?.matches('[role="region"][data-test="EditSidebar"][aria-labelledby="editSidebarTitle"]')&&
        unique(inspector,'input#flow-editor-text-field-newName:is([type="text"],:not([type]))')&&unique(inspector,'textarea#flow-editor-text-field-description')&&
        unique(inspector,'button#flow-editor-toggle-field-shouldGenerateSentences[role="switch"]')&&
        unique(inspector,'[role="group"] > button[type="submit"]')&&unique(inspector,'[role="group"] > button[type="button"]');
      const inspectorEligible=(flowRoute==='chart'||newIntentInspector||slotFillerInspector||newFlowInspector||newLlmInspector||newLexiconInspector||newNluInspector||newSingleNameInspector||newHandoverInspector||newSnapshotInspector)&&inspector?.matches('[role="region"]')&&inspector.querySelector('#editSidebarTitle');
      if(enabled(family)&&inspectorEligible && surface(inspector,'panel')) {
        boundaries.push([inspector,family]);
        if(slotFillerInspector||newIntentInspector||newFlowInspector||newLlmInspector||newLexiconInspector||newNluInspector||newSingleNameInspector||newHandoverInspector||newSnapshotInspector)workspaceComponents(inspector);else controls(inspector);
        // A disabled contained Material button with a text-only label (Case node "Select" filter): grey 0.12 fill, 0.26 ink.
        for(const button of Array.from(inspector.querySelectorAll('button.MuiButton-contained.Mui-disabled:disabled')).filter(b=>!b.closest(PROTECTED))) {
          const label=button.querySelector(':scope > span.MuiButton-label');
          if(button.childElementCount!==1||!label||label.childElementCount||paintValue(button,'backgroundColor')!=='rgba(0, 0, 0, 0.12)'||paintValue(button,'color')!=='rgba(0, 0, 0, 0.26)'||
            paintValue(label,'color')!=='rgba(0, 0, 0, 0.26)'||getComputedStyle(button).backgroundImage!=='none'||button.style.getPropertyPriority('color')||label.style.getPropertyPriority('color'))continue;
          plan(button,'data-cg-slot','disabled-action');plan(label,'data-cg-slot','disabled-action-label');
        }
        // A CognigyScript field shows a token as a teal pill (own data-slot) led by a solid teal glyph disc.
        for(const pill of all(inspector,'[data-test="CognigyTextEditableField"] span[data-slot="c26-token-pill"]')) {
          const disc=pill.firstElementChild,m=disc&&/^rgb\((\d+), (\d+), (\d+)\)$/.exec(paintValue(disc,'backgroundColor'));
          if(paintValue(pill,'backgroundColor')!=='rgb(230, 251, 248)'||paintValue(pill,'color')!=='rgb(12, 114, 98)'||pill.childElementCount!==1||!m||Math.max(+m[1],+m[2],+m[3])>200||paintValue(disc,'color')!=='rgb(255, 255, 255)'||!surface(pill,'c26-tint-teal c26-tint-line',['rgb(230, 251, 248)'])){rejected.add(family);continue;}
          plan(pill,'data-cg-text','teal');slot(disc,'native-semantic-surface');plan(disc,'data-cg-text','on-button');all(disc,'svg').forEach(s=>plan(s,'data-cg-text','on-button'));
        }
        if(newNluInspector||newHandoverInspector) {
          // Native provider artwork and yellow deprecation chips remain unchanged.
          for(const radio of all(inspector,'[role="radiogroup"] .MuiRadio-root')) {
            text(radio,'icon');
            const card=unique(radio,':scope > .MuiIconButton-label > div');
            if(!card){rejected.add(family);continue;}
            const border=paintValue(card,'borderTopColor');
            if(getComputedStyle(card).borderTopWidth!=='1px'||getComputedStyle(card).borderTopStyle!=='solid'||
              !['rgb(236, 236, 237)','rgb(11, 54, 148)'].includes(border)){rejected.add(family);continue;}
            slot(card,border==='rgb(11, 54, 148)'?'knowledge-selected-border':'knowledge-border');
            all(card,'span:has(> img:only-child)').forEach(e=>{if(e.childElementCount===1&&paintValue(e,'backgroundColor')===TRANSPARENT)slot(e,'native-media-mat');});
            all(card,'.MuiSvgIcon-root').forEach(e=>text(e,'icon'));
            const selectedGlyph=unique(card,':scope > svg.MuiSvgIcon-root.MuiSvgIcon-fontSizeSmall');
            if(selectedGlyph&&radio.classList.contains('Mui-checked'))surface(selectedGlyph,'panel');
          }
        }
        if(newLexiconInspector) {
          const generation=unique(inspector,'.MuiAccordion-root:has(input#field-generateEntries)');
          if(generation) {
            all(generation,'.MuiAccordionSummary-root label .MuiGrid-item').filter(e=>!e.childElementCount).forEach(e=>text(e));
            const label=unique(generation,'label.Mui-disabled[for="field-generateEntries"]');
            if(label)for(const e of [label,...label.querySelectorAll(':scope > span')])
              if(!e.closest(PROTECTED)&&paintValue(e,'color')==='rgba(0, 0, 0, 0.38)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          }
        }
        if(newFlowInspector) {
          const disabled=unique(inspector,'.MuiAccordion-root.Mui-disabled:has(input#field-flowGenerationInput)');
          const select=disabled&&unique(disabled,'#field-field-flowGenerationInput.MuiSelect-root[aria-disabled="true"]');
          const neutral=[...TEXT,...SECONDARY,'rgba(0, 0, 0, 0.38)','rgba(0, 0, 0, 0.26)'];
          if(disabled&&select&&!disabled.closest(PROTECTED)&&getComputedStyle(disabled).backgroundImage==='none'&&paintValue(disabled,'backgroundColor')==='rgba(0, 0, 0, 0.12)'&&paintValue(select,'backgroundColor')==='rgb(245, 245, 246)'&&getComputedStyle(select).backgroundImage==='none') {
            plan(disabled,'data-cg-slot','panel');plan(select,'data-cg-slot','workspace-disabled-field');
            for(const e of disabled.querySelectorAll('.MuiFormLabel-root,.MuiFormLabel-root > span,.MuiGrid-item,.MuiSelect-root,.MuiSelect-icon,.MuiAccordionSummary-expandIcon .MuiSvgIcon-root'))
              if(!e.closest(PROTECTED)&&neutral.includes(paintValue(e,'color'))&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
          }
        }
        if(flowRoute==='chart'||newIntentInspector||newFlowInspector||newLlmInspector||newLexiconInspector||newNluInspector||newSingleNameInspector||newHandoverInspector||newSnapshotInspector) {
          all(inspector,'[role="group"]:has(> button[type="submit"])').forEach(e=>{surface(e,'panel',[...LIGHT,TRANSPARENT]);all(e,'button[type="button"]').forEach(b=>{if(!b.childElementCount&&['rgb(11, 54, 148)','rgb(6, 28, 76)'].includes(paintValue(b,'color'))&&surface(b,'secondary-button',[...LIGHT,TRANSPARENT,'rgba(11, 54, 148, 0.04)']))plan(b,'data-cg-text','accent');else text(b);});});
        }
        if(flowRoute==='chart') {
          // Say node rich outputs (quick replies, buttons, gallery cards) sit on white Material papers and cards,
          // with plain accent "Add Quick Reply / Add Button / Add Card" buttons that turn pale when focused or hovered.
          for(const paper of all(inspector,'.MuiPaper-root.MuiPaper-elevation0,.MuiCard-root'))if(paper!==inspector&&paintValue(paper,'backgroundColor')!==TRANSPARENT&&!surface(paper,'panel'))rejected.add(family);
          for(const b of all(inspector,'button[type="button"]:not(.MuiButtonBase-root):not([data-slot])')) {
            if(b.childElementCount||!Array.from(b.childNodes).some(n=>n.nodeType===3&&n.length))continue;
            // The List output's "Add Item" is the solid accent one of the pair (lighter while hovered).
            if(paintValue(b,'color')==='rgb(255, 255, 255)'&&surface(b,'primary',['rgb(18, 107, 206)','rgb(94, 169, 253)'])){plan(b,'data-cg-text','on-button');continue;}
            // A channel tab's "Delete Channel" is a grey pill in a dark red.
            if(paintValue(b,'color')==='rgb(204, 0, 0)'){if(surface(b,'secondary-button',['rgb(245, 245, 246)',...LIGHT,TRANSPARENT]))plan(b,'data-cg-text','error');else rejected.add(family);continue;}
            if(![...LINK,'rgb(94, 169, 253)'].includes(paintValue(b,'color')))continue;
            if(surface(b,'secondary-button',[...LIGHT,TRANSPARENT,'rgb(236, 245, 254)']))plan(b,'data-cg-text','accent');else rejected.add(family);
          }
          // Item editors (a List item, a gallery or text button) open a Material popper portal on <body>: one white card
          // with labelled pale-blue text rows, a plain accent Cancel and a solid Save.
          const itemPopper=unique(doc,'body > div[role="dialog"][x-placement]:has(> form > div .c26-legacy-cognigy-text-input-row)');
          const itemForm=itemPopper&&unique(itemPopper,':scope > form');
          const itemCard=itemForm?.childElementCount===1?itemForm.firstElementChild:null;
          if(itemPopper) {
            if(!itemCard||!surface(itemCard,'overlay'))rejected.add(family);
            else {
              boundaries.push([itemCard,family]);plan(itemPopper,'data-cg-owner',family);
              if(paintValue(itemCard,'boxShadow')==='rgba(0, 0, 0, 0.1) 0px 2px 10px 0px')slot(itemCard,'popover-shadow');
              controls(itemCard);
              for(const b of all(itemCard,'button[type="button"]:not(.MuiButtonBase-root):not([data-slot])'))
                if(!b.childElementCount&&LINK.includes(paintValue(b,'color'))&&surface(b,'secondary-button',[...LIGHT,TRANSPARENT,'rgb(236, 245, 254)']))plan(b,'data-cg-text','accent');else rejected.add(family);
              for(const b of all(itemCard,'button[type="submit"]:not(.MuiButtonBase-root):not([data-slot])'))
                if(!b.childElementCount&&paintValue(b,'color')==='rgb(255, 255, 255)'&&surface(b,'primary',['rgb(18, 107, 206)','rgb(94, 169, 253)']))plan(b,'data-cg-text','on-button');else rejected.add(family);
            }
          }
          // A List item row flags its missing title ("Empty Title") in a validation red.
          all(inspector,'[role="button"] > div > p.MuiTypography-root.MuiTypography-body1').forEach(p=>{if(!p.childElementCount&&paintValue(p,'color')==='rgb(219, 35, 35)')plan(p,'data-cg-text','error');});
          // The List output's grey bar that holds only its Add Item / Add Button pair.
          all(inspector,'div:has(> div > button[type="button"]:not(.MuiButtonBase-root):not([data-slot]))').forEach(bar=>{
            if(bar.childElementCount===1&&!bar.firstElementChild.querySelector(':scope > :not(button)')&&paintValue(bar,'backgroundColor')==='rgb(248, 248, 248)'&&!surface(bar,'c26-head',['rgb(248, 248, 248)']))rejected.add(family);
          });
        }
        applied++;text(inspector.querySelector('#editSidebarTitle'));
        // Native node-type subtitle has a plain direct span, unlike the title.
        // Give that observed leaf its own ink; do not infer descendant inheritance.
        all(inspector,'p#editSidebarSecondarySubtitle.MuiTypography-root > span').forEach(e=>{
          if(!e.childElementCount)text(e);
        });
        // Node accordions carry plain helper paragraphs in a neutral grey that no list above knows.
        all(inspector,'.MuiAccordionDetails-root p.MuiTypography-root.c26-legacy-description-field').forEach(e=>{
          if(!e.childElementCount&&paintValue(e,'color')==='rgb(58, 57, 74)'&&!e.style.getPropertyPriority('color'))plan(e,'data-cg-text','secondary');
        });
        // Monaco mounts a plain centred loading label even in collapsed node
        // accordions. Qualify only its observed placeholder, never editor text.
        all(inspector,'.MuiAccordionDetails-root > div > .MuiGrid-root.MuiGrid-container.MuiGrid-direction-xs-column.MuiGrid-justify-content-xs-space-between > div > section > div').forEach(loader=>{
          if(!loader.childElementCount&&
            loader.style.display==='flex'&&loader.style.height==='100%'&&loader.style.width==='100%'&&
            loader.style.justifyContent==='center'&&loader.style.alignItems==='center'&&
            paintValue(loader,'backgroundColor')===TRANSPARENT&&getComputedStyle(loader).backgroundImage==='none')text(loader);
        });
        all(inspector,':scope > button.MuiIconButton-root').forEach(e=>{
          surface(e,'panel');
          // This native two-path sidebar chevron has literal blue fills.
          const svg=e.querySelector(':scope > .MuiIconButton-label > svg[viewBox="0 0 50 50"]');
          const paths=svg?Array.from(svg.querySelectorAll(':scope > path')):[];
          if(paths.length===2 && paths.every(p=>getComputedStyle(p).fill==='rgb(11, 54, 148)'&&getComputedStyle(p).stroke==='none'))paths.forEach(p=>slot(p,'mono-fill'));
        });
      }
      // Interaction panel: only the observed empty Chat, Info and Settings views.
      // Conversation/output and voice/simulation controls are separate native states.
      family='chat';
      const interaction=unique(doc,'aside#interactionPanel.open > #interactionPanelWrapper.RIGHT_PANEL');
      const interactionHead=interaction&&unique(interaction,':scope > [data-test="InteractionPanel"] > div:has(#chatTab)');
      if(enabled(family)&&interactionHead&&interaction.querySelector('#chatInfoTab')&&interaction.querySelector('#chatSettingsTab')&&surface(interaction,'panel')) {
        boundaries.push([interaction,family]);
        controls(interaction);
        all(interaction,'label.sr-only').forEach(e=>text(e));
        if(!surface(interactionHead,'shell'))rejected.add(family);
        if(getComputedStyle(interaction).boxShadow==='rgba(0, 0, 0, 0.1) 0px 0px 20px 0px')slot(interaction,'interaction-shadow');
        all(interactionHead,'.MuiFormControl-root:has(> .MuiInputBase-root > .MuiSelect-root)').forEach(e=>{
          if(!surface(e,'field'))rejected.add(family);
        });
        all(interaction,'.MuiSelect-icon').forEach(e=>text(e,'icon'));
        // The empty Snapshot select renders its "No Snapshot" placeholder in a child <i>.
        all(interactionHead,'.MuiSelect-select.MuiInputBase-input > i').forEach(e=>{if(!e.childElementCount)text(e);});
        all(interactionHead,'.MuiIconButton-label > svg ellipse').forEach(e=>{
          if(getComputedStyle(e).fill==='rgb(11, 54, 148)'&&getComputedStyle(e).stroke==='none')slot(e,'mono-fill');
        });
        const chat=unique(interaction,'#chatTabContent[role="tabpanel"][aria-labelledby="chatTab"]');
        const info=unique(interaction,'#chatInfoTabContent[role="tabpanel"][aria-labelledby="chatInfoTab"]');
        const settings=unique(interaction,'#chatSettingsTabContent[role="tabpanel"][aria-labelledby="chatSettingsTab"]');
        const paperShadow='rgba(0, 0, 0, 0.2) 0px 2px 1px -1px, rgba(0, 0, 0, 0.14) 0px 1px 1px 0px, rgba(0, 0, 0, 0.12) 0px 1px 3px 0px';
        if([chat,info,settings].filter(Boolean).length!==1)rejected.add(family);
        if(chat) {
          const transcript=unique(chat,':scope > #chatContainer');
          const composer=unique(chat,':scope > .MuiPaper-root');
          const input=unique(chat,'input#interactionPanelMessageTextField.MuiInputBase-input');
          // Voice mode swaps the text field for one Start Call control; the tab strip and paper are identical.
          const voice=composer&&!input&&unique(composer,'#voiceInputTab.Mui-selected')&&unique(composer,'button#startCallButton');
          const callArea=voice&&unique(composer,':scope > div:has(#startCallButton)');
          if(voice&&transcript&&!transcript.childElementCount&&callArea&&surface(transcript,'canvas')&&surface(composer,'panel')) {
            if(getComputedStyle(composer).boxShadow===paperShadow)slot(composer,'interaction-paper-shadow');
            if(!surface(callArea,'shell'))rejected.add(family);
            all(composer,'.MuiTab-root').forEach(e=>{
              if(surface(e,'input-mode',[TRANSPARENT,...LIGHT]))text(e,'icon');else rejected.add(family);
            });
          } else if(!transcript||transcript.childElementCount||!composer||!input||!surface(transcript,'canvas')||!surface(composer,'panel'))rejected.add(family);
          else {
            if(getComputedStyle(composer).boxShadow===paperShadow)slot(composer,'interaction-paper-shadow');
            const inputArea=unique(composer,':scope > div:has(#interactionPanelMessageTextField)');
            if(!surface(inputArea,'shell'))rejected.add(family);
            all(composer,'.MuiTab-root').forEach(e=>{
              if(surface(e,'input-mode',[TRANSPARENT,...LIGHT]))text(e,'icon');else rejected.add(family);
            });
            const send=unique(composer,'button.MuiFab-primary');
            if(send?.matches(':disabled.Mui-disabled')&&paintValue(send,'backgroundColor')==='rgba(0, 0, 0, 0.12)'&&paintValue(send,'color')==='rgba(0, 0, 0, 0.26)') {
              // Explicit disabled state: colour only; disabled semantics stay native.
              plan(send,'data-cg-slot','disabled-send');
            } else if(send&&safe(send)&&LINK.includes(paintValue(send,'backgroundColor')))slot(send,'primary');
            else rejected.add(family);
          }
        }
        if(info) {
          all(info,':scope > .MuiPaper-root, :scope > .MuiPaper-root > .MuiBottomNavigation-root').forEach(e=>{
            if(!surface(e,'panel'))rejected.add(family);
            if(getComputedStyle(e).boxShadow===paperShadow)slot(e,'interaction-paper-shadow');
          });
          all(info,'.MuiBottomNavigationAction-root[role="tab"]').forEach(e=>text(e,'icon'));
          // Monaco owns its own palette; theme only the surrounding native shell.
          all(info,':scope > [role="tabpanel"]').forEach(e=>{if(!surface(e,'panel'))rejected.add(family);});
        }
        if(settings) {
          all(settings,':scope > [role="group"] > .MuiTypography-root').forEach(e=>{
            if(getComputedStyle(e).color==='rgb(58, 57, 74)'&&getComputedStyle(e).opacity==='0.75')plan(e,'data-cg-text','text');
          });
          all(settings,'.MuiListItem-button').forEach(e=>{
            if(!surface(e,'settings-row',[TRANSPARENT,...LIGHT]))rejected.add(family);
          });
          all(settings,'.MuiSelect-root').forEach(e=>{
            if(!surface(e,'field',[TRANSPARENT,...LIGHT]))rejected.add(family);
          });
          all(settings,'.MuiDivider-root').forEach(e=>{
            if(getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0.12)')slot(e,'divider');
          });
          switches(settings);
        }
      }
      const globalMenu=unique(doc,'#complementaryApplicationMenu');
      family='global';
      if(enabled(family)&&globalMenu?.matches('[role="menubar"]')) for(const id of ['globalmenu_search','globalmenu_tasks','globalmenu_interactionpanel']) {
        const button=unique(globalMenu,'#'+id);
        if(button && surface(button,'global-button',['rgb(255, 255, 255)'])) {
          text(button,'icon');all(button,'.MuiSvgIcon-root').forEach(e=>{
            text(e,'icon');monoPaths(e,[...TEXT,...SECONDARY,...LINK,'none']);
          });
        }
      }
      // The AI Assist entry keeps its own brand-blue sparkle; only its white backing is repainted.
      const assist=enabled(family)&&globalMenu?.matches('[role="menubar"]')&&unique(globalMenu,'button#globalmenu_platformagent[aria-label]');
      if(assist&&!assist.querySelector('img,canvas,video'))surface(assist,'global-button',['rgb(255, 255, 255)']);
      if(enabled('global')&&globalMenu)for(const [hook,triggerHook] of [
        ['.MuiPopover-root [data-test-id="ProjectSwitcherPaper"]','[data-test-id="AgentBadgeDropdownButton"]'],
        ['.MuiPopover-root[data-test="SearchMenu"] [data-test="GlobalSearchInput"]','#globalmenu_search'],
        ['.MuiPopover-root[data-test="TaskMenu"] .MuiPopover-paper','#globalmenu_tasks']
      ]) {
        const hookNode=unique(doc,hook),trigger=unique(app,triggerHook)||unique(globalMenu,triggerHook);
        const paper=hookNode?.closest('.MuiPopover-paper'),portal=paper?.closest('.MuiPopover-root');
        if(!trigger||!paper||!portal)continue;
        boundaries.push([paper,family]);plan(portal,'data-cg-owner',family);
        if(!surface(paper,'overlay',[...LIGHT,TRANSPARENT])){rejected.add(family);continue;}
        workspaceComponents(paper);
        all(paper,':scope > div,li.MuiListItem-root').forEach(e=>{if(LIGHT.includes(paintValue(e,'backgroundColor')))surface(e,'panel');});
        all(paper,'a[role="button"],[role="option"]').forEach(e=>text(e));
      }
      // Narrow portal ownership: explicit controls relationship from a mapped field.
      family='inspector';
      for(const trigger of enabled(family)&&inspectorEligible?all(inspector,'[aria-controls][aria-expanded="true"],.MuiAutocomplete-root[role="combobox"][aria-owns][aria-expanded="true"]'):[]) {
        if(!boundaries.some(([root,owner])=>root===inspector&&owner===family)||rejected.has(family)) {rejected.add(family);continue;}
        const ids=(trigger.getAttribute('aria-controls')||trigger.getAttribute('aria-owns')||'').split(/\s+/).filter(Boolean);
        for(const id of ids) {
          const target=unique(doc,'#'+CSS.escape(id));
          if(target?.matches('[role="region"]')&&trigger.tagName==='BUTTON'&&!trigger.hasAttribute('aria-haspopup'))continue; // an expanded accordion section, not a popup
          // Radix portals the global family owns: the Edit Node header options menu (Copy Node ID, Disable, Delete)
          // and the listbox of a shadcn select field (Output Type).
          if(trigger.matches('button[data-slot="dropdown-menu-trigger"][aria-haspopup="menu"]')&&target?.matches('[data-radix-popper-content-wrapper] > [role="menu"][data-slot="dropdown-menu-content"]'))continue;
          if(trigger.matches('button[data-slot="select-trigger"][role="combobox"]')&&target?.matches('body > [data-scope] > div > [role="listbox"][data-slot="select-content"],#app-container > [data-scope] > div > div > [role="listbox"][data-slot="select-content"]'))continue;
          if(!target?.matches('[role="listbox"]')){rejected.add(family);continue;}
          const paper=target.closest('.MuiAutocomplete-paper');
          const portal=paper?.closest('.MuiAutocomplete-popper');
          if(!paper||!portal||!surface(paper,'overlay',[...LIGHT,'rgb(245, 245, 246)'])){rejected.add(family);continue;}
          plan(portal,'data-cg-owner',family);boundaries.push([paper,family]);
          const separators=Array.from(target.children).filter(e=>slotFillerInspector&&e.matches('hr.MuiDivider-root')&&!e.childElementCount&&safe(e)&&paintValue(e,'backgroundColor')==='rgba(0, 0, 0, 0.12)');
          separators.forEach(e=>slot(e,'divider'));
          const options=Array.from(target.children).filter(e=>!separators.includes(e));
          if(!options.length||options.some(e=>!e.matches('[role="option"]')||!safe(e)))rejected.add(family);
          options.forEach(e=>{
            // The highlighted option of the unified design takes a pale accent fill.
            if(!surface(e,'overlay',[...LIGHT,TRANSPARENT,'rgb(245, 245, 246)','rgba(0, 0, 0, 0.04)','rgb(210, 231, 254)','rgb(236, 245, 254)']))rejected.add(family);
            slot(e,'option');text(e);componentText(e);
            const label=unique(e,':scope > div');
            const providerIcon=newLlmInspector&&(trigger.id==='selectFielProvider'||trigger.querySelector('#selectFielProvider'))&&label?.childElementCount===1&&
              unique(label,':scope > .MuiListItemIcon-root > div:only-child > :is(img,svg.MuiSvgIcon-root):only-child');
            const modelSuffix=newLlmInspector&&(trigger.id==='selectFieldModel'||trigger.querySelector('#selectFieldModel'))&&label?.childElementCount===1&&unique(label,':scope > span');
            const modelWarning=modelSuffix&&unique(modelSuffix,':scope > [role="button"][data-test="WarningIconToolTip"][aria-label="Warning"]');
            const modelLabel=modelSuffix&&(!modelSuffix.childElementCount||modelSuffix.childElementCount===1&&modelWarning&&modelWarning.childElementCount===2&&
              unique(modelWarning,':scope > svg.MuiSvgIcon-root[data-test="WarningIcon"]')&&unique(modelWarning,':scope > span.sr-only'));
            if(modelLabel&&modelWarning)text(unique(modelWarning,':scope > span.sr-only'));
            // Flow Agent node: each agent choice is its name led by the agent's avatar image (the image stays native).
            const avatarIcon=flowRoute==='chart'&&label?.childElementCount===1&&unique(label,':scope > .MuiListItemIcon-root:only-child > img:only-child:not(:has(*))');
            if(e.childElementCount===1&&label&&(!label.childElementCount||providerIcon||modelLabel||avatarIcon)&&label.style.color==='inherit'&&
              label.style.display==='flex'&&label.style.alignItems==='center'&&label.style.width==='100%'&&
              paintValue(label,'backgroundColor')===TRANSPARENT&&getComputedStyle(label).backgroundImage==='none')text(label);
          });
        }
      }
      // The preview stays partial until chat/Insights and broader component states
      // and live execution/error combinations are accepted on the installed build.
      partial=true;
      }
    }
    // Unified-layout components inside old-style families carry no Mui classes. Map their text leaves and
    // icons, but only where the nearest opaque surface is one of ours; native opaque chips keep their ink.
    for(const [root,owner] of c26roots) {
      const prev=family;family=owner;
      if(c26Run)c26Run(root);
      const onDark=el=>{
        for(let p=el;p;p=p.parentElement) {
          if(slotted.has(p))return true;
          if(/^rgb\(/.test(paintValue(p,'backgroundColor'))||getComputedStyle(p).backgroundImage!=='none')return false;
        }
        return false;
      };
      for(const e of all(root,'*')) {
        // An interactive item whose native hover/selected/open state paints a light background gets the dark state tint.
        stateTint(e,onDark);
        if(texted.has(e))continue;
        if(e.tagName.toLowerCase()==='svg'){if(onDark(e))text(e,'icon');}
        else if(e.closest('svg'))continue;
        else if((e.matches('input,textarea')||Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length))&&onDark(e)) {
          if(paintValue(e,'color')==='rgb(227, 41, 38)')plan(e,'data-cg-text','error');else text(e);
        }
      }
      family=prev;
    }
    // Each element can have several paint slots; keep token ownership explicit.
    const combined=new Map();
    for(const [el,attr,value,owner] of plans) {
      if(!combined.has(el))combined.set(el,new Map());
      const map=combined.get(el);map.set(attr,{owner,value:attr==='data-cg-slot'?[...new Set([...(map.get(attr)?.value||'').split(' ').filter(Boolean),value])].join(' '):value});
    }
    // Atomic text/surface dependency guard. Unknown transparent text or input
    // cannot inherit a dark surface. Inspect node types/lengths, never contents.
    const failed=new Set(rejected),failedRoots=[],regionSites=new Map(),regionFamilies=new Set();
    const hasPaint=e=>combined.get(e)?.has('data-cg-slot');
    // Slots that recolour only an edge leave the native fill showing: they are not a painted surface.
    const LINE_ONLY=['c26-line','field-outline'];
    const fillPaint=e=>hasPaint(e)&&combined.get(e).get('data-cg-slot').value.split(' ').some(t=>!LINE_ONLY.includes(t));
    const textRange=doc.createRange();
    // Whether a boundary root sits on dark paint: the nearest ancestor with a fill is one we own (this pass or a kept family).
    const aboveDark=node=>{
      for(let p=node.parentElement;p;p=p.parentElement){
        const owned=(hasPaint(p)?combined.get(p).get('data-cg-slot').value:p.getAttribute('data-cg-slot')||'').split(' ').filter(t=>t&&!LINE_ONLY.includes(t));
        if(owned.length)return !owned.some(t=>/^native-/.test(t));
        if(paintValue(p,'backgroundColor')!==TRANSPARENT||getComputedStyle(p).backgroundImage!=='none')return false;
      }
      return false;
    };
    // A pale tint (Tailwind primary-25): opaque, every channel high, little chroma.
    const paleTint=bg=>{const v=rgbaOf(bg);return !!v&&v[3]===1&&Math.min(v[0],v[1],v[2])>=225&&Math.max(v[0],v[1],v[2])-Math.min(v[0],v[1],v[2])<=16;};
    const neutralLight=(bg,min)=>{const v=rgbaOf(bg);return !!v&&v[3]===1&&Math.min(v[0],v[1],v[2])>=min&&Math.max(v[0],v[1],v[2])-Math.min(v[0],v[1],v[2])<=12;};
    for(const [root,owner] of boundaries) {
      // Shared ancestry is immutable during this read-only pass. Resolve each
      // container once instead of walking it again for every text leaf.
      const ancestry=new WeakMap();
      const contextFor=node=>{
        if(ancestry.has(node))return ancestry.get(node);
        const parent=node!==root&&node.parentElement?contextFor(node.parentElement):{ink:false,island:false,opaque:true,dark:aboveDark(node)};
        const native=getComputedStyle(node),background=paintValue(node,'backgroundColor');
        // A barely visible tint (alpha up to .15) does not turn its text into a native-surface island.
        const faint=/\/ (0?\.\d+)\)$/.test(background)&&+/\/ (0?\.\d+)\)$/.exec(background)[1]<=0.15;
        const nativeSurface=node!==root&&!fillPaint(node)&&(background!==TRANSPARENT&&!faint||native.backgroundImage!=='none');
        const mat=combined.get(node)?.get('data-cg-slot')?.value.split(' ').includes('native-media-mat');
        // A surface we repaint (slotted, natively opaque) is the backdrop of everything inside it, even within a native island
        // (a dark tooltip's themed buttons). Its native-surface slots stay islands.
        const ownedSurface=fillPaint(node)&&!mat&&!combined.get(node).get('data-cg-slot').value.split(' ').includes('native-semantic-surface')&&background!==TRANSPARENT&&!faint&&native.backgroundImage==='none';
        const result=ownedSurface?{ink:parent.ink||!!combined.get(node)?.has('data-cg-text'),island:false,light:false,opaque:true,dark:true}:{ink:parent.ink||!!combined.get(node)?.has('data-cg-text'),island:parent.island||!!mat||nativeSurface,dark:parent.dark&&!nativeSurface&&!mat,
          light:fillPaint(node)||mat?false:nativeSurface?lightOpaque(background)&&native.backgroundImage==='none':parent.light,
          opaque:parent.opaque&&(!nativeSurface||/^rgb\(\d+, \d+, \d+\)$/.test(background))};
        ancestry.set(node,result);return result;
      };
      const candidates=[root,...root.querySelectorAll('*')];
      // A light neutral leaf surface no adapter named, sitting directly on owned dark paint, takes the matching dark slot:
      // a thin rail (slider or progress track), a text chip (code, count badge) or a plain button. Identified by shape, guarded by
      // its exact light neutral fill, with no image; its own ink must be one inkRole maps, otherwise it stays a native island.
      for(const e of candidates) {
        if(e===root||fillPaint(e)||e.matches('input,textarea,select')||e.closest('svg')||e.closest(PROTECTED)||islands.some(i=>i.contains(e))||!e.parentElement)continue;
        const bg=paintValue(e,'backgroundColor');
        const tint=(v=>!!v&&v[3]===1&&Math.max(v[0],v[1],v[2])>=225&&Math.min(v[0],v[1],v[2])>=150)(rgbaOf(bg));
        if(!(neutralLight(bg,200)||paleTint(bg)||tint)||getComputedStyle(e).backgroundImage!=='none'||!contextFor(e.parentElement).dark||!e.getClientRects().length)continue;
        const box=e.getBoundingClientRect(),own=Array.from(e.childNodes).some(n=>n.nodeType===3&&/\S/.test(n.nodeValue));
        const inked=t=>combined.get(t)?.has('data-cg-text')||!!inkRole(paintValue(t,'color'));
        let kind=null;
        if(!own&&e.childElementCount<=1&&[...e.children].every(c=>!!rgbaOf(paintValue(c,'backgroundColor')))&&Math.min(box.width,box.height)>0&&Math.min(box.width,box.height)<=8&&Math.max(box.width,box.height)>=24)kind='c26-sep';
        else if(neutralLight(bg,225)&&e.matches('span,code,kbd,mark,small')&&own&&box.height<=32&&[...e.children].every(c=>c.tagName.toLowerCase()==='svg')&&inked(e))kind='c26-badge';
        else if(neutralLight(bg,225)&&e.matches('button,[role="button"]')&&(!e.matches(':disabled,[aria-disabled="true"]')||bg==='rgb(255, 255, 255)')&&box.height<=48&&!e.querySelector('img,canvas,video,picture')&&
          [e,...e.querySelectorAll('*')].every(t=>t.closest('svg')||!Array.from(t.childNodes).some(n=>n.nodeType===3&&/\S/.test(n.nodeValue))||inked(t)))kind='secondary-button';
        if(kind&&!(kind==='c26-sep'&&paleTint(bg))&&!neutralLight(bg,200))kind=null;
        // A pale tinted tile, callout or avatar (primary-25..200, warning and success tints), or a selected table header row.
        if(!kind) {
          const v=rgbaOf(bg),hi=v&&Math.max(v[0],v[1],v[2]),lo=v&&Math.min(v[0],v[1],v[2]);
          const leaves=[e,...e.querySelectorAll('*')].filter(t=>!t.closest('svg')&&Array.from(t.childNodes).some(n=>n.nodeType===3&&/\S/.test(n.nodeValue)));
          const glyphs=[...e.querySelectorAll('svg')].filter(g=>!g.parentElement.closest('svg'));
          if(v&&v[3]===1&&hi>=225&&lo>=150&&Math.min(box.width,box.height)>8&&box.width*box.height<=200000&&glyphs.every(g=>!!inkRole(paintValue(g,'color')))&&!e.querySelector('img,canvas,video,picture,iframe')&&leaves.every(inked)&&
            ![...e.querySelectorAll('*')].some(t=>getComputedStyle(t).backgroundImage!=='none')) {
            const d=hi-lo,h=d?(60*(hi===v[0]?(v[1]-v[2])/d:hi===v[1]?(v[2]-v[0])/d+2:(v[0]-v[1])/d+4)+360)%360:0;
            if(d<=12)kind=e.matches('thead,tr,th,[role="row"],[role="columnheader"]')?'c26-head':null;
            else kind=h<15||h>=345?'c26-tile-err':h<70?'c26-badge-warn':h<165?'c26-badge-ok':'c26-badge';
            // Its glyphs were drawn for the pale fill: each takes the theme role of its own colour.
            if(kind)for(const g of glyphs){const r=inkRole(paintValue(g,'color'));if(r!=='keep'&&!combined.get(g)?.has('data-cg-text')){if(!combined.has(g))combined.set(g,new Map());combined.get(g).set('data-cg-text',{owner,value:['text','secondary','muted'].includes(r)?'icon':r});}}
          }
        }
        if(kind){if(!combined.has(e))combined.set(e,new Map());const prior=combined.get(e).get('data-cg-slot');combined.get(e).set('data-cg-slot',{owner:prior?.owner||owner,value:[...new Set([...(prior?.value||'').split(' ').filter(Boolean),kind])].join(' ')});}
      }
      for(const e of candidates) {
        if(failedRoots.some(([r,o])=>o===owner&&r.contains(e)))continue;
        // An outline icon on owned dark paint with a neutral dark native colour takes the icon ink (select arrows, adornments).
        if(e.tagName.toLowerCase()==='svg'&&!e.parentElement?.closest('svg')) {
          if(!combined.get(e)?.has('data-cg-text')&&!e.closest(PROTECTED)&&!islands.some(i=>i.contains(e))&&!e.style.getPropertyPriority('color')&&e.getClientRects().length) {
            const ctx=contextFor(e);
            if(ctx.dark&&!ctx.island&&(!ctx.ink||paintValue(e,'color')!==paintValue(e.parentElement,'color'))&&['text','secondary','muted'].includes(inkRole(paintValue(e,'color')))){if(!combined.has(e))combined.set(e,new Map());combined.get(e).set('data-cg-text',{owner,value:'icon'});}
          }
          continue;
        }
        // Most descendants are structural wrappers or artwork. Avoid style and
        // layout reads for elements that cannot bear text or an input value.
        if(!e.matches('input,textarea')&&!Array.from(e.childNodes).some(n=>n.nodeType===3&&n.length))continue;
        // A disabled leaf (safe() excludes it from adapters) still gets its ink mapped, so it cannot sit dark on dark paint; it never refuses.
        const disabledOnly=!safe(e)&&!e.closest(PROTECTED)&&!islands.some(i=>i.contains(e));
        if(!safe(e)&&!disabledOnly||!e.getClientRects().length||(r=>r.width<=1&&r.height<=1)(e.getBoundingClientRect())&&['hidden','clip'].includes(getComputedStyle(e).overflowX)||e.matches('input[type="checkbox"],input[type="radio"],input[type="range"],input[type="hidden"]'))continue;
        if(e.matches('input.MuiSelect-nativeInput[aria-hidden="true"][tabindex="-1"]')&&paintValue(e,'opacity')==='0'&&getComputedStyle(e).pointerEvents==='none')continue;
        // A lazily mounted module keeps its loading shell invisible and inert until it is ready.
        const parked=e.closest('[inert][aria-hidden="true"]');
        if(parked&&parked!==root&&root.contains(parked)&&getComputedStyle(parked).opacity==='0')continue;
        const ownText=Array.from(e.childNodes).some(n=>{
          if(n.nodeType!==3||!n.length)return false;
          // Formatted CMS HTML contains collapsed indentation. Measure whether
          // the text node has a rendered box without reading its contents.
          textRange.selectNodeContents(n);
          return Array.from(textRange.getClientRects()).some(r=>r.width>0&&r.height>0);
        });
        if(!ownText&&!e.matches('input,textarea'))continue;
        const paint=combined.get(e),slots=paint?.get('data-cg-slot')?.value.split(' ')||[];
        // Only explicitly qualified leaves own new ink. Equal native computed
        // colours do not establish CSS inheritance, including stylesheet ink.
        let mappedInk=paint?.has('data-cg-text')||slots.some(s=>['agent-option-label','dashboard-option-label'].includes(s))&&combined.get(e.parentElement)?.has('data-cg-text');
        const mappedFill=slots.includes('dashboard-tick')&&e.matches('text,tspan')&&!e.style.getPropertyPriority('fill');
        // Gradient text (transparent ink, gradient clipped to the glyphs) is inked by its gradient, which reads on dark.
        const gradientInk=paintValue(e,'color')==='rgba(0, 0, 0, 0)'&&[getComputedStyle(e).backgroundClip,getComputedStyle(e).webkitBackgroundClip].includes('text')&&/^(linear|radial|conic)-gradient\(/.test(getComputedStyle(e).backgroundImage);
        let covered=['rgb(255, 255, 255)','rgb(245, 249, 254)'].includes(paintValue(e,'color'))||mappedInk&&!e.style.getPropertyPriority('color')||mappedFill||gradientInk;
        const context=contextFor(e);
        // Gradient-clipped text carries its own ink on any backdrop.
        if(context.island&&!gradientInk)covered=context.opaque&&!mappedInk&&!context.ink&&!mappedFill;
        // A leaf on owned paint whose native ink already reads on dark keeps it; a neutral dark ink gets its text role.
        // Only saturated or unparseable ink still refuses the family.
        // A dark-inked leaf on an opaque native island under themed ink is pinned to native dark so the theme ink cannot reach it.
        if(!covered&&context.island&&context.opaque&&context.light&&(context.ink||mappedInk)&&!mappedFill&&!e.style.getPropertyPriority('color')&&['text','secondary','muted'].includes(inkRole(paintValue(e,'color')))){if(!combined.has(e))combined.set(e,new Map());combined.get(e).set('data-cg-text',{owner,value:'native-dark'});covered=true;}
        if(!covered&&!context.island&&!mappedInk&&!e.style.getPropertyPriority('color')) {
          // A pseudo-element backdrop (before:bg-white) between the leaf and owned paint is a native surface the context walk cannot see.
          let backdrop=false;
          for(let p=e;p&&!hasPaint(p)&&!backdrop;p=p===root?null:p.parentElement)for(const pseudo of ['::before','::after']){const ps=getComputedStyle(p,pseudo);if(ps.content!=='none'&&(paintValue(p,'backgroundColor',pseudo)!==TRANSPARENT||ps.backgroundImage!=='none'))backdrop=true;}
          const role=backdrop?null:inkRole(paintValue(e,'color'));
          if(role){if(role!=='keep'){if(!combined.has(e))combined.set(e,new Map());combined.get(e).set('data-cg-text',{owner,value:role});}covered=true;}
        }
        if(!covered&&disabledOnly)continue;
        if(!covered) {
          // Region-scoped refusal. The nearest painted ancestor (up to the boundary root) whose own native fill is opaque light,
          // with no themed ink above it, goes back to native as a whole: its native light fill and native ink read on their own,
          // and the rest of the family keeps its paint. A portal root outside the app qualifies the same way. Only when no such
          // region exists does the family refuse. Either way a settled retry rechecks it.
          const inkAbove=n=>{for(let p=n.parentElement;p;p=p.parentElement)if(combined.get(p)?.has('data-cg-text')||p.hasAttribute('data-cg-text'))return true;return false;};
          const nativeLight=n=>lightOpaque(paintValue(n,'backgroundColor'))&&getComputedStyle(n).backgroundImage==='none';
          let region=null;
          for(let p=e;p&&!region;p=p===root?null:p.parentElement)if(p!==doc.body&&p!==doc.documentElement&&(fillPaint(p)||p===root&&!doc.getElementById('app-container')?.contains(root))&&nativeLight(p)&&!inkAbove(p))region=p;
          if(region){failedRoots.push([region,owner]);regionFamilies.add(owner);partial=true;if(diagnostics&&!regionSites.has(owner))regionSites.set(owner,'region:'+region.tagName.toLowerCase()+(region.id?'#'+region.id:''));continue;}
          if(diagnostics&&!refusalSites.has(owner))refusalSites.set(owner,'text:'+e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+'.'+[...e.classList].filter(c=>!/^jss/.test(c)).slice(0,3).join('.')+' c='+paintValue(e,'color')+' in='+(e.closest('[data-slot]')?.getAttribute('data-slot')||e.parentElement?.tagName.toLowerCase()||''));
          failed.add(owner);break;
        }
      }
    }
    for(const [el,attrs] of combined) for(const [name,{value,owner}] of attrs) {
      if(name==='data-cg-slot'&&['background','background-color','background-image','box-shadow'].some(p=>el.style.getPropertyPriority(p))){if(diagnostics&&!refusalSites.has(owner))refusalSites.set(owner,'inline-paint:'+el.tagName.toLowerCase()+(el.id?'#'+el.id:''));failed.add(owner);}
    }
    // Plans inside a boundary left native are dropped for its owner.
    for(const [el,attrs] of combined)for(const [name,{owner}] of [...attrs])if(failedRoots.some(([r,o])=>o===owner&&r.contains(el)))attrs.delete(name);
    // Read transitions before any marker/style writes to avoid layout thrashing.
    const transitions=new Map();
    for(const [el,attrs] of combined)if([...attrs.values()].some(({owner})=>!failed.has(owner))) {
      const style=getComputedStyle(el);transitions.set(el,{transition:style.transition,transitionDuration:style.transitionDuration,transitionProperty:style.transitionProperty});
    }
    let committed=0;
    for(const [el,attrs] of combined) for(const [name,{value,owner}] of attrs)if(!failed.has(owner)){own(el,name,value,owner,transitions.get(el));committed++;}
    for(const [portal,link] of pendingAuditTooltipLinks)if(!failed.has(link.family||'admin'))auditTooltipLinks.set(portal,link);
    if(!failed.has('agents'))for(const [portal,link] of pendingAgentTooltipLinks)agentTooltipLinks.set(portal,link);
    return {applied:committed>0,partial:partial||failed.size>0,failedFamilies:[...failed],refusalSites:Object.fromEntries(refusalSites),regionSites:Object.fromEntries(regionSites),regionFamilies:[...regionFamilies],regionRoots:failedRoots,retryFamilies:[...retryFamilies]};
  }
  globalThis.CogGraphiteAdapters=Object.freeze({qualify});
})();


