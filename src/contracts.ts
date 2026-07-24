import { z } from 'zod';

export const NodeType = z.enum([
  'workflow',
  'task',
  'prompt',
  'tool',
  'data',
  'evaluation',
]);
export const Ref = z
  .object({ ref: z.string().min(1), required: z.boolean().optional() })
  .strict();
export const BaseNode = z
  .object({
    id: z.string(),
    type: NodeType,
    version: z.number().int().positive(),
    title: z.string().optional(),
    description: z.string().min(1),
    tags: z.array(z.string()).optional(),
  })
  .strict();
export const Task = BaseNode.extend({
  type: z.literal('task'),
  inputs: z.array(z.string()),
  prompt: Ref,
  tools: z.array(Ref).optional(),
  data: z.array(Ref).optional(),
  evaluations: z.array(Ref).optional(),
  outputs: z.array(z.string()),
}).strict();
export const Workflow = BaseNode.extend({
  type: z.literal('workflow'),
  inputs: z.array(z.string()),
  steps: z.array(
    z
      .object({
        id: z.string(),
        task: Ref,
        dependsOn: z.array(z.string()).optional(),
        optional: z.boolean().optional(),
      })
      .strict(),
  ),
  outputs: z.array(z.string()),
}).strict();
export const Data = BaseNode.extend({
  type: z.literal('data'),
  rules: z
    .array(
      z
        .object({
          id: z.string(),
          from: z.array(z.string()),
          forbidden: z.array(z.string()),
        })
        .strict(),
    )
    .optional(),
}).strict();
export const Finding = z
  .object({
    id: z.string(),
    reviewer: z.string(),
    category: z.enum([
      'architecture',
      'testing',
      'security',
      'maintainability',
      'documentation',
    ]),
    severity: z.enum(['critical', 'high', 'medium', 'low']),
    confidence: z.enum(['high', 'medium', 'low']),
    title: z.string().min(1),
    description: z.string().min(1),
    file: z.string().min(1),
    startLine: z.number().int().positive().optional(),
    endLine: z.number().int().positive().optional(),
    evidence: z.string().min(1),
    impact: z.string().min(1),
    recommendation: z.string().min(1),
    ruleId: z.string().optional(),
    relatedFiles: z.array(z.string()).optional(),
    deterministic: z.boolean().optional(),
    contributingReviewers: z.array(z.string()).optional(),
  })
  .strict();
export type BrainNode = z.infer<typeof BaseNode>;
export type TaskNode = z.infer<typeof Task>;
export type WorkflowNode = z.infer<typeof Workflow>;
export type ReviewFinding = z.infer<typeof Finding>;
export type SelectedContextFile = {
  path: string;
  reason:
    | 'changed'
    | 'imported-by-change'
    | 'imports-change'
    | 'corresponding-test'
    | 'architecture-rule'
    | 'task-data-reference';
  content?: string;
  truncated: boolean;
};
