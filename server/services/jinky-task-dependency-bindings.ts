import type { JinkyTaskPlan } from './jinky-task-orchestrator.ts';

type JinkyTaskNode = JinkyTaskPlan['nodes'][number];

/**
 * Resolve bounded JSON references to successful direct-dependency outputs.
 * A marker is deliberately explicit: { jinkyRef: { nodeId, path } }.
 */
export function resolveJinkyTaskArgumentReferences(
  value: unknown,
  node: Pick<JinkyTaskNode, 'dependsOn'>,
  dependencyResults: ReadonlyMap<string, unknown>,
): unknown {
  if (Array.isArray(value)) return value.map(item => resolveJinkyTaskArgumentReferences(item, node, dependencyResults));
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, 'jinkyRef')) {
    if (Object.keys(record).length !== 1 || !record.jinkyRef || typeof record.jinkyRef !== 'object' || Array.isArray(record.jinkyRef)) {
      throw new Error('A Jinky dependency reference must be the only property in its marker object.');
    }
    const reference = record.jinkyRef as Record<string, unknown>;
    const nodeId = typeof reference.nodeId === 'string' ? reference.nodeId : '';
    const path = typeof reference.path === 'string' ? reference.path : '';
    if (Object.keys(reference).length !== 2 || !Object.prototype.hasOwnProperty.call(reference, 'nodeId') || !Object.prototype.hasOwnProperty.call(reference, 'path')) {
      throw new Error('A Jinky dependency reference must contain only nodeId and path.');
    }
    if (!nodeId || !node.dependsOn.includes(nodeId) || !path || path.length > 240 || !/^[A-Za-z0-9_-]+(?:\\.(?:[A-Za-z0-9_-]+)|\\[\\d{1,4}\\])*$/.test(path)) {
      throw new Error('A Jinky dependency reference must point to a declared direct dependency and a bounded result path.');
    }
    const segments = path.replace(/\\[(\\d{1,4})\\]/g, '.$1').split('.').filter(Boolean);
    if (!segments.length || segments.length > 12 || segments.some(segment =>
      !/^[A-Za-z0-9_-]{1,80}$/.test(segment) || ['__proto__', 'prototype', 'constructor'].includes(segment)
    )) {
      throw new Error('The Jinky dependency reference path is invalid or unsafe.');
    }
    let resolved: unknown = dependencyResults.get(nodeId);
    for (const segment of segments) {
      if (Array.isArray(resolved) && /^\\d+$/.test(segment)) {
        resolved = resolved[Number(segment)];
      } else if (resolved && typeof resolved === 'object' && Object.prototype.hasOwnProperty.call(resolved, segment)) {
        resolved = (resolved as Record<string, unknown>)[segment];
      } else {
        throw new Error(`The dependency result path "${path}" was not present in node "${nodeId}".`);
      }
    }
    if (resolved === undefined) throw new Error('The dependency reference resolved to no value.');
    try { return JSON.parse(JSON.stringify(resolved)); }
    catch { throw new Error('The referenced dependency result is not JSON-safe.'); }
  }
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('Unsafe key in task arguments.');
    output[key] = resolveJinkyTaskArgumentReferences(item, node, dependencyResults);
  }
  return output;
}

/** Validate every dependency marker before approval; execution resolves it again from completed node outputs. */
export function validateJinkyTaskDependencyReferences(plan: JinkyTaskPlan): string[] {
  const errors: string[] = [];
  const visit = (value: unknown, node: JinkyTaskNode) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, node);
      return;
    }
    if (!value || typeof value !== 'object') return;
    const record = value as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(record, 'jinkyRef')) {
      const reference = record.jinkyRef;
      if (Object.keys(record).length !== 1 || !reference || typeof reference !== 'object' || Array.isArray(reference)) {
        errors.push(`Node "${node.id}" has a malformed Jinky result reference.`);
        return;
      }
      const ref = reference as Record<string, unknown>;
      if (Object.keys(ref).length !== 2 || !Object.prototype.hasOwnProperty.call(ref, 'nodeId') || !Object.prototype.hasOwnProperty.call(ref, 'path')) {
        errors.push(`Node "${node.id}" has a malformed Jinky result reference.`);
        return;
      }
      const nodeId = typeof ref.nodeId === 'string' ? ref.nodeId : '';
      const path = typeof ref.path === 'string' ? ref.path : '';
      const segments = path.replace(/\\[(\\d{1,4})\\]/g, '.$1').split('.').filter(Boolean);
      if (!nodeId || !node.dependsOn.includes(nodeId) || !path || path.length > 240
        || !/^[A-Za-z0-9_-]+(?:\\.(?:[A-Za-z0-9_-]+)|\\[\\d{1,4}\\])*$/.test(path)
        || !segments.length || segments.length > 12
        || segments.some(segment => !/^[A-Za-z0-9_-]{1,80}$/.test(segment) || ['__proto__', 'prototype', 'constructor'].includes(segment))) {
        errors.push(`Node "${node.id}" must reference a safe result path from one of its declared direct dependencies.`);
      }
      return;
    }
    for (const [key, item] of Object.entries(record)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) {
        errors.push(`Node "${node.id}" contains an unsafe argument key.`);
        continue;
      }
      visit(item, node);
    }
  };
  for (const node of plan.nodes) if (node.inputs) visit(node.inputs, node);
  return errors.slice(0, 24);
}
