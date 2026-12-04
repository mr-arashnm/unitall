// Conservative first-pass assessment; independent review remains mandatory.
const normal = p => String(p || '').replaceAll('\\', '/').toLowerCase();
const codePath = p => /(\.java|\.go|\.py|\.tsx?|\.jsx?|\.mjs|\.cjs|\.kt|\.sql)$/.test(p) && !/(\.md|\.txt|\.snap|\.test\.|\.spec\.|_test\.|(^|\/)(test|tests|__tests__)\/)/.test(p);
const isTest = p => /(^|\/)(test|tests|__tests__)\/|(_test\.|\.test\.|\.spec\.)/.test(p);
const isDocs = p => /(^|\/)(docs?\/|readme|agents\.md|changelog|license)/.test(p) || /\.mdx?$/.test(p);
const isInfra = p => /(^|\/)(\.github\/workflows\/|infra\/|terraform\/|k8s\/|helm\/|deploy\/|docker-compose)/.test(p) || /(dockerfile|\.tf$|\.ya?ml$)/.test(p);
const isContract = p => /(^|\/)(openapi|proto|contracts?|api)\/|\.proto$|openapi\.|schema\.json$/.test(p);
const isMigration = p => /(^|\/)(migration|migrations|db\/migration|database\/migration)\/|(^|\/)(v[0-9]+__[^/]*\.sql)$/.test(p);
const isCriticalCode = p => codePath(p) && /(^|\/)(auth|security|identity|permission|access|billing|payment|ledger|balance|finance|financial)(\/|[.-])/.test(p);
const isSensitiveInfra = p => /(^|\/)(\.github\/(workflows\/|scripts\/|codeowners$)|docs\/engineering\/review-risk-policy\.md$|infra\/|terraform\/|k8s\/|helm\/|deploy\/)/.test(p) || /(^|\/)(docker-compose|dockerfile)/.test(p);
const clamp = (n, max) => Math.max(0, Math.min(max, n));
export function scoreFiles(files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error('No changed files to score');
  if (files.length > 3000) throw new Error('Change set exceeds supported risk assessment limit');
  const paths = files.flatMap(f => f.previous_filename ? [normal(f.filename), normal(f.previous_filename)] : [normal(f.filename)]);
  const touchedCode = paths.some(codePath);
  const critical = paths.some(p => isCriticalCode(p) || isMigration(p) || isSensitiveInfra(p));
  const docsOnly = paths.every(isDocs);
  const changes = files.reduce((n, f) => n + (Number(f.additions) || 0) + (Number(f.deletions) || 0), 0);
  const sensitive = paths.some(p => /(password|credential|secret|token|private-key)/.test(p));
  const unknown = files.some(f => f.patch === undefined && !isDocs(normal(f.filename)));
  const factors = {
    financialSecurity: docsOnly ? 0 : (paths.some(isCriticalCode) ? 28 : sensitive ? 26 : touchedCode ? 7 : 0),
    architectureContract: docsOnly ? 2 : (paths.some(isContract) ? 22 : paths.some(p => /(^|\/)(pom\.xml|build\.gradle|go\.mod|package\.json)$/.test(p)) ? 17 : touchedCode ? 10 : 3),
    blastRadius: clamp((files.length > 15 ? 17 : files.length > 5 ? 11 : files.length > 2 ? 7 : 2) + (changes > 1500 ? 3 : changes > 500 ? 2 : 0), 20),
    uncertainty: docsOnly ? 2 : (unknown ? 15 : touchedCode && !paths.some(isTest) ? 10 : 5),
    operations: docsOnly ? 0 : (paths.some(isInfra) ? 10 : sensitive ? 8 : 2)
  };
  const raw = Object.values(factors).reduce((a,b) => a+b,0);
  const score = clamp(critical ? Math.max(raw,76) : raw,100);
  return {factors, raw, score, criticalFloorApplied: critical && raw < 76,
    route: score > 75 ? 'Human review' : 'AI review',
    changedFiles: files.length, changeLines: changes,
    warning: 'Heuristic only: independent reviewer must validate score and entire PR chain.'};
}
