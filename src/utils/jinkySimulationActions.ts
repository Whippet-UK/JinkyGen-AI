export type JinkySimulationArgumentSchema = Record<string, unknown>;
export interface JinkySimulationActionProposal { actionId: string; arguments: Record<string, unknown>; }
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function validateSchemaValue(schema: unknown, value: unknown, path: string, depth: number): string | null {
  if (!isPlainRecord(schema) || depth > 6) return 'The registered argument schema is invalid or too deeply nested.';
  const type = schema.type;
  if (type !== undefined) {
    const valid = type === 'object' ? isPlainRecord(value) : type === 'array' ? Array.isArray(value)
      : type === 'string' ? typeof value === 'string' : type === 'number' ? typeof value === 'number' && Number.isFinite(value)
      : type === 'integer' ? typeof value === 'number' && Number.isInteger(value) : type === 'boolean' ? typeof value === 'boolean'
      : type === 'null' ? value === null : false;
    if (!valid) return path + ' must be ' + String(type) + '.';
  }
  if (Array.isArray(schema.enum) && !schema.enum.some(option => JSON.stringify(option) === JSON.stringify(value))) return path + ' must match one of the declared enum values.';
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) return path + ' must be at least ' + schema.minimum + '.';
    if (typeof schema.maximum === 'number' && value > schema.maximum) return path + ' must be at most ' + schema.maximum + '.';
  }
  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) return path + ' is shorter than the minimum length.';
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) return path + ' exceeds the maximum length.';
  }
  if (Array.isArray(value) && schema.items !== undefined) {
    for (let i = 0; i < value.length; i++) { const error = validateSchemaValue(schema.items, value[i], path + '[' + i + ']', depth + 1); if (error) return error; }
  }
  if (isPlainRecord(value) && type === 'object') {
    const properties = isPlainRecord(schema.properties) ? schema.properties : {};
    const required = Array.isArray(schema.required) ? schema.required.filter((item): item is string => typeof item === 'string') : [];
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(value, key)) return path + '.' + key + ' is required.';
    for (const [key, child] of Object.entries(value)) {
      if (!Object.prototype.hasOwnProperty.call(properties, key)) { if (schema.additionalProperties === false) return path + '.' + key + ' is not an allowed argument.'; continue; }
      const error = validateSchemaValue(properties[key], child, path + '.' + key, depth + 1); if (error) return error;
    }
  }
  return null;
}
export function validateJinkySimulationActionArguments(schema: JinkySimulationArgumentSchema | undefined, args: Record<string, unknown>): string | null {
  if (!schema) return null;
  if (!isPlainRecord(schema) || schema.type !== 'object') return 'The registered argument schema must describe an object.';
  return validateSchemaValue(schema, args, 'Arguments', 0);
}
export function parseJinkySimulationActionProposal(content: string): JinkySimulationActionProposal | null {
  const match = content.match(new RegExp('\\x60{3}jinky-action\\s*\\r?\\n([\\s\\S]*?)\\r?\\n\\x60{3}', 'i'));
  if (!match) return null;
  const source = match[1].trim();
  if (!source || source.length > 4000) return null;
  try {
    const value: unknown = JSON.parse(source);
    if (!isPlainRecord(value)) return null;
    const proposal = value as { actionId?: unknown; arguments?: unknown };
    if (typeof proposal.actionId !== 'string' || !/^[a-z][a-z0-9._-]{0,63}$/.test(proposal.actionId)) return null;
    if (!isPlainRecord(proposal.arguments)) return null;
    const serialized = JSON.stringify(proposal.arguments);
    if (!serialized || serialized.length > 4000) return null;
    return { actionId: proposal.actionId, arguments: JSON.parse(serialized) as Record<string, unknown> };
  } catch { return null; }
}

export interface JinkyRegisteredSimulationAction {
  id: string;
  description: string;
  argumentSchema?: JinkySimulationArgumentSchema;
}

export type JinkySimulationActionCatalogResult =
  | { ok: true; actions: JinkyRegisteredSimulationAction[] }
  | { ok: false; error: string };

export function sanitizeJinkySimulationActionCatalog(value: unknown): JinkySimulationActionCatalogResult {
  if (!Array.isArray(value)) return { ok: false, error: 'Simulation actions must be a list.' };
  if (value.length > 20) return { ok: false, error: 'A preview may register at most 20 actions.' };
  const actions: JinkyRegisteredSimulationAction[] = [];
  const ids = new Set<string>();
  for (const item of value) {
    if (!isPlainRecord(item)) return { ok: false, error: 'Each simulation action must be a JSON object.' };
    if (typeof item.id !== 'string' || !/^[a-z][a-z0-9._-]{0,63}$/.test(item.id)) return { ok: false, error: 'A simulation action has an invalid identifier.' };
    if (ids.has(item.id)) return { ok: false, error: 'Simulation action identifiers must be unique.' };
    if (typeof item.description !== 'string' || !item.description.trim() || item.description.trim().length > 120) return { ok: false, error: 'Simulation action descriptions must be 1–120 characters.' };
    ids.add(item.id);
    const action: JinkyRegisteredSimulationAction = { id: item.id, description: item.description.trim() };
    if (item.argumentSchema !== undefined) {
      if (!isPlainRecord(item.argumentSchema) || item.argumentSchema.type !== 'object') return { ok: false, error: 'Action argument schemas must describe a JSON object.' };
      try {
        const schemaJson = JSON.stringify(item.argumentSchema);
        if (typeof schemaJson !== 'string' || schemaJson.length > 2000) return { ok: false, error: 'Each action argument schema must be 2,000 characters or fewer.' };
        action.argumentSchema = JSON.parse(schemaJson) as JinkySimulationArgumentSchema;
      } catch {
        return { ok: false, error: 'An action argument schema is not valid JSON.' };
      }
    }
    actions.push(action);
  }
  const serialized = JSON.stringify(actions);
  if (serialized.length > 4000) return { ok: false, error: 'Registered simulation actions exceed the 4,000 character limit.' };
  return { ok: true, actions };
}
