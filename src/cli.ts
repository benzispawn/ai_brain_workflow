#!/usr/bin/env node
import path from 'node:path';
import fs from 'node:fs';
import { Command } from 'commander';
import { BrainLoader } from './loader.js';
import { CommandReviewProvider, OpenAIReviewProvider, run } from './review.js';
import { indexBrain } from './store.js';
import { loadDotEnv } from './env.js';
const root = process.cwd();
loadDotEnv(root);
const cli = new Command();
const severityRank: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};
cli.name('brain').description('Repository-local PR Review Brain MVP');
cli.command('validate').action(() => {
  new BrainLoader(path.join(root, 'brain')).resolveWorkflow();
  console.log('Brain validation passed.');
});
cli
  .command('index')
  .action(() => console.log(`Indexed brain at ${indexBrain(root)}`));
cli
  .command('history')
  .action(() =>
    console.log(
      'Execution history is available in brain/runtime/reports/*.json.',
    ),
  );
cli
  .command('show')
  .argument('<execution-id>')
  .action((id: string) => {
    const file = path.join(root, 'brain/runtime/reports', `${id}.json`);
    if (!fs.existsSync(file)) throw Error(`Execution not found: ${id}`);
    console.log(fs.readFileSync(file, 'utf8'));
  });
cli
  .command('inspect')
  .argument('<kind>')
  .argument('<id>')
  .action((kind, id) => {
    const b = new BrainLoader(path.join(root, 'brain'));
    const n = b.resolveWorkflow().nodes;
    const x = [...n.values()].find((v) => v.id === id);
    if (!x) throw Error(`Node not found: ${kind}/${id}`);
    console.log(JSON.stringify(x, null, 2));
  });
cli
  .command('review')
  .option('--base <ref>')
  .option('--head <ref>')
  .option('--diff <file>')
  .option('--staged')
  .option('--provider <name>', 'fake', 'fake')
  .option('--model <model>', 'OpenAI model override')
  .option('--command <command>', 'external provider command')
  .option(
    '--timeout <milliseconds>',
    'provider timeout in milliseconds',
    '120000',
  )
  .option('--max-output <bytes>', 'provider output limit in bytes', '524288')
  .option('--fail-on <severity>', 'high')
  .action(async (o: any) => {
    const input = o.diff
      ? { mode: 'diff-file', diff: o.diff }
      : ({
          mode: o.staged ? 'staged' : 'git-range',
          base: o.base ?? 'main',
          head: o.head ?? 'HEAD',
        } as any);
    if (o.provider === 'command' && !o.command)
      throw new Error('--command is required with --provider command');
    if (
      o.provider !== 'fake' &&
      o.provider !== 'command' &&
      o.provider !== 'openai'
    )
      throw new Error(`Unknown provider: ${o.provider}`);
    const provider =
      o.provider === 'command'
        ? new CommandReviewProvider({
            command: o.command,
            timeoutMs: Number(o.timeout),
            maxOutputBytes: Number(o.maxOutput),
          })
        : o.provider === 'openai'
          ? new OpenAIReviewProvider({
              model: o.model,
              timeoutMs: Number(o.timeout),
            })
          : undefined;
    const x = await run(root, input, provider);
    console.log(
      `JSON report: ${x.json}\nMarkdown report: ${x.md}\nFindings: ${x.report.summary.total}`,
    );
    if (
      o.failOn !== 'never' &&
      x.report.findings.some(
        (f: any) => severityRank[f.severity] >= severityRank[o.failOn],
      )
    )
      process.exitCode = 2;
  });
cli.parseAsync().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
});
