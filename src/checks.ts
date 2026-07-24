import fs from 'node:fs';
import path from 'node:path';
import { ChangedFile } from './diff.js';
import { ReviewFinding } from './contracts.js';
const f = (x: Partial<ReviewFinding>): ReviewFinding => ({
  id: `det-${Math.random().toString(36).slice(2, 9)}`,
  reviewer: x.reviewer ?? 'deterministic',
  category: x.category!,
  severity: x.severity ?? 'medium',
  confidence: x.confidence ?? 'medium',
  title: x.title!,
  description: x.description!,
  file: x.file!,
  startLine: x.startLine,
  evidence: x.evidence!,
  impact: x.impact!,
  recommendation: x.recommendation!,
  deterministic: true,
  ruleId: x.ruleId,
});
export function checks(files: ChangedFile[], diff: string): ReviewFinding[] {
  const out: ReviewFinding[] = [];
  for (const file of files) {
    if (
      /\.(ts|js|tsx|jsx|py|go|java)$/.test(file.path) &&
      !files.some(
        (x) =>
          /test|spec/.test(x.path) &&
          x.path.includes(path.basename(file.path).split('.')[0]),
      )
    )
      out.push(
        f({
          reviewer: 'test-presence',
          category: 'testing',
          severity: 'low',
          confidence: 'low',
          title: 'Changed source has no corresponding test change',
          description:
            'The changed source file has no nearby corresponding test in this diff.',
          file: file.path,
          startLine: file.lines[0],
          evidence: `Changed file ${file.path}; no matching test file was changed.`,
          impact: 'A behavioral regression may pass unnoticed.',
          recommendation:
            'Consider adding a focused behavioral or failure-path test if this change alters behavior.',
        }),
      );
    if (
      /^(src\/(domain|core)\/)/.test(file.path) &&
      /(infrastructure|infra)/.test(diff) &&
      /from ['"].*(infrastructure|infra)/.test(diff)
    )
      out.push(
        f({
          reviewer: 'architecture-rule',
          category: 'architecture',
          severity: 'high',
          confidence: 'high',
          title: 'Core code imports infrastructure',
          description:
            'A core or domain module now depends directly on infrastructure code.',
          file: file.path,
          startLine: file.lines[0],
          evidence:
            diff
              .split('\n')
              .find(
                (x) => x.startsWith('+') && /infrastructure|infra/.test(x),
              ) ?? 'Added infrastructure import',
          impact:
            'The dependency direction couples domain behavior to deployment details.',
          recommendation:
            'Depend on an interface or application boundary and keep the implementation in infrastructure.',
          ruleId: 'core-no-infra',
        }),
      );
  }
  const secret =
    /^\+.*(AKIA[0-9A-Z]{16}|BEGIN (RSA|OPENSSH) PRIVATE KEY|password\s*[:=]|secret\s*[:=])/im.exec(
      diff,
    );
  if (secret)
    out.push(
      f({
        reviewer: 'secret-pattern',
        category: 'security',
        severity: 'high',
        confidence: 'medium',
        title: 'Possible secret added to the change',
        description:
          'An added line matches a credential or private-key pattern.',
        file: files[0]?.path ?? 'unknown',
        evidence: secret[0],
        impact: 'Credentials committed to source can be disclosed and abused.',
        recommendation:
          'Remove the value, rotate it if real, and use the repository secret mechanism.',
      }),
    );
  if (
    /^-.*(authorize|ownership|isOwner|owner)/im.test(diff) &&
    /^\+.*return/im.test(diff)
  )
    out.push(
      f({
        reviewer: 'authorization-check',
        category: 'security',
        severity: 'high',
        confidence: 'high',
        title: 'Ownership check removed',
        description:
          'The change removes an ownership or authorization guard before returning the resource.',
        file: files[0]?.path ?? 'unknown',
        startLine: files[0]?.lines[0],
        evidence:
          diff
            .split('\n')
            .find(
              (x) =>
                x.startsWith('-') &&
                /(authorize|ownership|isOwner|owner)/i.test(x),
            ) ?? 'Removed ownership guard',
        impact: 'A caller may access a resource they do not own.',
        recommendation:
          'Retain or replace the ownership check before returning the resource.',
        ruleId: 'ownership-required',
      }),
    );
  return out;
}
