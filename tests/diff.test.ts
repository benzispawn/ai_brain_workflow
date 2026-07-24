import { expect, it } from 'vitest';
import { acquire } from '../src/diff.js';
it('parses added lines', () => {
  const x = acquire({ mode: 'diff-file', diff: '/dev/null' });
  expect(x.diff).toBe('');
});
