import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreFiles } from '../.github/scripts/risk-score.mjs';

const file = (filename, additions=3, deletions=1, patch='@@') => ({filename,additions,deletions,patch});
test('documentation is routed to AI', () => {
  const r=scoreFiles([file('docs/README.md')]);
  assert.ok(r.score<=75);
  assert.equal(r.route,'AI review');
});
test('billing source is always routed to human', () => {
  assert.ok(scoreFiles([file('backend-java/unitall-core/src/main/java/billing/Payment.java')]).score>=76);
});
test('authorization changes require human', () => {
  assert.ok(scoreFiles([file('backend-java/unitall-app/src/main/java/identity/Authorization.java')]).score>=76);
});
test('CI policy changes require human', () => {
  assert.ok(scoreFiles([file('.github/workflows/deploy.yml')]).score>=76);
});
test('database migration changes require human', () => {
  assert.ok(scoreFiles([file('backend-java/db/migration/V2__ledger.sql')]).score>=76);
});
test('routine frontend code can receive an AI route', () => {
  assert.ok(scoreFiles([file('frontend/src/components/Widget.tsx')]).score<=75);
});
test('missing patch increases uncertainty', () => {
  const r=scoreFiles([{filename:'frontend/src/widgets/a.ts',additions:1,deletions:0}]);
  assert.equal(r.factors.uncertainty,15);
});
test('empty diff fails closed', () => {
  assert.throws(()=>scoreFiles([]));
});
test('score stays within 0..100', () => {
  const r=scoreFiles(Array.from({length:100},(_,i)=>file('frontend/src/widgets/w'+i+'.tsx',100,50)));
  assert.ok(r.score>=0 && r.score<=100);
});
