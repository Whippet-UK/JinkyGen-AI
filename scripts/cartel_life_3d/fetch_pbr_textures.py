"""Zero-manual-download CC0 1K PBR texture fetcher for CartelLife3D.

Downloads public-domain (CC0) Color, Normal, and Roughness JPG textures from
ambientCG's no-login public API into <project>/Content/CartelLife/Textures/.

Gracefully skips any material if offline or unreachable so builds never fail.

Usage:
    python fetch_pbr_textures.py --project-dir "C:\\JinkyGen AI\\storage\\jinky-projects\\CartelLife3D"
"""

from __future__ import annotations

import argparse
import io
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path
from typing import Dict, List, Optional

API_BASE = "https://ambientcg.com/api/v2/full_json"
MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024  # 25 MB cap per 1K zip
TIMEOUT_SECONDS = 20

# Curated realistic urban street materials for CartelLife3D
MATERIAL_QUERIES: Dict[str, List[str]] = {
    "asphalt": ["Asphalt012", "Asphalt017", "Asphalt"],
    "concrete": ["Concrete034", "Concrete022", "Concrete"],
    "brick": ["Bricks059", "Bricks060", "Bricks"],
    "tile": ["Tiles074", "Tiles081", "Tiles"],
    "wood_floor": ["WoodFloor040", "WoodFloor051", "WoodFloor"],
    "plaster": ["Plaster001", "Plaster003", "Plaster"],
}

USER_AGENT = "PanelForge-CartelLife3D-PBRFetcher/1.0 (CC0 ambientCG)"


def _is_safe_https_url(url: str) -> bool:
    parsed = urllib.parse.urlparse(url)
    return parsed.scheme == "https" and bool(parsed.netloc)


def _http_get_bytes(url: str, max_bytes: int = MAX_DOWNLOAD_BYTES) -> bytes:
    if not _is_safe_https_url(url):
        raise ValueError(f"Refusing non-HTTPS URL: {url}")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
        chunks: List[bytes] = []
        total = 0
        while True:
            chunk = resp.read(65536)
            if not chunk:
                break
            total += len(chunk)
            if total > max_bytes:
                raise ValueError(f"Download exceeded {max_bytes} byte safety limit: {url}")
            chunks.append(chunk)
        return b"".join(chunks)


def _query_ambientcg(query: str) -> Optional[dict]:
    params = urllib.parse.urlencode(
        {
            "type": "Material",
            "q": query,
            "include": "downloadData",
            "limit": "3",
        }
    )
    url = f"{API_BASE}?{params}"
    raw = _http_get_bytes(url, max_bytes=2 * 1024 * 1024)
    payload = json.loads(raw.decode("utf-8"))
    assets = payload.get("foundAssets") or []
    for asset in assets:
        dl_folders = (asset.get("downloadFolders") or {}).get("default") or {}
        categories = dl_folders.get("downloadFiletypeCategories") or {}
        zip_cat = categories.get("zip") or {}
        downloads = zip_cat.get("downloads") or []
        # Prefer 1K-JPG for fast download, fast VRAM, and zero light-baking cost
        for entry in downloads:
            if entry.get("attribute") == "1K-JPG" and entry.get("downloadLink"):
                return {
                    "assetId": asset.get("assetId", query),
                    "downloadLink": entry["downloadLink"],
                    "fileName": entry.get("fileName", f"{query}_1K-JPG.zip"),
                }
    return None


def _extract_pbr_maps(zip_bytes: bytes, dest_dir: Path, mat_key: str) -> Dict[str, str]:
    dest_dir.mkdir(parents=True, exist_ok=True)
    extracted: Dict[str, str] = {}
    wanted_suffixes = {
        "color": ("_Color.jpg", "_Color.png"),
        "normal": ("_NormalDX.jpg", "_NormalGL.jpg", "_NormalDX.png", "_NormalGL.png"),
        "roughness": ("_Roughness.jpg", "_Roughness.png"),
    }

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        for member in zf.infolist():
            if member.is_dir():
                continue
            # Reject any unsafe traversal path inside archive
            base_name = os.path.basename(member.filename)
            if not base_name or ".." in member.filename or member.filename.startswith(("/", "\\")):
                continue
            for slot, suffixes in wanted_suffixes.items():
                if slot in extracted:
                    continue
                if any(base_name.endswith(sfx) for sfx in suffixes):
                    ext = os.path.splitext(base_name)[1].lower()
                    out_path = dest_dir / f"{mat_key}_{slot}{ext}"
                    with zf.open(member) as src, open(out_path, "wb") as dst:
                        data = src.read(MAX_DOWNLOAD_BYTES + 1)
                        if len(data) > MAX_DOWNLOAD_BYTES:
                            raise ValueError(f"Archive entry too large: {base_name}")
                        dst.write(data)
                    extracted[slot] = str(out_path.name)
    return extracted


def fetch_all(project_dir: Path, force: bool = False) -> dict:
    tex_root = project_dir / "Content" / "CartelLife" / "Textures"
    tex_root.mkdir(parents=True, exist_ok=True)
    manifest_path = tex_root / "manifest.json"
    results: Dict[str, dict] = {}
    ok_count = 0
    skip_count = 0

    for mat_key, queries in MATERIAL_QUERIES.items():
        mat_dir = tex_root / mat_key
        existing_color = list(mat_dir.glob(f"{mat_key}_color.*")) if mat_dir.exists() else []
        if existing_color and not force:
            print(f"[SKIP] {mat_key}: already cached in {mat_dir}")
            results[mat_key] = {"status": "cached", "dir": str(mat_dir)}
            ok_count += 1
            continue

        found_meta = None
        last_err = None
        for q in queries:
            try:
                found_meta = _query_ambientcg(q)
                if found_meta:
                    break
            except Exception as exc:  # noqa: BLE001
                last_err = exc

        if not found_meta:
            print(f"[WARN] {mat_key}: could not reach ambientCG ({last_err}) — using fast procedural fallback.")
            results[mat_key] = {"status": "fallback", "error": str(last_err or "not found")}
            skip_count += 1
            continue

        try:
            print(f"[DL]   {mat_key}: downloading {found_meta['assetId']} (1K-JPG CC0)...")
            zip_bytes = _http_get_bytes(found_meta["downloadLink"])
            files = _extract_pbr_maps(zip_bytes, mat_dir, mat_key)
            if "color" not in files:
                raise ValueError("Zip archive did not contain a Color map")
            results[mat_key] = {
                "status": "downloaded",
                "assetId": found_meta["assetId"],
                "license": "CC0 (ambientCG)",
                "files": files,
            }
            print(f"[OK]   {mat_key}: saved {list(files.values())}")
            ok_count += 1
        except Exception as exc:  # noqa: BLE001
            print(f"[WARN] {mat_key}: download/extract failed ({exc}) — using fast procedural fallback.")
            results[mat_key] = {"status": "fallback", "error": str(exc)}
            skip_count += 1

    manifest = {
        "source": "ambientCG CC0 1K-JPG",
        "okCount": ok_count,
        "fallbackCount": skip_count,
        "materials": results,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"[DONE] PBR texture manifest written: {manifest_path} ({ok_count} ready, {skip_count} fallback)")
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch CC0 1K PBR textures for CartelLife3D")
    parser.add_argument("--project-dir", required=True, help="Path to CartelLife3D UE project folder")
    parser.add_argument("--force", action="store_true", help="Re-download even if cached")
    args = parser.parse_args()

    project_dir = Path(args.project_dir).resolve()
    if not project_dir.exists():
        print(f"[ERROR] Project directory does not exist: {project_dir}", file=sys.stderr)
        return 1

    fetch_all(project_dir, force=args.force)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
