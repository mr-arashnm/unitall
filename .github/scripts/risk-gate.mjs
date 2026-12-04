import { readFileSync, appendFileSync } from 'node:fs';
import { scoreFiles } from './risk-score.mjs';

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const token = process.env.GITHUB_TOKEN;
const [owner, repo] = String(process.env.GITHUB_REPOSITORY || '').split('/');
if (!token || !owner || !repo) throw new Error('Missing GitHub action environment');
const api = 'https://api.github.com/repos/' + owner + '/' + repo;
const req = async path => {
  const response = await fetch(api + path, {headers:{
    Authorization:'Bearer ' + token, Accept:'application/vnd.github+json',
    'X-GitHub-Api-Version':'2022-11-28'}});
  if (!response.ok) throw new Error('GitHub API ' + response.status + ': ' + path);
  return response.json();
};
async function pages(path) {
  const results=[];
  for (let i=1;i<=31;i++) {
    const items=await req(path + (path.includes('?')?'&':'?') + 'per_page=100&page=' + i);
    if (!Array.isArray(items)) throw new Error('Expected API list: ' + path);
    results.push(...items);
    if (items.length<100) return results;
  }
  throw new Error('Too many records: ' + path + '; fail closed');
}
let number;
if (event.pull_request?.number) number=event.pull_request.number;
else if (event.issue?.pull_request?.url) number=event.issue.number;
else { console.log('Event has no pull request; nothing to score.'); process.exit(0); }
const pr=await req('/pulls/' + number);
if (pr.state !== 'open') process.exit(0);
const files=await pages('/pulls/' + number + '/files');
const result=scoreFiles(files);
const sha=pr.head.sha;
const comments=await pages('/issues/' + number + '/comments');
const reviews=await pages('/pulls/' + number + '/reviews');
const ownerLogin=process.env.UNITALL_OWNER_LOGIN || 'mr-arashnm';
const aiReviewer=String(process.env.UNITALL_AI_REVIEWER_LOGIN || '').trim();
const explicitApproval=(login, keyword) => comments.some(c =>
  c.user?.login?.toLowerCase()===login.toLowerCase() &&
  String(c.body||'').trim()==='/' + keyword + ' ' + sha);
const validApproval=login => {
  const applicable=reviews.filter(r => r.user?.login?.toLowerCase()===login.toLowerCase() && r.commit_id===sha && ['APPROVED','CHANGES_REQUESTED','DISMISSED'].includes(r.state));
  applicable.sort((a,b)=>new Date(a.submitted_at||0)-new Date(b.submitted_at||0));
  return applicable.at(-1)?.state==='APPROVED';
};
// Owner may be the PR author, so GitHub cannot accept a self-approval review.
// A SHA-bound comment from the authenticated owner is the manual alternative.
const humanOk=validApproval(ownerLogin)||explicitApproval(ownerLogin,'unitall-approve');
const aiOk=Boolean(aiReviewer) && aiReviewer.toLowerCase()!==pr.user.login.toLowerCase() &&
  (validApproval(aiReviewer)||explicitApproval(aiReviewer,'unitall-ai-reviewed'));
const permitted=result.score>75?humanOk:aiOk;
const publishStatus=async () => {
  const state=permitted?'success':'failure';
  const response=await fetch(api+'/statuses/'+sha,{
    method:'POST',
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
      'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},
    body:JSON.stringify({state,context:'unitall/risk-review',
      description:('Risk '+result.score+'/100 — '+(permitted?'approved':'review required')).slice(0,140),
      target_url:'https://github.com/'+owner+'/'+repo+'/actions/runs/'+process.env.GITHUB_RUN_ID})
  });
  if(!response.ok) throw new Error('Could not publish PR-head commit status: '+response.status);
};
await publishStatus();
const rows=Object.entries(result.factors).map(([k,v])=>'| '+k+' | '+v+' |').join('\n');
const summary='## Unitall risk gate — PR #'+number+'\n\n'+
  '**Score '+result.score+'/100** · '+result.route+' · head `'+sha+'`\n\n'+
  '| Dimension | Points |\n| --- | ---: |\n'+rows+'\n\n'+
  'Raw: '+result.raw+'; critical floor: '+result.criticalFloorApplied+
  '; changed files: '+result.changedFiles+'.\n\n'+
  'Human approval on current SHA: '+humanOk+
  '; independent AI approval on current SHA: '+aiOk+'.\n\n'+
  '**Gate:** '+(permitted?'PASS':'BLOCKED')+' · '+result.warning+'\n\n'+
  'Passing this check does not replace build, security, Oracle, E2E or release gates.\n';
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
if (!permitted) {
  if(result.score>75) throw new Error('Human approval required: comment /unitall-approve '+sha+' from '+ownerLogin+' or approve the current commit');
  if (!aiReviewer) throw new Error('UNITALL_AI_REVIEWER_LOGIN variable is unset; independent AI reviewer is not configured');
  throw new Error('Independent AI review required on current commit '+sha+' from '+aiReviewer);
}
