import { describe, expect, it } from 'vitest';
import process from 'node:process';
import { CommandReviewProvider, OpenAIReviewProvider } from '../src/review.js';

const input = {
  taskId: 'review-security',
  diff: 'changed.ts',
  files: ['changed.ts'],
  prompt: 'Return evidence-supported findings.',
};
const finding = JSON.stringify({
  id: 'provider-1',
  reviewer: 'command',
  category: 'security',
  severity: 'low',
  confidence: 'high',
  title: 'Example provider finding',
  description: 'Example evidence-supported finding.',
  file: 'changed.ts',
  evidence: 'changed.ts changed',
  impact: 'Example impact.',
  recommendation: 'Review the change.',
});

describe('command review provider', () => {
  it('accepts structured JSON output', async () => {
    const encoded = Buffer.from(`[${finding}]`).toString('base64');
    const provider = new CommandReviewProvider({
      command: `${process.execPath} -e "process.stdout.write(Buffer.from('${encoded}','base64').toString())"`,
    });
    await expect(provider.review(input)).resolves.toHaveLength(1);
  });
  it('rejects malformed output', async () => {
    const provider = new CommandReviewProvider({
      command: `${process.execPath} -e "console.log('not-json')"`,
    });
    await expect(provider.review(input)).rejects.toThrow(
      'Malformed provider output',
    );
  });
  it('enforces timeouts', async () => {
    const provider = new CommandReviewProvider({
      command: `${process.execPath} -e "setTimeout(()=>{},1000)"`,
      timeoutMs: 20,
    });
    await expect(provider.review(input)).rejects.toThrow('timed out');
  });
});

describe('OpenAI review provider', () => {
  it('sends structured output configuration and validates the response', async () => {
    let request: any;
    const provider = new OpenAIReviewProvider({
      apiKey: 'test-key',
      model: 'test-model',
      fetchImpl: (async (_url, init) => {
        request = JSON.parse(String(init?.body));
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ output_text: '{"findings":[]}' }),
        } as Response;
      }) as typeof fetch,
    });
    await expect(provider.review(input)).resolves.toEqual([]);
    expect(request.model).toBe('test-model');
    expect(request.text.format.type).toBe('json_schema');
    expect(request.text.format.schema.type).toBe('object');
    expect(request.text.format.strict).toBe(true);
  });
  it('requires an API key', () => {
    expect(() => new OpenAIReviewProvider({ apiKey: '' })).toThrow(
      'OPENAI_API_KEY',
    );
  });
});
