import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { BrainLoader } from '../src/loader.js';
const root = path.resolve('.');
describe('brain loader', () => {
  it('resolves workflow tasks', () => {
    const x = new BrainLoader(path.join(root, 'brain')).resolveWorkflow();
    expect(x.workflow.id).toBe('pull-request-review');
    expect(x.tasks.size).toBe(6);
  });
  it('rejects dependency cycles', () => {
    const loader = new BrainLoader(path.join(root, 'brain'));
    const task = {
      id: 'a',
      type: 'task',
      version: 1,
      description: 'a',
      inputs: [],
      prompt: { ref: 'x' },
      outputs: [],
    };
    expect(() =>
      loader.order(
        {
          id: 'x',
          type: 'workflow',
          version: 1,
          description: 'x',
          inputs: [],
          steps: [{ id: 'a', task: { ref: 'x' }, dependsOn: ['a'] }],
          outputs: [],
        } as any,
        new Map([['a', task]]),
      ),
    ).toThrow('cycle');
  });
});
