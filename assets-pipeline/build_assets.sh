#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BLENDER_BIN="${BLENDER_BIN:-$(command -v blender || echo /opt/homebrew/bin/blender)}"

echo "==> [1/4] Building 3D Pony IP & 10 outfit thumbnails..."
"$BLENDER_BIN" --background --factory-startup --python "$HERE/blender/build_pony_ip.py"

echo "==> [2/4] Building 3D Ranch Diorama & Race Track GLBs..."
"$BLENDER_BIN" --background --factory-startup --python "$HERE/blender/build_ranch_scene.py"

echo "==> [3/4] Rendering 3D UI Icons, Metal Badges & City Scenes..."
"$BLENDER_BIN" --background --factory-startup --python "$HERE/blender/render_ui_and_scenes.py"

echo "==> [4/4] Running Pillow 8-bit PNG quantization & QA checks..."
python3 "$HERE/scripts/optimize_and_qa.py"
echo "✓ All Blender 3D assets built and verified!"
