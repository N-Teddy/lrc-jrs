import { execFileSync, execSync } from 'node:child_process';

let auditOutput;
try {
  const options = { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 };
  auditOutput =
    process.platform === 'win32'
      ? execSync('pnpm.cmd audit --prod --json', options)
      : execFileSync('pnpm', ['audit', '--prod', '--json'], options);
} catch (error) {
  if (typeof error.stdout !== 'string' || error.stdout.length === 0) {
    throw error;
  }
  auditOutput = error.stdout;
}

const report = JSON.parse(auditOutput);
if (!report.metadata?.vulnerabilities || !report.advisories) {
  throw new Error('pnpm audit returned an incomplete report.');
}
const vulnerableServerAdvisories = Object.values(
  report.advisories ?? {},
).filter(
  (advisory) =>
    ['high', 'critical'].includes(advisory.severity) &&
    advisory.findings?.some((finding) =>
      finding.paths?.some((path) => path.startsWith('apps__server>')),
    ),
);

if (vulnerableServerAdvisories.length > 0) {
  console.error('High or critical production advisories affect @jrs/server:');
  for (const advisory of vulnerableServerAdvisories) {
    console.error(
      `- ${advisory.module_name}: ${advisory.title} (${advisory.url})`,
    );
  }
  process.exitCode = 1;
} else {
  console.log('No high or critical production advisories affect @jrs/server.');
}
