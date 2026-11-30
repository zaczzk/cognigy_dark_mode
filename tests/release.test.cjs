const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),workflow=fs.readFileSync(path.join(root,'.github/workflows/release.yml'),'utf8').replace(/\r\n/g,'\n');
const version=JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'),'utf8')).version;
// The run block of the step that picks the release tag (id: version).
function tagScript() {
  const lines=workflow.split('\n'),at=lines.findIndex(l=>/^\s+id: version\s*$/.test(l));assert.ok(at>0,'release.yml has a step with id: version');
  const run=lines.findIndex((l,i)=>i>at&&/^\s+run: \|\s*$/.test(l)),indent=lines[run].search(/\S/),body=[];
  for(let i=run+1;i<lines.length&&(!lines[i].trim()||lines[i].search(/\S/)>indent);i++)body.push(lines[i]);
  return body.join('\n');
}
const hasBash=spawnSync('bash',['-c','exit 0']).status===0;
function choose(env) {
  const out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'cg-release-')),'output');fs.writeFileSync(out,'');
  const r=spawnSync('bash',['-c',tagScript()],{cwd:root,env:{...process.env,INPUT_TAG:'',REF_TYPE:'',REF_NAME:'',...env,GITHUB_OUTPUT:out},encoding:'utf8'});
  const outputs=Object.fromEntries(fs.readFileSync(out,'utf8').split('\n').filter(Boolean).map(l=>l.split('=')));
  return {status:r.status,tag:outputs.tag};
}
test('release tag step reads inputs only through env, never interpolated into the script',()=>{
  assert.doesNotMatch(tagScript(),/\$\{\{/);
  assert.doesNotMatch(workflow,/steps\.tag\.outputs/);
  assert.match(workflow,/tag_name: \$\{\{ steps\.version\.outputs\.tag \}\}/);
});
test('release tag is never the branch name and always matches the manifest version',{skip:!hasBash&&'bash not available'},()=>{
  // Manual run from a branch with no tag input: falls back to the manifest version.
  assert.deepEqual(choose({REF_TYPE:'branch',REF_NAME:'main'}),{status:0,tag:'v'+version});
  // Manual run with a typed tag: it must match the manifest.
  assert.deepEqual(choose({INPUT_TAG:'v'+version,REF_TYPE:'branch',REF_NAME:'main'}),{status:0,tag:'v'+version});
  assert.notEqual(choose({INPUT_TAG:'v0.0.1',REF_TYPE:'branch',REF_NAME:'main'}).status,0);
  // Tag push: the pushed tag must match the manifest.
  assert.deepEqual(choose({REF_TYPE:'tag',REF_NAME:'v'+version}),{status:0,tag:'v'+version});
  assert.notEqual(choose({REF_TYPE:'tag',REF_NAME:'v0.0.1'}).status,0);
});
const python=['python3','python'].find(p=>spawnSync(p,['--version']).status===0);
test('staging a release copies icons/ and fonts/ subfolder files and re-stages cleanly',{skip:!python&&'python not available'},()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cg-stage-')),ext=path.join(tmp,'releases','rc1','extension');
  fs.mkdirSync(path.join(tmp,'scripts'));fs.copyFileSync(path.join(root,'scripts','stage-chrome-development.py'),path.join(tmp,'scripts','stage-chrome-development.py'));
  const files={'manifest.json':'{}','icons/icon-16.png':'png','fonts/be-vietnam-pro-400.woff2':'font'};
  const receipt=(names)=>fs.writeFileSync(path.join(tmp,'releases','rc1','receipt.json'),JSON.stringify({identity:{label:'rc1'},files:names.map(n=>({path:n,sha256:require('node:crypto').createHash('sha256').update(files[n]??'').digest('hex')}))}));
  for(const [n,d] of Object.entries(files)){fs.mkdirSync(path.dirname(path.join(ext,n)),{recursive:true});fs.writeFileSync(path.join(ext,n),d);}
  const stage=()=>spawnSync(python,['-I',path.join(tmp,'scripts','stage-chrome-development.py'),'--release','rc1'],{encoding:'utf8'});
  receipt(Object.keys(files));
  for(const run of [1,2]){const r=stage();assert.equal(r.status,0,`stage run ${run}: ${r.stderr}`);}
  for(const [n,d] of Object.entries(files))assert.equal(fs.readFileSync(path.join(tmp,'chrome-development','extension',n),'utf8'),d);
  // Anything outside one known subfolder level stays refused.
  for(const bad of ['../manifest.json','icons/..','other/x.png','icons/a/b.png']){receipt(['manifest.json',bad]);assert.match(stage().stderr,/Unexpected release filename/,bad);}
});
