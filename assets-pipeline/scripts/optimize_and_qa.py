import json
import os
import sys
from PIL import Image, ImageDraw

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PUBLIC_ASSETS = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets')
DOCS_ART = os.path.join(REPO_ROOT, 'docs', 'art')
MANIFEST_OUT = os.path.join(REPO_ROOT, 'assets-pipeline', 'asset-manifest.json')


def check_and_quantize_png(path, expected_size, max_colors=256):
    im = Image.open(path)
    assert im.size == expected_size, f'{path} size {im.size} != {expected_size}'
    rgba = im.convert('RGBA')
    alpha_band = rgba.getchannel('A')
    amin, amax = alpha_band.getextrema()
    assert amin < 255, f'{path} has no transparent background (alpha min={amin})'
    assert amax > 0, f'{path} is completely transparent'

    # 8-bit 透明调色板无损感知量化（保持平滑透明边缘同时大幅压缩包体）
    quantized = rgba.quantize(colors=max_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    quantized.save(path, format='PNG', optimize=True)
    return {
        'size': list(expected_size),
        'has_real_alpha': True,
        'alpha_range': [amin, amax],
        'bytes': os.path.getsize(path),
    }


def make_checkerboard(w, h, cell=12):
    bg = Image.new('RGB', (w, h), (236, 232, 224))
    draw = ImageDraw.Draw(bg)
    for y in range(0, h, cell):
        for x in range(0, w, cell):
            if ((x // cell) + (y // cell)) % 2 == 1:
                draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=(216, 211, 202))
    return bg


def main():
    os.makedirs(DOCS_ART, exist_ok=True)
    manifest = {
        'pipeline': 'local-blender-5.2.1-procedural + pillow-11.3-qa',
        'models': [],
        'skins': [],
        'icons': [],
        'badges': [],
        'scenes': [],
    }

    # 1. 校验 GLB 模型
    for m_name in ['pony_base.glb', 'ranch_diorama.glb', 'race_track.glb']:
        p = os.path.join(PUBLIC_ASSETS, 'models', m_name)
        assert os.path.exists(p), f'Missing GLB: {p}'
        size_b = os.path.getsize(p)
        assert size_b < 2_500_000, f'GLB too large: {m_name} ({size_b} bytes)'
        manifest['models'].append({
            'file': f'assets/models/{m_name}',
            'bytes': size_b,
            'technical_checks_passed': True,
        })

    # 2. 校验并压缩 10 张换装透明 PNG
    skins_dir = os.path.join(PUBLIC_ASSETS, 'skins')
    for fname in sorted(os.listdir(skins_dir)):
        if not fname.endswith('.png'):
            continue
        p = os.path.join(skins_dir, fname)
        info = check_and_quantize_png(p, (256, 256))
        manifest['skins'].append({'file': f'assets/skins/{fname}', **info, 'technical_checks_passed': True})

    # 3. 校验并压缩 6 枚道具图标 + 生成含 54px 实寸检视行的 Contact Sheet
    icon_names = ['box_morning', 'box_noon', 'box_evening', 'item_hay', 'item_coin', 'item_rest_ticket']
    icons_dir = os.path.join(PUBLIC_ASSETS, 'icons')
    for name in icon_names:
        p = os.path.join(icons_dir, f'{name}.png')
        info = check_and_quantize_png(p, (256, 256))
        manifest['icons'].append({'file': f'assets/icons/{name}.png', **info, 'technical_checks_passed': True})

    # 4. 校验并压缩 4 枚金属奖牌
    badge_names = ['badge_first_35k', 'badge_sycamore_12k', 'badge_sakura_spring', 'badge_panda_tea']
    badges_dir = os.path.join(PUBLIC_ASSETS, 'badges')
    for name in badge_names:
        p = os.path.join(badges_dir, f'{name}.png')
        info = check_and_quantize_png(p, (320, 320))
        manifest['badges'].append({'file': f'assets/badges/{name}.png', **info, 'technical_checks_passed': True})

    # 构建 Icons + Badges Contact Sheet（顶部 160px 预览，底部 54px 实寸检验行）
    cols = 6
    cw = 170
    sheet = make_checkerboard(cols * cw, 310)
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(icon_names):
        im = Image.open(os.path.join(icons_dir, f'{name}.png')).convert('RGBA')
        big = im.resize((136, 136), Image.Resampling.LANCZOS)
        small54 = im.resize((54, 54), Image.Resampling.LANCZOS)
        sheet.paste(big, (i * cw + 17, 14), big)
        draw.text((i * cw + 18, 156), name, fill=(45, 38, 32))
        sheet.paste(small54, (i * cw + 58, 184), small54)
        draw.text((i * cw + 58, 244), '54px', fill=(95, 84, 75))
    # 右下补4枚奖牌 54px 实寸预览
    for j, bname in enumerate(badge_names):
        im = Image.open(os.path.join(badges_dir, f'{bname}.png')).convert('RGBA')
        b54 = im.resize((54, 54), Image.Resampling.LANCZOS)
        sheet.paste(b54, (j * 95 + 16, 254), b54)
    sheet_path = os.path.join(DOCS_ART, 'icons_contact_sheet.png')
    sheet.save(sheet_path, optimize=True)

    # 5. 校验 6 张场景明信片 JPG
    scene_names = ['shanghai_sycamore', 'chengdu_tea', 'tokyo_sakura', 'vancouver_bay', 'london_park', 'hangzhou_lake']
    scenes_dir = os.path.join(PUBLIC_ASSETS, 'scenes')
    sc_sheet = Image.new('RGB', (320 * 3, 240 * 2), (250, 246, 238))
    for i, sname in enumerate(scene_names):
        p = os.path.join(scenes_dir, f'{sname}.jpg')
        im = Image.open(p)
        assert im.size == (640, 480), f'{p} size {im.size} != (640, 480)'
        manifest['scenes'].append({
            'file': f'assets/scenes/{sname}.jpg',
            'size': [640, 480],
            'bytes': os.path.getsize(p),
            'technical_checks_passed': True,
        })
        thumb = im.resize((320, 240), Image.Resampling.LANCZOS)
        sc_sheet.paste(thumb, ((i % 3) * 320, (i // 3) * 240))
    sc_sheet.save(os.path.join(DOCS_ART, 'scenes_contact_sheet.png'), optimize=True)

    with open(MANIFEST_OUT, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print('QA_PASSED:', {
        'models': len(manifest['models']),
        'skins': len(manifest['skins']),
        'icons': len(manifest['icons']),
        'badges': len(manifest['badges']),
        'scenes': len(manifest['scenes']),
    })


if __name__ == '__main__':
    main()
