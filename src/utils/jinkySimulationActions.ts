export interface JinkySimulationActionProposal {
  actionId: string;
  arguments: Record<string, unknown>;
}

export function parseJinkySimulationActionProposal(content: string): JinkySimulationActionProposal | null {
  const match = content.match(/```jinky-action\s*\r?\n([\s\S]*?)\r?\n```/i);
  if (!match) return null;
  const source = match[1].trim();
  if (!source || source.length > 4000) return null;
  try {
    const value: unknown = JSON.parse(source);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const proposal = value as { actionId?: unknown; arguments?: unknown };
    if (typeof proposal.actionId !== 'string' || !/^[a-z][a-z0-9._-]{0,63}$/.test(proposal.actionId)) return null;
    if (!proposal.arguments || typeof proposal.arguments !== 'object' || Array.isArray(proposal.arguments)) return null;
    const serialized = JSON.stringify(proposal.arguments);
    if (!serialized || serialized.length > 4000) return null;
    return { actionId: proposal.actionId, arguments: JSON.parse(serialized) as Record<string, unknown> };
  } catch {
    return null;
  }
}
