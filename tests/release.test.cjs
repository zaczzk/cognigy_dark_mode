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
