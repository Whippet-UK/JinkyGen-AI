"""Install the standalone C++ Couch to Cartel game module into any UE 5.9 project.

Pure Python (zero `unreal` import required). Reads the single-source template files
under `scripts/c2c_ue59_cpp/template/`, substitutes `__C2C_MODULE__` / `__C2C_API__`
with the `.uproject` basename, writes `Source/<Module>/...`, merges `"Modules"` into
the `.uproject`, writes `Config/C2C/cpp_module.json`, and sets `GlobalDefaultGameMode`
in `Config/DefaultEngine.ini` to `/Script/<Module>.C2CGameMode`.

Usage:
    python scripts/c2c_ue59_cpp/install_c2c_cpp_module.py <path/to/Project.uproject>
"""

from __future__ import annotations

import json
import os
import re
import sys
from typing import Dict, List

_HERE = os.path.dirname(os.path.abspath(__file__))
_TEMPLATE_DIR = os.path.join(_HERE, "template")
_SCRIPTS_DIR = os.path.dirname(_HERE)
if _SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, _SCRIPTS_DIR)

import c2c_ue59_systems_data as sys_data

TEMPLATE_MAP: List[tuple[str, str]] = [
    ("Module.Target.cs", "Source/{M}.Target.cs"),
    ("ModuleEditor.Target.cs", "Source/{M}Editor.Target.cs"),
    ("Module.Build.cs", "Source/{M}/{M}.Build.cs"),
    ("Module.h", "Source/{M}/{M}.h"),
    ("Module.cpp", "Source/{M}/{M}.cpp"),
    ("C2CTypes.h", "Source/{M}/C2CTypes.h"),
    ("C2CGameMode.h", "Source/{M}/C2CGameMode.h"),
    ("C2CGameMode.cpp", "Source/{M}/C2CGameMode.cpp"),
    ("C2CGameSubsystem.h", "Source/{M}/C2CGameSubsystem.h"),
    ("C2CGameSubsystem.cpp", "Source/{M}/C2CGameSubsystem.cpp"),
    ("SC2CHudWidget.h", "Source/{M}/SC2CHudWidget.h"),
    ("SC2CHudWidget.cpp", "Source/{M}/SC2CHudWidget.cpp"),
]


def _validate_module_name(raw_name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_]", "", raw_name)
    if not cleaned or not re.match(r"^[A-Za-z]", cleaned):
        raise ValueError(f"Invalid UE C++ module name derived from .uproject: {raw_name!r}")
    return cleaned


def install_cpp_module(uproject_path: str) -> Dict[str, object]:
    abs_uproject = os.path.abspath(uproject_path)
    if not os.path.isfile(abs_uproject) or not abs_uproject.lower().endswith(".uproject"):
        raise FileNotFoundError(f".uproject file not found: {abs_uproject}")

    project_dir = os.path.dirname(abs_uproject)
    module_name = _validate_module_name(os.path.splitext(os.path.basename(abs_uproject))[0])
    api_macro = f"{module_name.upper()}_API"
    gamemode_ref = f"/Script/{module_name}.C2CGameMode"

    written: List[str] = []
    for src_name, dst_pattern in TEMPLATE_MAP:
        src_path = os.path.join(_TEMPLATE_DIR, src_name)
        if not os.path.isfile(src_path):
            raise FileNotFoundError(f"Missing C++ template file: {src_path}")
        content = open(src_path, "r", encoding="utf-8").read()
        content = content.replace("__C2C_MODULE__", module_name).replace("__C2C_API__", api_macro)
        rel_dst = dst_pattern.format(M=module_name)
        dst_path = os.path.join(project_dir, *rel_dst.split("/"))
        os.makedirs(os.path.dirname(dst_path), exist_ok=True)
        with open(dst_path, "w", encoding="utf-8") as fh:
            fh.write(content)
        written.append(rel_dst)

    # Merge Modules[] into .uproject additively
    with open(abs_uproject, "r", encoding="utf-8") as fh:
        uproj = json.load(fh)
    modules = uproj.get("Modules")
    if not isinstance(modules, list):
        modules = []
        uproj["Modules"] = modules
    if not any(isinstance(m, dict) and m.get("Name") == module_name for m in modules):
        modules.append({"Name": module_name, "Type": "Runtime", "LoadingPhase": "Default"})
        with open(abs_uproject, "w", encoding="utf-8") as fh:
            json.dump(uproj, fh, indent=2)

    # Patch Config/DefaultEngine.ini GlobalDefaultGameMode
    ini_path = os.path.join(project_dir, "Config", "DefaultEngine.ini")
    existing_ini = open(ini_path, "r", encoding="utf-8").read() if os.path.isfile(ini_path) else ""
    patched_ini = sys_data.update_default_engine_ini_maps(existing_ini, sys_data.DEFAULT_GAME_MAP_REF, gamemode_ref)
    os.makedirs(os.path.dirname(ini_path), exist_ok=True)
    with open(ini_path, "w", encoding="utf-8") as fh:
        fh.write(patched_ini)

    # Record Config/C2C/cpp_module.json so build_c2c_ue59_hud_and_systems.py preserves C++ GameMode
    meta_path = os.path.join(project_dir, "Config", "C2C", "cpp_module.json")
    os.makedirs(os.path.dirname(meta_path), exist_ok=True)
    with open(meta_path, "w", encoding="utf-8") as fh:
        json.dump(
            {
                "schema_version": 1,
                "module_name": module_name,
                "gamemode_ref": gamemode_ref,
                "files": written,
            },
            fh,
            indent=2,
        )

    return {
        "ok": True,
        "module_name": module_name,
        "gamemode_ref": gamemode_ref,
        "files_written": len(written),
        "project_dir": project_dir,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python scripts/c2c_ue59_cpp/install_c2c_cpp_module.py <Project.uproject>")
    print(json.dumps(install_cpp_module(sys.argv[1]), indent=2))
