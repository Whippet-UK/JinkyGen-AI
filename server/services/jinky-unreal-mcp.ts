/**
 * Unreal Engine 5.9 MCP Bridge & Launcher service for Jinky.
 *
 * Security & trust boundaries:
 * - Local requests only (`isLocalRequest`).
 * - Loopback HTTP MCP endpoints ONLY via `validateLocalMcpEndpoint` (`127.0.0.1` / `localhost`).
 * - No shell execution: `spawn(..., args, { shell: false })`.
 * - Strict path validation for `.uproject` files and `UnrealEditor.exe` / install directory.
 * - Scaffolded starter project is strictly confined under `projectsBaseDir` using `path.resolve` + `path.sep`.
 * - Leaves `C:\Gina_AI`, `.gguf` models, and `llama-server.exe` strictly untouched.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { Express, Request } from 'express';
import {
  initializeMcpSession,
  postMcpJsonRpc,
  validateLocalMcpEndpoint,
} from './jinky-mcp-adapter.ts';
import { buildSyndicateGodotFiles, sanitizeSyndicatePipelineOptions } from './jinky-godot-syndicate.ts';
import { getExternalToolStatus } from './jinky-external-tools.ts';

export const DEFAULT_UNREAL_DIR = 'D:\\Epic Games\\UE_5.9';
export const DEFAULT_UNREAL_MCP_ENDPOINT = 'http://127.0.0.1:8000/mcp';
export const UNREAL_MCP_SERVER_NAME = 'Unreal Engine 5.9 MCP';
export const UNREAL_PROBE_TIMEOUT_MS = 2500;

const SAFE_PROJECT_SLUG_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const WINDOWS_ABS_RE = /^[a-zA-Z]:[\\/]/;

export interface UnrealMcpConfig {
  schemaVersion: 1;
  unrealDir: string;
  mcpEndpoint: string;
  projectPath: string;
  updatedAt: string | null;
}

export interface UnrealMcpProbeResult {
  reachable: boolean;
  health: 'online' | 'offline' | 'error';
  endpoint: string;
  toolCount: number;
  tools: string[];
  error: string | null;
  checkedAt: string;
}

export interface UnrealMcpStarterStep {
  step: number;
  title: string;
  prompt: string;
}

export interface JinkyUnrealMcpDeps {
  isLocalRequest: (req: Request) => boolean;
  storageDir?: string;
  projectsBaseDir?: string;
}

export function isAbsoluteCrossPlatformPath(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('-') || trimmed.includes('\0') || /[\r\n]/.test(trimmed)) return false;
  return path.isAbsolute(trimmed) || WINDOWS_ABS_RE.test(trimmed);
}

export function resolveUnrealEditorExeFromDir(installDirOrExe: string): string | null {
  const trimmed = installDirOrExe.trim();
  if (!isAbsoluteCrossPlatformPath(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  if (lower.endsWith('unrealeditor.exe') || lower.endsWith('/unrealeditor')) {
    return trimmed;
  }
  const useWin = WINDOWS_ABS_RE.test(trimmed) || trimmed.includes('\\');
  if (useWin) {
    const clean = trimmed.replace(/[\\/]+$/, '');
    return `${clean}\\Engine\\Binaries\\Win64\\UnrealEditor.exe`;
  }
  return path.join(trimmed, 'Engine', 'Binaries', 'Linux', 'UnrealEditor');
}

export function validateUnrealInstallDir(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, 320);
  if (!isAbsoluteCrossPlatformPath(trimmed)) return null;
  return trimmed.replace(/[\\/]+$/, '');
}

export function validateUnrealProjectPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, 360);
  if (!trimmed) return '';
  if (!isAbsoluteCrossPlatformPath(trimmed)) return null;
  if (!trimmed.toLowerCase().endsWith('.uproject')) return null;
  return trimmed;
}

export function buildCouchToCartelUprojectJson(): string {
  return JSON.stringify(
    {
      FileVersion: 3,
      EngineAssociation: '5.9',
      Category: '',
      Description: 'Couch to Cartel — stylized diorama syndicate RPG built with Unreal Engine 5.9 MCP and Jinky.',
      Plugins: [
        {
          Name: 'ModelContextProtocol',
          Enabled: true,
        },
        {
          Name: 'ModelingToolsEditorMode',
          Enabled: true,
          TargetAllowList: ['Editor'],
        },
      ],
    },
    null,
    2,
  );
}

export function buildUnrealMcpStarterPrompts(): UnrealMcpStarterStep[] {
  return [
    {
      step: 1,
      title: 'Verify MCP tools',
      prompt: 'List the available Unreal Engine 5.9 MCP toolsets and confirm FabToolset and actor spawning are ready.',
    },
    {
      step: 2,
      title: 'Find free Stage 1 props on Fab',
      prompt: 'Search Fab for FREE stylized interior props: worn plaid sofa, pizza box, corner lamp, brick wall, wood floor, and rusty sedan.',
    },
    {
      step: 3,
      title: 'Build Stage 1 cutaway diorama',
      prompt: 'Create a warm cutaway room level called L_Stage1_Couch with dark slate backdrop, wood floor, two cutaway plaster walls, window, sofa, coffee table, lamp, and warm Lumen bounce lighting.',
    },
    {
      step: 4,
      title: 'Find free Stage 5 mansion props on Fab',
      prompt: 'Search Fab for FREE modern villa architecture, palm trees, swimming pool water material, luxury coupe, and helicopter.',
    },
    {
      step: 5,
      title: 'Build dark-slate HUD Widget Blueprint',
      prompt: 'Create WBP_C2C_HUD with top DIRTY CASH (green), CLEAN CASH (gold), segmented 8-bar HEAT LEVEL, PROPERTIES/RECRUITS/ROUTES/TURF WARS buttons, and bottom-left crew portrait cards.',
    },
  ];
}

function defaultConfig(): UnrealMcpConfig {
  return {
    schemaVersion: 1,
    unrealDir: process.env.UNREAL_PATH?.trim() || DEFAULT_UNREAL_DIR,
    mcpEndpoint: DEFAULT_UNREAL_MCP_ENDPOINT,
    projectPath: '',
    updatedAt: null,
  };
}

async function loadUnrealConfig(configPath: string): Promise<UnrealMcpConfig> {
  try {
    const raw = await fs.readFile(configPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<UnrealMcpConfig>;
    if (parsed.schemaVersion !== 1) return defaultConfig();
    const unrealDir = validateUnrealInstallDir(parsed.unrealDir) ?? defaultConfig().unrealDir;
    const mcpEndpoint = validateLocalMcpEndpoint(parsed.mcpEndpoint) ?? DEFAULT_UNREAL_MCP_ENDPOINT;
    const projectPath = validateUnrealProjectPath(parsed.projectPath) ?? '';
    return {
      schemaVersion: 1,
      unrealDir,
      mcpEndpoint,
      projectPath,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return defaultConfig();
  }
}

async function saveUnrealConfig(configPath: string, config: UnrealMcpConfig): Promise<void> {
  await fs.mkdir(path.dirname(configPath), { recursive: true });
  const tmp = `${configPath}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(config, null, 2), 'utf8');
  await fs.rename(tmp, configPath);
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(targetPath);
    return stat.isFile();
  } catch {
    return false;
  }
}

export async function probeUnrealMcpEndpoint(endpoint: string): Promise<UnrealMcpProbeResult> {
  const checkedAt = new Date().toISOString();
  const valid = validateLocalMcpEndpoint(endpoint);
  if (!valid) {
    return {
      reachable: false,
      health: 'error',
      endpoint,
      toolCount: 0,
      tools: [],
      error: 'Endpoint must be loopback HTTP (http://127.0.0.1:<port>/... or http://localhost:<port>/...).',
      checkedAt,
    };
  }
  try {
    const session = await initializeMcpSession(valid, 'PanelForge-Jinky-UE59', {
      timeoutMs: UNREAL_PROBE_TIMEOUT_MS,
      label: valid,
    });
    const { result } = await postMcpJsonRpc(
      valid,
      'tools/list',
      {},
      2,
      {
        sessionId: session.sessionId,
        protocolVersion: session.protocolVersion,
        timeoutMs: UNREAL_PROBE_TIMEOUT_MS,
        label: valid,
      },
    );
    const listRes = result as { tools?: Array<{ name?: unknown }> } | null;
    const tools = Array.isArray(listRes?.tools)
      ? listRes.tools
          .map((t) => (typeof t?.name === 'string' ? t.name.trim() : ''))
          .filter(Boolean)
          .slice(0, 64)
      : [];
    return {
      reachable: true,
      health: 'online',
      endpoint: valid,
      toolCount: tools.length,
      tools,
      error: null,
      checkedAt,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach UE 5.9 MCP endpoint.';
    const offline = /abort|fetch failed|ECONNREFUSED|ECONNRESET/i.test(msg);
    return {
      reachable: false,
      health: offline ? 'offline' : 'error',
      endpoint: valid,
      toolCount: 0,
      tools: [],
      error: offline
        ? `UE 5.9 MCP server not responding at ${valid}. Open UE 5.9 with Model Context Protocol enabled and Auto Start Server on.`
        : msg.slice(0, 260),
      checkedAt,
    };
  }
}

export const UNREAL_BLENDER_IMPORT_SCRIPT = String.raw`"""Unreal Editor Python: import FBX game assets exported by Jinky/Blender.

Run inside UE 5.9: Tools > Execute Python Script...
Imports local FBX files into /Game/GameAssets with a bounded import report.
No network access, shell execution, plugin installation, or project-setting changes.
"""
import hashlib
import json
import math
import os
import re
import unreal

PROJECT_DIR = unreal.Paths.project_dir()
SOURCE_DIR = os.path.join(PROJECT_DIR, "Content", "Incoming", "Blender")
DEST_ROOT = "/Game/GameAssets"
SUPPORTED_EXTENSIONS = (".fbx",)
MAX_FILES = 500
REPORT_NAME = "jinky_unreal_import_report.json"


def log(message):
    unreal.log("[Jinky Blender Import] " + str(message))


def safe_asset_folder(relative_path):
    parts = []
    for part in relative_path.replace("\\\\", "/").split("/"):
        if not part or part in (".", ".."):
            continue
        cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", part).strip("_")[:64]
        if cleaned:
            parts.append(cleaned)
    return DEST_ROOT if not parts else DEST_ROOT + "/" + "/".join(parts)


def is_within_source(path):
    try:
        return os.path.commonpath((os.path.realpath(SOURCE_DIR), os.path.realpath(path))) == os.path.realpath(SOURCE_DIR)
    except (OSError, ValueError):
        return False


def load_manifest():
    manifest_path = os.path.join(SOURCE_DIR, "jinky_asset_manifest.json")
    if not os.path.isfile(manifest_path) or not is_within_source(manifest_path):
        return {}
    try:
        with open(manifest_path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
        if data.get("schemaVersion") != 1 or not isinstance(data.get("assets"), list):
            return {}
        result = {}
        for item in data["assets"][:MAX_FILES]:
            if not isinstance(item, dict):
                continue
            filename = item.get("file")
            if not isinstance(filename, str) or not filename.lower().endswith(".fbx"):
                continue
            if os.path.basename(filename) != filename or "/" in filename or "\\\\" in filename:
                continue
            materials = item.get("materials", [])
            if not isinstance(materials, list):
                materials = []
            modifiers = item.get("modifiers", [])
            if not isinstance(modifiers, list):
                modifiers = []
            safe_modifiers = [
                {"name": modifier.get("name", "")[:128], "type": modifier.get("type", "")[:64]}
                for modifier in modifiers[:64]
                if isinstance(modifier, dict)
                and isinstance(modifier.get("name"), str)
                and isinstance(modifier.get("type"), str)
            ]
            mesh_geometry = []
            raw_mesh_geometry = item.get("meshGeometry", [])
            if isinstance(raw_mesh_geometry, list):
                for mesh in raw_mesh_geometry[:100]:
                    if not isinstance(mesh, dict) or not isinstance(mesh.get("sourceObject"), str):
                        continue
                    safe_mesh = {
                        "sourceObject": mesh["sourceObject"][:160],
                        "vertexCount": mesh.get("vertexCount") if type(mesh.get("vertexCount")) is int and 0 <= mesh.get("vertexCount") <= 1000000000 else None,
                        "polygonCount": mesh.get("polygonCount") if type(mesh.get("polygonCount")) is int and 0 <= mesh.get("polygonCount") <= 1000000000 else None,
                        "triangleCount": mesh.get("triangleCount") if type(mesh.get("triangleCount")) is int and 0 <= mesh.get("triangleCount") <= 1000000000 else None,
                        "triangleBudget": mesh.get("triangleBudget") if type(mesh.get("triangleBudget")) is int and 1 <= mesh.get("triangleBudget") <= 1000000000 else None,
                        "triangleBudgetExceeded": mesh.get("triangleBudgetExceeded") is True and type(mesh.get("triangleBudget")) is int and 1 <= mesh.get("triangleBudget") <= 1000000000 and type(mesh.get("triangleCount")) is int and mesh.get("triangleCount") > mesh.get("triangleBudget"),
                        "sourceScale": [round(float(value), 6) for value in mesh.get("sourceScale", [])] if isinstance(mesh.get("sourceScale"), list) and len(mesh.get("sourceScale")) == 3 and all(type(value) in (int, float) and math.isfinite(value) and abs(value) <= 100000 for value in mesh.get("sourceScale")) else None,
                        "sourceRotationEulerDegrees": [round(float(value), 4) for value in mesh.get("sourceRotationEulerDegrees", [])] if isinstance(mesh.get("sourceRotationEulerDegrees"), list) and len(mesh.get("sourceRotationEulerDegrees")) == 3 and all(type(value) in (int, float) and math.isfinite(value) and abs(value) <= 360000 for value in mesh.get("sourceRotationEulerDegrees")) else None,
                        "hasNegativeScale": mesh.get("hasNegativeScale") is True,
                        "hasNonUniformScale": mesh.get("hasNonUniformScale") is True,
                        "hasZeroScaleAxis": mesh.get("hasZeroScaleAxis") is True,
                        "uvLayerCount": mesh.get("uvLayerCount") if type(mesh.get("uvLayerCount")) is int and 0 <= mesh.get("uvLayerCount") <= 64 else None,
                        "missingUvMap": mesh.get("missingUvMap") is True and type(mesh.get("uvLayerCount")) is int and mesh.get("uvLayerCount") == 0,
                        "materialSlotCount": mesh.get("materialSlotCount") if type(mesh.get("materialSlotCount")) is int and 0 <= mesh.get("materialSlotCount") <= 256 else None,
                        "unassignedMaterialPolygonCount": mesh.get("unassignedMaterialPolygonCount") if type(mesh.get("unassignedMaterialPolygonCount")) is int and 0 <= mesh.get("unassignedMaterialPolygonCount") <= 1000000000 else None,
                        "missingMaterialAssignments": mesh.get("missingMaterialAssignments") is True and type(mesh.get("unassignedMaterialPolygonCount")) is int and mesh.get("unassignedMaterialPolygonCount") > 0,
                        "zeroAreaPolygonCount": mesh.get("zeroAreaPolygonCount") if type(mesh.get("zeroAreaPolygonCount")) is int and 0 <= mesh.get("zeroAreaPolygonCount") <= 1000000000 else None,
                        "hasDegeneratePolygons": mesh.get("hasDegeneratePolygons") is True and type(mesh.get("zeroAreaPolygonCount")) is int and mesh.get("zeroAreaPolygonCount") > 0,
                        "smoothShadedPolygonCount": mesh.get("smoothShadedPolygonCount") if type(mesh.get("smoothShadedPolygonCount")) is int and 0 <= mesh.get("smoothShadedPolygonCount") <= 1000000000 else None,
                        "flatShadedPolygonCount": mesh.get("flatShadedPolygonCount") if type(mesh.get("flatShadedPolygonCount")) is int and 0 <= mesh.get("flatShadedPolygonCount") <= 1000000000 else None,
                        "smoothShadingCoverage": round(float(mesh.get("smoothShadingCoverage")), 4) if type(mesh.get("smoothShadingCoverage")) in (int, float) and math.isfinite(mesh.get("smoothShadingCoverage")) and 0 <= mesh.get("smoothShadingCoverage") <= 1 else None,
                        "dimensions": [round(float(value), 6) for value in mesh.get("dimensions", [])] if isinstance(mesh.get("dimensions"), list) and len(mesh.get("dimensions")) == 3 and all(type(value) in (int, float) and math.isfinite(value) and abs(value) <= 1000000 for value in mesh.get("dimensions")) else None,
                        "materials": [name[:128] for name in mesh.get("materials", [])[:64] if isinstance(name, str)] if isinstance(mesh.get("materials"), list) else [],
                        "modifiers": [{"name": modifier.get("name", "")[:128], "type": modifier.get("type", "")[:64]} for modifier in mesh.get("modifiers", [])[:64] if isinstance(modifier, dict) and isinstance(modifier.get("name"), str) and isinstance(modifier.get("type"), str)] if isinstance(mesh.get("modifiers"), list) else [],
                        "metadataError": mesh.get("metadataError")[:300] if isinstance(mesh.get("metadataError"), str) else None,
                    }
                    mesh_geometry.append(safe_mesh)
            triangle_budget_exceeded_count = sum(1 for mesh in mesh_geometry if mesh.get("triangleBudgetExceeded"))
            quality_warning_count = sum(1 for mesh in mesh_geometry for flag in (mesh.get("missingUvMap"), mesh.get("missingMaterialAssignments"), mesh.get("hasDegeneratePolygons")) if flag)
            if item.get("kind") != "skeletal-mesh":
                if item.get("triangleBudgetExceeded") is True and type(item.get("triangleBudget")) is int and type(item.get("triangleCount")) is int and item.get("triangleCount") > item.get("triangleBudget"):
                    triangle_budget_exceeded_count += 1
                if item.get("missingUvMap") is True and type(item.get("uvLayerCount")) is int and item.get("uvLayerCount") == 0:
                    quality_warning_count += 1
                if item.get("missingMaterialAssignments") is True and type(item.get("unassignedMaterialPolygonCount")) is int and item.get("unassignedMaterialPolygonCount") > 0:
                    quality_warning_count += 1
                if item.get("hasDegeneratePolygons") is True and type(item.get("zeroAreaPolygonCount")) is int and item.get("zeroAreaPolygonCount") > 0:
                    quality_warning_count += 1
            result[filename] = {
                "sourceObject": item.get("sourceObject")[:160] if isinstance(item.get("sourceObject"), str) else None,
                "vertexCount": item.get("vertexCount") if isinstance(item.get("vertexCount"), int) and item.get("vertexCount") >= 0 else None,
                "polygonCount": item.get("polygonCount") if isinstance(item.get("polygonCount"), int) and item.get("polygonCount") >= 0 else None,
                "triangleCount": item.get("triangleCount") if type(item.get("triangleCount")) is int and item.get("triangleCount") >= 0 else None,
                "triangleBudget": item.get("triangleBudget") if type(item.get("triangleBudget")) is int and 1 <= item.get("triangleBudget") <= 1000000000 else None,
                "triangleBudgetExceeded": item.get("triangleBudgetExceeded") is True and type(item.get("triangleBudget")) is int and 1 <= item.get("triangleBudget") <= 1000000000 and type(item.get("triangleCount")) is int and item.get("triangleCount") > item.get("triangleBudget"),
                "triangleBudgetExceededCount": triangle_budget_exceeded_count,
                "sourceScale": [round(float(value), 6) for value in item.get("sourceScale", [])] if isinstance(item.get("sourceScale"), list) and len(item.get("sourceScale")) == 3 and all(type(value) in (int, float) and math.isfinite(value) and abs(value) <= 100000 for value in item.get("sourceScale")) else None,
                "sourceRotationEulerDegrees": [round(float(value), 4) for value in item.get("sourceRotationEulerDegrees", [])] if isinstance(item.get("sourceRotationEulerDegrees"), list) and len(item.get("sourceRotationEulerDegrees")) == 3 and all(type(value) in (int, float) and math.isfinite(value) and abs(value) <= 360000 for value in item.get("sourceRotationEulerDegrees")) else None,
                "hasNegativeScale": item.get("hasNegativeScale") is True,
                "hasNonUniformScale": item.get("hasNonUniformScale") is True,
                "hasZeroScaleAxis": item.get("hasZeroScaleAxis") is True,
                "uvLayerCount": item.get("uvLayerCount") if type(item.get("uvLayerCount")) is int and 0 <= item.get("uvLayerCount") <= 64 else None,
                "missingUvMap": item.get("missingUvMap") is True and type(item.get("uvLayerCount")) is int and item.get("uvLayerCount") == 0,
                "materialSlotCount": item.get("materialSlotCount") if type(item.get("materialSlotCount")) is int and 0 <= item.get("materialSlotCount") <= 256 else None,
                "unassignedMaterialPolygonCount": item.get("unassignedMaterialPolygonCount") if type(item.get("unassignedMaterialPolygonCount")) is int and 0 <= item.get("unassignedMaterialPolygonCount") <= 1000000000 else None,
                "missingMaterialAssignments": item.get("missingMaterialAssignments") is True and type(item.get("unassignedMaterialPolygonCount")) is int and item.get("unassignedMaterialPolygonCount") > 0,
                "zeroAreaPolygonCount": item.get("zeroAreaPolygonCount") if type(item.get("zeroAreaPolygonCount")) is int and 0 <= item.get("zeroAreaPolygonCount") <= 1000000000 else None,
                "hasDegeneratePolygons": item.get("hasDegeneratePolygons") is True and type(item.get("zeroAreaPolygonCount")) is int and item.get("zeroAreaPolygonCount") > 0,
                "smoothShadedPolygonCount": item.get("smoothShadedPolygonCount") if type(item.get("smoothShadedPolygonCount")) is int and 0 <= item.get("smoothShadedPolygonCount") <= 1000000000 else None,
                "flatShadedPolygonCount": item.get("flatShadedPolygonCount") if type(item.get("flatShadedPolygonCount")) is int and 0 <= item.get("flatShadedPolygonCount") <= 1000000000 else None,
                "smoothShadingCoverage": round(float(item.get("smoothShadingCoverage")), 4) if type(item.get("smoothShadingCoverage")) in (int, float) and math.isfinite(item.get("smoothShadingCoverage")) and 0 <= item.get("smoothShadingCoverage") <= 1 else None,
                "qualityWarningCount": quality_warning_count,
                "dimensions": [round(float(value), 6) for value in item.get("dimensions", [])[:3] if type(value) in (int, float) and math.isfinite(value) and abs(value) <= 1000000] if isinstance(item.get("dimensions"), list) and len(item.get("dimensions")) == 3 else None,
                "materials": [name[:128] for name in materials[:64] if isinstance(name, str)],
                "modifiers": safe_modifiers,
                "generateCollision": item.get("generateCollision") is True and item.get("kind") != "skeletal-mesh",
                "kind": item.get("kind") if item.get("kind") == "skeletal-mesh" else "static-mesh",
                "armature": item.get("armature")[:160] if isinstance(item.get("armature"), str) else None,
                "boneCount": item.get("boneCount") if type(item.get("boneCount")) is int and 0 <= item.get("boneCount") <= 10000 else None,
                "boneHierarchy": [{"name": bone.get("name", "")[:128], "parent": bone.get("parent")[:128] if isinstance(bone.get("parent"), str) else None, "deform": bone.get("deform") is True} for bone in item.get("boneHierarchy", [])[:512] if isinstance(bone, dict) and isinstance(bone.get("name"), str)] if isinstance(item.get("boneHierarchy"), list) else [],
                "meshObjects": [name[:160] for name in item.get("meshObjects", [])[:100] if isinstance(name, str)] if isinstance(item.get("meshObjects"), list) else [],
                "meshGeometry": mesh_geometry,
                "animationActions": [name[:128] for name in item.get("animationActions", [])[:64] if isinstance(name, str)] if isinstance(item.get("animationActions"), list) else [],
                "animationActionDatablockCount": item.get("animationActionDatablockCount") if type(item.get("animationActionDatablockCount")) is int and 0 <= item.get("animationActionDatablockCount") <= 10000 else None,
                "animationExportMode": item.get("animationExportMode") if item.get("animationExportMode") in ("all-armature-actions", "none") else "unknown",
            }
        return result
    except Exception as exc:
        log("Manifest ignored: " + str(exc))
        return {}


def import_fbx(source_path, destination_path, destination_name, generate_collision=False, asset_kind="static-mesh"):
    options = unreal.FbxImportUI()
    options.automated_import_should_detect_type = False
    skeletal = asset_kind == "skeletal-mesh"
    options.mesh_type_to_import = unreal.FBXImportType.FBXIT_SKELETAL_MESH if skeletal else unreal.FBXImportType.FBXIT_STATIC_MESH
    options.import_as_skeletal = skeletal
    options.import_mesh = True
    options.import_materials = True
    options.import_textures = True
    options.import_animations = skeletal
    if not skeletal:
        options.static_mesh_import_data.combine_meshes = False
        options.static_mesh_import_data.generate_lightmap_u_vs = True
        options.static_mesh_import_data.auto_generate_collision = bool(generate_collision)

    task = unreal.AssetImportTask()
    task.filename = source_path
    task.destination_path = destination_path
    task.destination_name = destination_name
    task.automated = True
    task.replace_existing = True
    task.save = True
    task.options = options
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return list(task.imported_object_paths or [])


def main():
    if not os.path.isdir(SOURCE_DIR):
        log("No incoming folder found: " + SOURCE_DIR)
        log("Create Content/Incoming/Blender and copy exported FBX files there.")
        return

    imported = 0
    failures = []
    report = {"schemaVersion": 1, "imported": [], "failures": []}
    manifest = load_manifest()
    candidates = []
    for root, dirs, files in os.walk(SOURCE_DIR, followlinks=False):
        dirs[:] = sorted(d for d in dirs if not os.path.islink(os.path.join(root, d)))
        if not is_within_source(root):
            continue
        for filename in sorted(files):
            source = os.path.join(root, filename)
            if os.path.islink(source) or not is_within_source(source):
                continue
            if filename.lower().endswith(SUPPORTED_EXTENSIONS):
                candidates.append((root, filename, source))
                if len(candidates) > MAX_FILES:
                    raise RuntimeError("Import stopped: more than %d FBX files." % MAX_FILES)

    for root, filename, source in candidates:
        relative = os.path.relpath(root, SOURCE_DIR)
        relative_source = os.path.relpath(source, SOURCE_DIR).replace(os.sep, "/")
        folder = safe_asset_folder(relative)
        stem = re.sub(r"[^A-Za-z0-9_]+", "_", os.path.splitext(filename)[0]).strip("_")[:48] or "GameAsset"
        identity = hashlib.sha256(relative_source.encode("utf-8")).hexdigest()[:10]
        destination_name = stem + "_" + identity
        try:
            if os.path.getsize(source) <= 0:
                raise RuntimeError("FBX file is empty.")
            metadata = manifest.get(filename, {})
            results = import_fbx(source, folder, destination_name, metadata.get("generateCollision", False), metadata.get("kind", "static-mesh"))
            if results:
                imported += len(results)
                report["imported"].append({
                    "file": filename,
                    "sourceRelativePath": relative_source,
                    "destination": folder,
                    "destinationName": destination_name,
                    "assets": results,
                    "sourceObject": metadata.get("sourceObject"),
                    "vertexCount": metadata.get("vertexCount"),
                    "polygonCount": metadata.get("polygonCount"),
                    "triangleCount": metadata.get("triangleCount"),
                    "triangleBudget": metadata.get("triangleBudget"),
                    "triangleBudgetExceeded": metadata.get("triangleBudgetExceeded", False),
                    "triangleBudgetExceededCount": metadata.get("triangleBudgetExceededCount", 0),
                    "uvLayerCount": metadata.get("uvLayerCount"),
                    "missingUvMap": metadata.get("missingUvMap", False),
                    "materialSlotCount": metadata.get("materialSlotCount"),
                    "unassignedMaterialPolygonCount": metadata.get("unassignedMaterialPolygonCount"),
                    "missingMaterialAssignments": metadata.get("missingMaterialAssignments", False),
                    "zeroAreaPolygonCount": metadata.get("zeroAreaPolygonCount"),
                    "hasDegeneratePolygons": metadata.get("hasDegeneratePolygons", False),
                    "smoothShadedPolygonCount": metadata.get("smoothShadedPolygonCount"),
                    "flatShadedPolygonCount": metadata.get("flatShadedPolygonCount"),
                    "smoothShadingCoverage": metadata.get("smoothShadingCoverage"),
                    "qualityWarningCount": metadata.get("qualityWarningCount", 0),
                    "dimensions": metadata.get("dimensions"),
                    "materials": metadata.get("materials", []),
                    "modifiers": metadata.get("modifiers", []),
                    "collisionGenerationRequested": metadata.get("generateCollision", False),
                    "kind": metadata.get("kind", "static-mesh"),
                    "armature": metadata.get("armature"),
                    "boneCount": metadata.get("boneCount"),
                    "boneHierarchy": metadata.get("boneHierarchy", []),
                    "meshObjects": metadata.get("meshObjects", []),
                    "meshGeometry": metadata.get("meshGeometry", []),
                    "animationActions": metadata.get("animationActions", []),
                    "animationActionDatablockCount": metadata.get("animationActionDatablockCount"),
                    "animationExportMode": metadata.get("animationExportMode", "unknown"),
                })
                log("Imported %s -> %s (%d assets)" % (filename, folder, len(results)))
            else:
                message = filename + ": importer returned no assets"
                failures.append(message)
                report["failures"].append(message)
        except Exception as exc:
            message = filename + ": " + str(exc)
            failures.append(message)
            report["failures"].append(message)
            log("FAILED " + message)

    report["importedAssetCount"] = imported
    report["qualityWarningCount"] = sum(
        item.get("qualityWarningCount", 0) for item in report["imported"]
        if type(item.get("qualityWarningCount", 0)) is int
    )
    report["failureCount"] = len(failures)
    report_path = os.path.join(SOURCE_DIR, REPORT_NAME)
    temporary_report = report_path + ".tmp"
    try:
        with open(temporary_report, "w", encoding="utf-8") as handle:
            json.dump(report, handle, indent=2, ensure_ascii=False)
        os.replace(temporary_report, report_path)
    except Exception as exc:
        try:
            if os.path.exists(temporary_report):
                os.remove(temporary_report)
        except OSError:
            pass
        log("Could not write import report: " + str(exc))
    log("Finished. Imported assets: %d; failures: %d" % (imported, len(failures)))
    for failure in failures:
        log(failure)


main()`;


export async function scaffoldCouchToCartelUnrealProject(
  projectsBaseDir: string,
  folderSlug = 'couch-to-cartel-ue59',
): Promise<{
  projectDir: string;
  uprojectPath: string;
  createdFiles: string[];
}> {
  const safeSlug = SAFE_PROJECT_SLUG_RE.test(folderSlug) ? folderSlug : 'couch-to-cartel-ue59';
  const resolvedBase = path.resolve(projectsBaseDir);
  const projectDir = path.resolve(resolvedBase, safeSlug);
  if (!projectDir.startsWith(resolvedBase + path.sep)) {
    throw new Error('Project folder escapes allowed base directory.');
  }

  const uprojectPath = path.join(projectDir, 'CouchToCartel.uproject');
  const dataDir = path.join(projectDir, 'Content', 'Data');
  const blenderIncomingDir = path.join(projectDir, 'Content', 'Incoming', 'Blender');
  const configDir = path.join(projectDir, 'Config');
  const docsDir = path.join(projectDir, 'Docs');
  const scriptsDir = path.join(projectDir, 'Scripts');

  await Promise.all([
    fs.mkdir(dataDir, { recursive: true }),
    fs.mkdir(blenderIncomingDir, { recursive: true }),
    fs.mkdir(configDir, { recursive: true }),
    fs.mkdir(docsDir, { recursive: true }),
    fs.mkdir(scriptsDir, { recursive: true }),
  ]);

  const godotFiles = buildSyndicateGodotFiles(
    sanitizeSyndicatePipelineOptions({ title: 'Couch to Cartel' }),
  );
  const worldSeedJson = godotFiles['data/seed/world_seed.json'] ?? '{}';

  const engineIni = [
    '[/Script/Engine.RendererSettings]',
    'r.DynamicGlobalIlluminationMethod=1',
    'r.ReflectionMethod=1',
    'r.Shadow.Virtual.Enable=1',
    'r.AntiAliasingMethod=4',
    '',
    '[/Script/EngineSettings.GameMapsSettings]',
    'EditorStartupMap=/Engine/Maps/Templates/OpenWorld',
    '',
  ].join('\n');

  const readme = [
    '# Couch to Cartel — Unreal Engine 5.9 MCP Project',
    '',
    '## Quick Start',
    '1. Open `CouchToCartel.uproject` from **Jinky → Unreal 5.9 MCP → Launch UE 5.9** (or double-click it).',
    '2. To build the Stage 1 cutaway diorama (`L_Stage1_Couch`) in one click: inside UE 5.9 open **Tools → Execute Python Script…** and select `Scripts/build_c2c_stage1.py`.',
    '3. Confirm the **Model Context Protocol** plugin is enabled under `Edit > Plugins`.',
    '4. Go to `Edit > Editor Preferences > Agentic Workflows > Model Context Protocol`, enable **Auto Start Server**, and verify endpoint `http://127.0.0.1:8000/mcp`.',
    '5. Back in PanelForge/Jinky, click **Check UE 5.9 & MCP** and **Register in MCP Adapter**, then allowlist the tools you want Jinky to run.',
    '6. Run the short step-by-step prompts in `Docs/JINKY_MCP_PROMPTS.md` using your local model (100% free & local).',
    '7. Blender game-asset handoff: run the repository script `scripts/jinky_blender_game_export.py` to export selected meshes as individual FBX files plus a manifest, copy the FBX files into `Content/Incoming/Blender/`, then run `Scripts/import_blender_game_assets.py` inside the UE editor. Imported assets are organised under `/Game/GameAssets/`; inspect materials, collision, LODs and scale before use.',
    '',
    '## Free Asset Tips',
    '- Ask Jinky to search **Fab** for **free** stylized interior/villa/vehicle packs using `FabToolset`.',
    '- Generate matching painted UI icons and crew portraits locally in **Jinkymark Render Studio (SD WebUI Forge)** and import them into `Content/UI/`.',
    '',
  ].join('\n');

  const promptsMd = [
    '# Jinky Local MCP Prompt Playbook (UE 5.9)',
    '',
    ...buildUnrealMcpStarterPrompts().map(
      (s) => `## Step ${s.step}: ${s.title}\n> ${s.prompt}\n`,
    ),
  ].join('\n');

  const repoStage1Script = path.join(process.cwd(), 'scripts', 'build_c2c_ue59_stage1.py');
  let stage1ScriptContent = '# Place build_c2c_ue59_stage1.py here.\n';
  try {
    stage1ScriptContent = await fs.readFile(repoStage1Script, 'utf8');
  } catch {
    // Keep minimal stub if repository script is unavailable.
  }

  await Promise.all([
    fs.writeFile(uprojectPath, buildCouchToCartelUprojectJson(), 'utf8'),
    fs.writeFile(path.join(dataDir, 'world_seed.json'), worldSeedJson, 'utf8'),
    fs.writeFile(path.join(configDir, 'DefaultEngine.ini'), engineIni, 'utf8'),
    fs.writeFile(path.join(projectDir, 'README_UNREAL_MCP.md'), readme, 'utf8'),
    fs.writeFile(path.join(docsDir, 'JINKY_MCP_PROMPTS.md'), promptsMd, 'utf8'),
    fs.writeFile(path.join(scriptsDir, 'build_c2c_stage1.py'), stage1ScriptContent, 'utf8'),
    fs.writeFile(path.join(scriptsDir, 'import_blender_game_assets.py'), UNREAL_BLENDER_IMPORT_SCRIPT, 'utf8'),
  ]);

  return {
    projectDir,
    uprojectPath,
    createdFiles: [
      'CouchToCartel.uproject',
      'Content/Data/world_seed.json',
      'Config/DefaultEngine.ini',
      'README_UNREAL_MCP.md',
      'Docs/JINKY_MCP_PROMPTS.md',
      'Scripts/build_c2c_stage1.py',
      'Scripts/import_blender_game_assets.py',
      'Content/Incoming/Blender/',
    ],
  };
}

async function ensureMcpServerRegistered(
  storageDir: string,
  endpoint: string,
): Promise<{ alreadyRegistered: boolean; serverId: string; endpoint: string }> {
  const mcpConfigPath = path.join(storageDir, 'jinky-mcp-config.json');
  let parsed: { schemaVersion: number; servers: Array<Record<string, unknown>> } = {
    schemaVersion: 1,
    servers: [],
  };
  try {
    const raw = await fs.readFile(mcpConfigPath, 'utf8');
    const loaded = JSON.parse(raw) as { schemaVersion?: number; servers?: unknown };
    if (loaded.schemaVersion === 1 && Array.isArray(loaded.servers)) {
      parsed = { schemaVersion: 1, servers: loaded.servers as Array<Record<string, unknown>> };
    }
  } catch {
    // Fresh MCP config file.
  }

  const existing = parsed.servers.find(
    (s) => typeof s.endpoint === 'string' && s.endpoint.toLowerCase() === endpoint.toLowerCase(),
  );
  if (existing && typeof existing.id === 'string') {
    return { alreadyRegistered: true, serverId: existing.id, endpoint };
  }

  const serverId = crypto.randomUUID();
  parsed.servers.push({
    id: serverId,
    name: UNREAL_MCP_SERVER_NAME,
    endpoint,
    enabled: false,
    allowedTools: [],
    lastHealth: 'unknown',
    lastCheckedAt: null,
    lastError: null,
    discoveredTools: [],
  });
  await fs.mkdir(path.dirname(mcpConfigPath), { recursive: true });
  const tmp = `${mcpConfigPath}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(parsed, null, 2), 'utf8');
  await fs.rename(tmp, mcpConfigPath);
  return { alreadyRegistered: false, serverId, endpoint };
}

export function registerJinkyUnrealMcpServices(app: Express, deps: JinkyUnrealMcpDeps): void {
  const storageDir = deps.storageDir ?? path.join(process.cwd(), 'server', 'storage');
  const configPath = path.join(storageDir, 'jinky-unreal-config.json');
  const projectsBaseDir =
    deps.projectsBaseDir ??
    (process.env.JINKY_PROJECTS_DIR?.trim()
      ? path.resolve(process.env.JINKY_PROJECTS_DIR.trim())
      : path.join(process.cwd(), 'server', 'storage', 'jinky-projects'));

  app.get('/api/jinky/unreal/status', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = await loadUnrealConfig(configPath);
    const derivedExe = resolveUnrealEditorExeFromDir(config.unrealDir);
    const exeExistsOnDisk = derivedExe ? await fileExists(derivedExe) : false;
    const toolStatus = await getExternalToolStatus('unreal');
    const shouldProbe = req.query.probe === '1' || req.query.probe === 'true';
    const mcp = shouldProbe ? await probeUnrealMcpEndpoint(config.mcpEndpoint) : null;
    const executableFound = exeExistsOnDisk || toolStatus.available;
    const resolvedExe = exeExistsOnDisk && derivedExe ? derivedExe : toolStatus.executablePath ?? derivedExe;

    return res.json({
      config,
      editor: {
        executablePath: resolvedExe,
        available: executableFound,
        running: toolStatus.running,
        runningPids: toolStatus.runningPids,
        source: exeExistsOnDisk ? 'config' : toolStatus.source ?? 'default',
        reason: executableFound
          ? `Unreal Engine 5.9 ${toolStatus.running ? 'running' : 'ready'}: ${resolvedExe}`
          : `UnrealEditor.exe not found yet at ${resolvedExe ?? config.unrealDir}. Finish installing UE 5.9 or update the folder path.`,
      },
      mcp,
      starterPrompts: buildUnrealMcpStarterPrompts(),
    });
  });

  app.post('/api/jinky/unreal/config', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const current = await loadUnrealConfig(configPath);
    const nextDir = req.body?.unrealDir !== undefined ? validateUnrealInstallDir(req.body.unrealDir) : current.unrealDir;
    const nextEndpoint =
      req.body?.mcpEndpoint !== undefined ? validateLocalMcpEndpoint(req.body.mcpEndpoint) : current.mcpEndpoint;
    const nextProject =
      req.body?.projectPath !== undefined ? validateUnrealProjectPath(req.body.projectPath) : current.projectPath;

    if (!nextDir) {
      return res.status(400).json({ error: 'Provide a valid absolute UE 5.9 folder or UnrealEditor.exe path (for example D:\\Epic Games\\UE_5.9).' });
    }
    if (!nextEndpoint) {
      return res.status(400).json({ error: 'MCP endpoint must be loopback HTTP (for example http://127.0.0.1:8000/mcp).' });
    }
    if (nextProject === null) {
      return res.status(400).json({ error: 'Project path must be empty or an absolute path ending in .uproject.' });
    }

    const updated: UnrealMcpConfig = {
      schemaVersion: 1,
      unrealDir: nextDir,
      mcpEndpoint: nextEndpoint,
      projectPath: nextProject,
      updatedAt: new Date().toISOString(),
    };
    await saveUnrealConfig(configPath, updated);
    return res.json({ ok: true, config: updated });
  });

  app.post('/api/jinky/unreal/scaffold', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    try {
      const slug = typeof req.body?.slug === 'string' ? req.body.slug.trim() : 'couch-to-cartel-ue59';
      const scaffold = await scaffoldCouchToCartelUnrealProject(projectsBaseDir, slug);
      const current = await loadUnrealConfig(configPath);
      const updated: UnrealMcpConfig = {
        ...current,
        projectPath: scaffold.uprojectPath,
        updatedAt: new Date().toISOString(),
      };
      await saveUnrealConfig(configPath, updated);
      return res.status(201).json({ ok: true, ...scaffold, config: updated });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Could not scaffold Couch to Cartel UE 5.9 project.',
      });
    }
  });

  app.post('/api/jinky/unreal/register-mcp', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    try {
      const config = await loadUnrealConfig(configPath);
      const endpoint =
        typeof req.body?.mcpEndpoint === 'string'
          ? validateLocalMcpEndpoint(req.body.mcpEndpoint)
          : config.mcpEndpoint;
      if (!endpoint) {
        return res.status(400).json({ error: 'MCP endpoint must be loopback HTTP (http://127.0.0.1:8000/mcp).' });
      }
      const registered = await ensureMcpServerRegistered(storageDir, endpoint);
      return res.json({ ok: true, ...registered });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Could not register UE 5.9 MCP server.',
      });
    }
  });

  app.post('/api/jinky/unreal/launch', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = await loadUnrealConfig(configPath);
    const dirOverride = req.body?.unrealDir !== undefined ? validateUnrealInstallDir(req.body.unrealDir) : config.unrealDir;
    if (!dirOverride) {
      return res.status(400).json({ error: 'Provide a valid absolute UE 5.9 install folder or UnrealEditor.exe path.' });
    }
    const candidateExe = resolveUnrealEditorExeFromDir(dirOverride);
    const toolStatus = await getExternalToolStatus('unreal');
    const exeExists = candidateExe ? await fileExists(candidateExe) : false;
    const executablePath = exeExists && candidateExe ? candidateExe : toolStatus.available ? toolStatus.executablePath : null;

    if (!executablePath) {
      return res.status(404).json({
        error: `UnrealEditor.exe was not found at ${candidateExe ?? dirOverride}. Finish installing UE 5.9 or update the install folder path.`,
      });
    }

    const requestedProject =
      req.body?.projectPath !== undefined ? validateUnrealProjectPath(req.body.projectPath) : config.projectPath;
    if (requestedProject === null) {
      return res.status(400).json({ error: 'Project path must be empty or an absolute path ending in .uproject.' });
    }

    const args: string[] = [];
    if (requestedProject) {
      const projExists = await fileExists(requestedProject);
      if (!projExists) {
        return res.status(404).json({ error: `Project file not found: ${requestedProject}` });
      }
      args.push(requestedProject);
    }

    try {
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const child = spawn(executablePath, args, {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
          shell: false,
        });
        child.once('error', (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        });
        child.once('spawn', () => {
          if (settled) return;
          settled = true;
          child.unref();
          resolve();
        });
      });
      return res.json({
        ok: true,
        executablePath,
        projectPath: requestedProject || null,
        mcpEndpoint: config.mcpEndpoint,
        message: requestedProject
          ? `Launched Unreal Engine 5.9 with ${path.basename(requestedProject)}. MCP will listen on ${config.mcpEndpoint} once loaded.`
          : `Launched Unreal Engine 5.9. MCP will listen on ${config.mcpEndpoint} once a project with the plugin opens.`,
      });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to launch Unreal Engine 5.9.',
      });
    }
  });
}
