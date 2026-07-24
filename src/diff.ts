import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
export type DiffInput = {
  mode: 'git-range' | 'diff-file' | 'staged';
  base?: string;
  head?: string;
  diff?: string;
};
export type ChangedFile = { path: string; status: string; lines: number[] };
export function acquire(input: DiffInput): {
  diff: string;
  files: ChangedFile[];
} {
  let text = input.diff ?? '';
  if (input.mode === 'diff-file') text = fs.readFileSync(input.diff!, 'utf8');
  if (input.mode === 'staged')
    text = execFileSync(
      'git',
      ['diff', '--cached', '--no-ext-diff', '--unified=3'],
      { encoding: 'utf8' },
    );
  if (input.mode === 'git-range')
    text = execFileSync(
      'git',
      ['diff', '--no-ext-diff', '--unified=3', input.base!, input.head!],
      { encoding: 'utf8' },
    );
  if (Buffer.byteLength(text) > 1024 * 1024)
    throw Error('Diff exceeds the 1 MiB MVP limit');
  const files: ChangedFile[] = [];
  let current: ChangedFile | undefined;
  for (const line of text.split('\n')) {
    const m = line.match(/^\+\+\+ b\/(.+)$/);
    if (m) {
      current = { path: m[1], status: 'modified', lines: [] };
      files.push(current);
    }
    const h = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (h && current) {
      const start = +h[1],
        count = +(h[2] ?? 1);
      for (let i = 0; i < count; i++) current.lines.push(start + i);
    }
  }
  return { diff: text, files };
}
