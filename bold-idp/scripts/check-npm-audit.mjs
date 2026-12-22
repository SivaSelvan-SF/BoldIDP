#!/usr/bin/env node
// Fails when a production dependency has a high or critical advisory that is not in security/npm-audit-allowlist.json,
// or when an allowlist entry has expired. Prints `npm_audit_findings=N`.
//
// Allowlist entry: { "advisory": "GHSA-...", "package": "zod", "reason": "...", "expires": "YYYY-MM-DD" }.
// An entry is a time-boxed decision to accept a known risk until the upgrade lands, never a permanent exception.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const allowPath = join(root, 'security', 'npm-audit-allowlist.json');
const allow = existsSync(allowPath) ? JSON.parse(readFileSync(allowPath, 'utf8')) : [];
const today = new Date().toISOString().slice(0, 10);

let raw;
try {
  raw = execFileSync('npm', ['audit', '--omit=dev', '--json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
} catch (error) {
  raw = error.stdout; // npm audit exits non-zero when it finds anything; the JSON is still on stdout
}
let report;
try {
  report = JSON.parse(raw);
} catch {
  console.log('npm audit did not return a report (no network access to the registry?). This is NOT RUN, not a pass.');
  console.log('npm_audit_findings=unknown');
  process.exit(2);
}

const findings = [];
for (const [pkg, vuln] of Object.entries(report.vulnerabilities ?? {})) {
  for (const via of vuln.via ?? []) {
    if (typeof via !== 'object' || !['high', 'critical'].includes(via.severity)) continue;
    const advisory = (via.url ?? '').split('/').pop();
    const entry = allow.find((a) => a.advisory === advisory);
    if (entry && entry.expires >= today) continue;
    findings.push(`${pkg}: ${via.severity} ${advisory} ${via.title}${entry ? ` (allowlist entry expired ${entry.expires})` : ''}`);
  }
}
for (const f of findings) console.log(f);
console.log(`npm_audit_findings=${findings.length}`);
if (findings.length) console.log('Upgrade the package (npm audit fix, or a planned major upgrade), or add a reviewed, dated entry to security/npm-audit-allowlist.json.');
process.exit(findings.length ? 1 : 0);
