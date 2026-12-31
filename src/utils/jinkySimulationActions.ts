export type JinkySimulationArgumentSchema = Record<string, unknown>;
export interface JinkySimulationActionProposal { actionId: string; arguments: Record<string, unknown>; }
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
const SUPPORTED_SCHEMA_TYPES = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']);

function isSafeArgumentSchemaDefinition(schema: unknown, depth = 0): schema is Record<string, unknown> {
  if (!isPlainRecord(schema) || depth > 6 || typeof schema.type !== 'string' || !SUPPORTED_SCHEMA_TYPES.has(schema.type)) return false;
  if (schema.description !== undefined && (typeof schema.description !== 'string' || schema.description.length > 120)) return false;
  if (schema.title !== undefined && (typeof schema.title !== 'string' || schema.title.length > 80)) return false;
  if (schema.enum !== undefined && (!Array.isArray(schema.enum) || schema.enum.length === 0 || schema.enum.length > 50 ||
    schema.enum.some(item => item !== null && typeof item !== 'string' && typeof item !== 'boolean' && !(typeof item === 'number' && Number.isFinite(item))))) return false;
  if (schema.type === 'number' || schema.type === 'integer') {
    if (schema.minimum !== undefined && (typeof schema.minimum !== 'number' || !Number.isFinite(schema.minimum))) return false;
    if (schema.maximum !== undefined && (typeof schema.maximum !== 'number' || !Number.isFinite(schema.maximum))) return false;
    if (typeof schema.minimum === 'number' && typeof schema.maximum === 'number' && schema.minimum > schema.maximum) return false;
  } else if (schema.minimum !== undefined || schema.maximum !== undefined) return false;
  if (schema.type === 'string') {
    if (schema.minLength !== undefined && (!Number.isInteger(schema.minLength) || (schema.minLength as number) < 0)) return false;
    if (schema.maxLength !== undefined && (!Number.isInteger(schema.maxLength) || (schema.maxLength as number) < 0)) return false;
    if (typeof schema.minLength === 'number' && typeof schema.maxLength === 'number' && schema.minLength > schema.maxLength) return false;
  } else if (schema.minLength !== undefined || schema.maxLength !== undefined) return false;
  if (schema.type === 'object') {
    const properties = schema.properties === undefined ? {} : schema.properties;
    if (!isPlainRecord(properties) || Object.keys(properties).length > 32) return false;
    for (const child of Object.values(properties)) if (!isSafeArgumentSchemaDefinition(child, depth + 1)) return false;
    if (schema.required !== undefined) {
      if (!Array.isArray(schema.required) || schema.required.length > 32 ||
        schema.required.some(key => typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(properties, key)) ||
        new Set(schema.required).size !== schema.required.length) return false;
    }
    if (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== 'boolean') return false;
    if (schema.items !== undefined) return false;
  } else {
    if (schema.properties !== undefined || schema.required !== undefined || schema.additionalProperties !== undefined) return false;
    if (schema.type === 'array') {
      if (schema.items !== undefined && !isSafeArgumentSchemaDefinition(schema.items, depth + 1)) return false;
    } else if (schema.items !== undefined) return false;
  }
  const allowed = new Set(['type', 'description', 'title', 'enum', 'minimum', 'maximum', 'minLength', 'maxLength', 'properties', 'required', 'additionalProperties', 'items']);
  return Object.keys(schema).every(key => allowed.has(key));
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
  if (!isSafeArgumentSchemaDefinition(schema) || schema.type !== 'object') return 'The registered argument schema is invalid or unsupported.';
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
      if (!isSafeArgumentSchemaDefinition(item.argumentSchema) || item.argumentSchema.type !== 'object') return { ok: false, error: 'Action argument schemas must use the supported JSON object schema format.' };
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
