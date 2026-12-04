import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const runGate = ({files, comments=[], reviews=[], aiLogin=''}) => {
  const folder=mkdtempSync(join(tmpdir(),'unitall-gate-'));
  try {
    const sha='a'.repeat(40);
    const event={pull_request:{number:7}};
    const fixture={
      pr:{number:7,state:'open',user:{login:'mr-arashnm'},head:{sha}},
      files, comments, reviews
    };
    writeFileSync(join(folder,'event.json'),JSON.stringify(event));
    writeFileSync(join(folder,'fixture.json'),JSON.stringify(fixture));
    writeFileSync(join(folder,'mock.mjs'),[
      "import {readFileSync} from 'node:fs';",
      "const x=JSON.parse(readFileSync(process.env.UNITALL_GATE_FIXTURE,'utf8'));",
      "globalThis.fetch=async url=>{",
      "let data;",
      "if(url.includes('/statuses/')) return {ok:true};",
      "if(url.includes('/pulls/7/files')) data=x.files;",
      "else if(url.includes('/pulls/7/reviews')) data=x.reviews;",
      "else if(url.includes('/issues/7/comments')) data=x.comments;",
      "else if(url.endsWith('/pulls/7')) data=x.pr;",
      "else throw new Error('Unexpected API call '+url);",
      "return {ok:true,json:async()=>data};",
      "};"
    ].join('\n'));
    const result=spawnSync(process.execPath,['--import',join(folder,'mock.mjs'),'.github/scripts/risk-gate.mjs'],{
      cwd:process.cwd(),encoding:'utf8',env:{...process.env,
        GITHUB_EVENT_PATH:join(folder,'event.json'),
        UNITALL_GATE_FIXTURE:join(folder,'fixture.json'),
        GITHUB_TOKEN:'fixture-token',GITHUB_REPOSITORY:'mr-arashnm/unitall',
        UNITALL_OWNER_LOGIN:'mr-arashnm',UNITALL_AI_REVIEWER_LOGIN:aiLogin
      }});
    return {status:result.status,output:result.stdout+result.stderr,sha};
  } finally {rmSync(folder,{recursive:true,force:true});}
};
const doc=[{filename:'docs/README.md',additions:2,deletions:0,patch:'@@'}];
const finance=[{filename:'backend/services/billing/ledger.go',additions:2,deletions:0,patch:'@@'}];
test('no reviewer identity blocks even a low score',()=>{
  const r=runGate({files:doc});assert.notEqual(r.status,0);assert.match(r.output,/independent AI reviewer is not configured/);
});
test('independent reviewer can attest the exact SHA',()=>{
  const r=runGate({files:doc,aiLogin:'unitall-review-bot',comments:[{user:{login:'unitall-review-bot'},body:'/unitall-ai-reviewed '+ 'a'.repeat(40)}]});
  assert.equal(r.status,0,r.output);
});
test('critical billing needs the owner even if AI attests',()=>{
  const r=runGate({files:finance,aiLogin:'unitall-review-bot',comments:[{user:{login:'unitall-review-bot'},body:'/unitall-ai-reviewed '+ 'a'.repeat(40)}]});
  assert.notEqual(r.status,0);assert.match(r.output,/Human approval required/);
});
test('owner SHA-bound approval unlocks the risk gate',()=>{
  const r=runGate({files:finance,comments:[{user:{login:'mr-arashnm'},body:'/unitall-approve '+ 'a'.repeat(40)}]});
  assert.equal(r.status,0,r.output);
});
test('old SHA attestation is rejected',()=>{
  const r=runGate({files:finance,comments:[{user:{login:'mr-arashnm'},body:'/unitall-approve '+ 'b'.repeat(40)}]});
  assert.notEqual(r.status,0);
});
