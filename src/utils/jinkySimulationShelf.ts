export interface JinkySavedSimulation {
  id: string;
  title: string;
  html: string;
  kindLabel: string;
  characterCount: number;
  savedAt: string;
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
      items.push({
        id: item.id.slice(0, 120),
        title: item.title.slice(0, 120),
        html: item.html,
        kindLabel: item.kindLabel.slice(0, 80),
        characterCount: item.html.length,
        savedAt: item.savedAt.slice(0, 64),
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

export function removeJinkySimulationShelfItem(
  current: JinkySavedSimulation[],
  id: string,
): JinkySavedSimulation[] {
  return current.filter(item => item.id !== id);
}

export function inferJinkySimulationTitle(html: string, fallback = 'Untitled simulation'): string {
  const match = html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i);
  const title = match?.[1]?.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim();
  return (title || fallback).slice(0, 120);
}
