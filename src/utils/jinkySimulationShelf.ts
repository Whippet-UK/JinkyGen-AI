export interface JinkySavedSimulation {
  id: string;
  title: string;
  html: string;
  kindLabel: string;
  characterCount: number;
  savedAt: string;
  runtimeState?: unknown;
  runtimeStateSavedAt?: string;
}

export const JINKY_SIMULATION_SHELF_KEY = 'panelforge.jinky.simulation-shelf.v1';
export const JINKY_SIMULATION_SHELF_LIMIT = 12;
export const JINKY_SIMULATION_HTML_LIMIT = 500_000;
export const JINKY_SIMULATION_SHELF_CHAR_LIMIT = 3_000_000;

export function loadJinkySimulationShelf(): JinkySavedSimulation[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(JINKY_SIMULATION_SHELF_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const items: JinkySavedSimulation[] = [];
    let totalChars = 0;
    for (const value of raw) {
      if (!value || typeof value !== 'object') continue;
      const item = value as Partial<JinkySavedSimulation>;
      if (typeof item.id !== 'string' || !item.id || typeof item.title !== 'string' ||
          typeof item.html !== 'string' || item.html.length === 0 || item.html.length > JINKY_SIMULATION_HTML_LIMIT ||
          typeof item.kindLabel !== 'string' || typeof item.savedAt !== 'string') continue;
      if (totalChars + item.html.length > JINKY_SIMULATION_SHELF_CHAR_LIMIT) continue;
      totalChars += item.html.length;
      let runtimeState: unknown;
      let runtimeStateSavedAt: string | undefined;
      if (item.runtimeState !== undefined) {
        try {
          const stateJson = JSON.stringify(item.runtimeState);
          if (typeof stateJson === 'string' && stateJson.length <= 12000) {
            runtimeState = JSON.parse(stateJson) as unknown;
            runtimeStateSavedAt = typeof item.runtimeStateSavedAt === 'string' ? item.runtimeStateSavedAt.slice(0, 64) : undefined;
          }
        } catch { /* Ignore invalid optional runtime state; retain the HTML artifact. */ }
      }
      items.push({
        id: item.id.slice(0, 120),
        title: item.title.slice(0, 120),
        html: item.html,
        kindLabel: item.kindLabel.slice(0, 80),
        characterCount: item.html.length,
        savedAt: item.savedAt.slice(0, 64),
        ...(runtimeState !== undefined ? { runtimeState, runtimeStateSavedAt } : {}),
      });
      if (items.length >= JINKY_SIMULATION_SHELF_LIMIT) break;
    }
    return items;
  } catch {
    return [];
  }
}

export function saveJinkySimulationShelfItem(
  current: JinkySavedSimulation[],
  item: JinkySavedSimulation,
): JinkySavedSimulation[] {
  if (!item.html.trim() || item.html.length > JINKY_SIMULATION_HTML_LIMIT) {
    throw new Error('This simulation is empty or exceeds the 500,000 character shelf limit.');
  }
  const next = [item, ...current.filter(existing => existing.id !== item.id)]
    .slice(0, JINKY_SIMULATION_SHELF_LIMIT);
  let totalChars = 0;
  for (const entry of next) {
    totalChars += entry.html.length;
    if (totalChars > JINKY_SIMULATION_SHELF_CHAR_LIMIT) {
      throw new Error('The simulation shelf is full. Remove an older simulation before saving another.');
    }
  }
  return next;
}

export function saveJinkySimulationRuntimeState(
  current: JinkySavedSimulation[],
  id: string,
  state: unknown,
  savedAt = new Date().toISOString(),
): JinkySavedSimulation[] {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(state);
  } catch {
    throw new Error('This simulation state cannot be saved as JSON.');
  }
  if (typeof serialized !== 'string' || serialized.length > 12000) {
    throw new Error('Simulation session state exceeds the 12,000 character limit.');
  }
  const safeState = JSON.parse(serialized) as unknown;
  let found = false;
  const next = current.map(item => {
    if (item.id !== id) return item;
    found = true;
    return { ...item, runtimeState: safeState, runtimeStateSavedAt: savedAt };
  });
  if (!found) throw new Error('Save this simulation to the shelf before saving its session state.');
  return next;
}

export function removeJinkySimulationShelfItem(
  current: JinkySavedSimulation[],
  id: string,
): JinkySavedSimulation[] {
  return current.filter(item => item.id !== id);
}

export function inferJinkySimulationTitle(html: string, fallback = 'Untitled simulation'): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match?.[1]?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return (title || fallback).slice(0, 120);
}
