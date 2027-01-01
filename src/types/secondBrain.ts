export type SecondBrainNodeType =
  | 'hub'
  | 'folder'
  | 'note'
  | 'code'
  | 'config'
  | 'data'
  | 'media'
  | 'other';

export type SecondBrainEdgeKind = 'contains' | 'wikilink' | 'import' | 'tag';

export interface SecondBrainNode {
  id: string;
  name: string;
  path: string;
  relativePath: string;
  type: SecondBrainNodeType;
  sizeBytes: number;
  modifiedAt: string;
  depth: number;
  parentId: string | null;
  degree: number;
  isFile: boolean;
  extension: string;
  tags?: string[];
  excerpt?: string;
}

export interface SecondBrainEdge {
  source: string;
  target: string;
  kind: SecondBrainEdgeKind;
}

export interface SecondBrainHubSummary {
  id: string;
  name: string;
  relativePath: string;
  degree: number;
  type: SecondBrainNodeType;
}

export interface SecondBrainRootPreset {
  id: string;
  label: string;
  path: string;
  available: boolean;
}

export interface SecondBrainGraph {
  rootPath: string;
  rootLabel: string;
  scannedAt: string;
  truncated: boolean;
  totalFilesSeen: number;
  nodes: SecondBrainNode[];
  edges: SecondBrainEdge[];
  typeCounts: Record<SecondBrainNodeType, number>;
  hubs: SecondBrainHubSummary[];
}

export interface SecondBrainFileContent {
  path: string;
  relativePath: string;
  name: string;
  sizeBytes: number;
  modifiedAt: string;
  extension: string;
  isText: boolean;
  truncated: boolean;
  content: string;
}

export interface SecondBrainDrive {
  label: string;
  path: string;
}

export interface SecondBrainBrowseEntry {
  name: string;
  path: string;
}

export interface SecondBrainBrowseResult {
  currentPath: string;
  parentPath: string | null;
  drives: SecondBrainDrive[];
  folders: SecondBrainBrowseEntry[];
}

