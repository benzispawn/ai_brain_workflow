import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import {
  BaseNode,
  Task,
  Workflow,
  Data,
  BrainNode,
  TaskNode,
  WorkflowNode,
} from './contracts.js';
export class BrainLoader {
  constructor(public root: string) {}
  private files(dir = this.root): string[] {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((e) =>
        e.isDirectory()
          ? this.files(path.join(dir, e.name))
          : [path.join(dir, e.name)],
      )
      .filter((f) => /\.(yaml|yml|md)$/.test(f));
  }
  loadAll(): Map<string, BrainNode> {
    const out = new Map<string, BrainNode>();
    for (const file of this.files()) {
      const rel = path.relative(this.root, file);
      let raw: any;
      if (file.endsWith('.md'))
        raw = {
          id: rel.replace(/\.md$/, '').replaceAll('/', '-'),
          type: 'prompt',
          version: 1,
          description: fs.readFileSync(file, 'utf8'),
        };
      else raw = yaml.load(fs.readFileSync(file, 'utf8'));
      if (!raw || typeof raw !== 'object') continue;
      const n =
        raw.type === 'workflow'
          ? Workflow.parse(raw)
          : raw.type === 'task'
            ? Task.parse(raw)
            : raw.type === 'data'
              ? Data.parse(raw)
              : BaseNode.parse(raw);
      if (out.has(n.id)) throw Error(`Duplicate node ID: ${n.id}`);
      out.set(n.id, { ...n, path: rel } as any);
    }
    return out;
  }
  resolveWorkflow(id = 'pull-request-review'): {
    workflow: WorkflowNode;
    tasks: Map<string, TaskNode>;
    nodes: Map<string, BrainNode>;
  } {
    const nodes = this.loadAll();
    const workflow = [...nodes.values()].find(
      (n) => n.id === id && n.type === 'workflow',
    ) as WorkflowNode | undefined;
    if (!workflow) throw Error(`Missing workflow: ${id}`);
    const tasks = new Map<string, TaskNode>();
    for (const s of workflow.steps) {
      const ref = s.task.ref;
      if (
        path.posix.normalize(ref).startsWith('../') ||
        path.posix.isAbsolute(ref)
      )
        throw Error(`Invalid reference: ${ref}`);
      const n = [...nodes.values()].find((x) => (x as any).path === ref);
      if (!n || n.type !== 'task') {
        if (s.optional) continue;
        throw Error(`Missing or invalid task reference: ${ref}`);
      }
      const task = n as TaskNode;
      tasks.set(s.id, task);
      for (const r of [
        task.prompt,
        ...(task.tools ?? []),
        ...(task.data ?? []),
        ...(task.evaluations ?? []),
      ]) {
        if (
          path.posix.normalize(r.ref).startsWith('../') ||
          path.posix.isAbsolute(r.ref)
        )
          throw Error(`Invalid reference: ${r.ref}`);
        if (!this.files().some((f) => path.relative(this.root, f) === r.ref))
          throw Error(`Missing node reference: ${r.ref}`);
      }
    }
    this.order(workflow, tasks);
    return { workflow, tasks, nodes };
  }
  order(w: WorkflowNode, t: Map<string, TaskNode>): string[] {
    const seen = new Set<string>(),
      active = new Set<string>(),
      result: string[] = [];
    const visit = (id: string) => {
      if (active.has(id)) throw Error('Workflow dependency cycle detected');
      if (seen.has(id)) return;
      active.add(id);
      const s = w.steps.find((x) => x.id === id);
      for (const d of s?.dependsOn ?? [])
        if (!t.has(d) && !s?.optional) throw Error(`Missing dependency: ${d}`);
      for (const d of s?.dependsOn ?? []) visit(d);
      active.delete(id);
      seen.add(id);
      result.push(id);
    };
    w.steps.forEach((s) => visit(s.id));
    return result;
  }
}
