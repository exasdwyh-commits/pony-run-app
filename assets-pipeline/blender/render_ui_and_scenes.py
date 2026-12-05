import math
import os
import sys
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    add_bevel,
    configure_cycles,
    create_camera,
    ensure_dir,
    hex_to_linear_rgba,
    make_pbr_material,
    point_at,
    reset_scene,
    set_smooth,
    setup_studio_lighting,
)

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ICONS_DIR = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'icons')
BADGES_DIR = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'badges')
SCENES_DIR = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'scenes')


def box(name, loc, scale, mat, rot=(0, 0, 0), bev=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    if bev > 0:
        add_bevel(o, width=bev, segments=2)
    return o


def cyl(name, loc, r, d, mat, rot=(0, 0, 0), verts=28, bev=0.015):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    if bev > 0:
        add_bevel(o, width=bev, segments=2)
    else:
        set_smooth(o)
    return o


def sph(name, loc, scale, mat, segs=20, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    set_smooth(o)
    return o


def torus(name, loc, maj, min_r, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj, minor_radius=min_r, major_segments=36, minor_segments=16, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    set_smooth(o)
    return o


def render_6_icons():
    os.makedirs(ICONS_DIR, exist_ok=True)
    items = ['box_morning', 'box_noon', 'box_evening', 'item_hay', 'item_coin', 'item_rest_ticket']

    for item in items:
        scene = reset_scene()
        configure_cycles(scene, width=256, height=256, samples=28, transparent=True)
        setup_studio_lighting(warm_energy=280.0, cool_energy=115.0, rim_energy=150.0)
        create_camera('IconCam', (1.95, -1.95, 1.55), target=(0, 0, 0.22), ortho_scale=1.55)

        wood = make_pbr_material('Wood', '#B8895C', roughness=0.68)
        wood_dark = make_pbr_material('WoodDark', '#8A5F3D', roughness=0.74)
        sage = make_pbr_material('Sage', '#4C8B5C', roughness=0.58)
        sage_light = make_pbr_material('SageLight', '#78B67A', roughness=0.62)
        terracotta = make_pbr_material('Terracotta', '#E06D44', roughness=0.52)
        gold = make_pbr_material('Gold', '#F0BE59', roughness=0.24, metallic=0.82)
        hay = make_pbr_material('Hay', '#E8C56B', roughness=0.82)
        cream = make_pbr_material('Cream', '#FFFDF8', roughness=0.45)

        if item in ('box_morning', 'box_noon', 'box_evening'):
            body_mat = wood if item == 'box_morning' else (sage if item == 'box_noon' else terracotta)
            lid_mat = wood_dark if item == 'box_morning' else (sage_light if item == 'box_noon' else gold)
            # 粗胖大块面箱身，确保 54px 清晰剪影
            box('ChestBase', (0, 0, 0.16), (0.84, 0.68, 0.44), body_mat, bev=0.04)
            box('ChestBandL', (-0.28, 0, 0.17), (0.09, 0.72, 0.46), gold, bev=0.015)
            box('ChestBandR', (0.28, 0, 0.17), (0.09, 0.72, 0.46), gold, bev=0.015)
            # 微掀开的箱盖，露出满满牧草/金穗
            box('ChestLid', (0, 0.12, 0.48), (0.88, 0.72, 0.16), lid_mat, rot=(-0.42, 0, 0), bev=0.04)
            box('ChestLock', (0, -0.35, 0.28), (0.16, 0.08, 0.16), gold, bev=0.02)
            # 探出箱口的饱满牧草束 / 麦穗
            for dx, dy, rz in [(-0.18, -0.06, 0.25), (0.02, -0.10, -0.08), (0.19, -0.05, -0.28)]:
                cyl(f'Grass_{dx}', (dx, dy, 0.42), 0.10, 0.36, sage_light if item != 'box_evening' else hay, rot=(0.25, rz, 0), verts=14, bev=0.025)
        elif item == 'item_hay':
            for rot_z, off_y in [(-0.26, -0.04), (0.24, 0.04)]:
                cyl(f'HayBundle_{rot_z}', (0, off_y, 0.22), 0.16, 0.88, hay, rot=(0, math.pi / 2 - 0.18, rot_z), verts=18, bev=0.04)
            torus('RopeBind', (0, 0, 0.22), 0.18, 0.036, terracotta, rot=(0, math.pi / 2, 0))
            sph('Sprout1', (0.22, -0.08, 0.36), (0.11, 0.06, 0.04), sage_light)
        elif item == 'item_coin':
            cyl('CoinDisc', (0, 0, 0.24), 0.46, 0.12, gold, rot=(math.pi / 2 - 0.15, 0, 0.25), verts=36, bev=0.025)
            torus('CoinRim', (0, 0, 0.24), 0.39, 0.04, gold, rot=(math.pi / 2 - 0.15, 0, 0.25))
            # 正面小马蹄浮雕
            torus('HoofMark', (-0.02, -0.06, 0.24), 0.17, 0.045, cream, rot=(math.pi / 2 - 0.15, 0, 0.25))
        elif item == 'item_rest_ticket':
            # 云朵+小伞休养日徽章
            for cx, cz, cr in [(-0.22, 0.18, 0.20), (0.0, 0.28, 0.25), (0.23, 0.18, 0.19), (0.0, 0.13, 0.22)]:
                sph(f'Cloud_{cx}', (cx, 0.02, cz), (cr, 0.16, cr), cream)
            # 前方一把小巧陶杏色晴雨伞
            cyl('UmbrellaStick', (0.04, -0.14, 0.20), 0.025, 0.48, wood_dark, rot=(0, -0.25, 0), verts=12, bev=0.005)
            sph('UmbrellaCanopy', (0.08, -0.16, 0.36), (0.28, 0.24, 0.13), terracotta)

        out = os.path.join(ICONS_DIR, f'{item}.png')
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)
        print('RENDERED_ICON:', item)


def render_4_badges():
    os.makedirs(BADGES_DIR, exist_ok=True)
    specs = [
        ('badge_first_35k', '#F0BE59', '#E06D44', '#FFFDF8', 'star'),
        ('badge_sycamore_12k', '#E8C56B', '#4C8B5C', '#F7E7B8', 'leaf'),
        ('badge_sakura_spring', '#E9B4B8', '#D87A90', '#FFF4F6', 'sakura'),
        ('badge_panda_tea', '#C9933B', '#3E7A65', '#F3DFC8', 'cup'),
    ]
    for bid, rim_hex, enamel_hex, relief_hex, motif in specs:
        scene = reset_scene()
        configure_cycles(scene, width=320, height=320, samples=32, transparent=True)
        setup_studio_lighting(warm_energy=290.0, cool_energy=120.0, rim_energy=165.0)
        create_camera('BadgeCam', (0.45, -2.05, 0.72), target=(0, 0, 0.28), ortho_scale=1.35)

        rim_mat = make_pbr_material('MetalRim', rim_hex, roughness=0.22, metallic=0.88)
        enamel_mat = make_pbr_material('Enamel', enamel_hex, roughness=0.28, metallic=0.1, coat_weight=0.7)
        relief_mat = make_pbr_material('Relief', relief_hex, roughness=0.26, metallic=0.75)

        # 金属底盘 + 烤漆凹槽 + 拉丝凸起外圈 + 顶部扣环
        cyl('MedalBase', (0, 0, 0.26), 0.48, 0.08, rim_mat, rot=(math.pi / 2, 0, 0), verts=48, bev=0.02)
        cyl('MedalEnamel', (0, -0.015, 0.26), 0.41, 0.075, enamel_mat, rot=(math.pi / 2, 0, 0), verts=48, bev=0.01)
        torus('MedalOuterRim', (0, -0.025, 0.26), 0.44, 0.045, rim_mat, rot=(math.pi / 2, 0, 0))
        torus('MedalLoop', (0, 0, 0.74), 0.09, 0.026, rim_mat, rot=(0, 0, 0))

        # 主题立体浮雕图案
        if motif == 'star':
            for k in range(5):
                ang = k * (2 * math.pi / 5) + math.pi / 2
                box(f'StarRay_{k}', (math.cos(ang) * 0.11, -0.06, 0.26 + math.sin(ang) * 0.11), (0.09, 0.05, 0.20), relief_mat, rot=(0, ang - math.pi / 2, 0), bev=0.015)
            sph('StarCore', (0, -0.07, 0.26), (0.12, 0.05, 0.12), relief_mat)
        elif motif == 'leaf':
            for ang, sx in [(0.0, 0.0), (0.62, -0.14), (-0.62, 0.14)]:
                sph(f'Leaf_{ang}', (sx, -0.065, 0.28), (0.11, 0.04, 0.21), relief_mat)
            cyl('LeafStem', (0, -0.065, 0.08), 0.024, 0.16, relief_mat, rot=(0, 0, 0), verts=12, bev=0.005)
        elif motif == 'sakura':
            for k in range(5):
                ang = k * (2 * math.pi / 5) + math.pi / 2
                sph(f'Petal_{k}', (math.cos(ang) * 0.15, -0.065, 0.26 + math.sin(ang) * 0.15), (0.11, 0.04, 0.13), relief_mat)
            sph('SakuraCenter', (0, -0.08, 0.26), (0.07, 0.04, 0.07), rim_mat)
        elif motif == 'cup':
            cyl('CupBody', (0, -0.065, 0.22), 0.18, 0.16, relief_mat, rot=(0.15, 0, 0), verts=24, bev=0.02)
            cyl('Saucer', (0, -0.065, 0.13), 0.25, 0.035, rim_mat, rot=(0.15, 0, 0), verts=24, bev=0.01)

        out = os.path.join(BADGES_DIR, f'{bid}.png')
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)
        print('RENDERED_BADGE:', bid)


def render_6_scenes():
    os.makedirs(SCENES_DIR, exist_ok=True)
    scenes_spec = [
        ('shanghai_sycamore', '#FCE2C2', '#FFF3DF', '#B8956A', '#9BB072', '#D47B4E', 'sycamore'),
        ('chengdu_tea', '#FFEED6', '#F7E7CE', '#8C6239', '#67996B', '#E06D44', 'tea'),
        ('tokyo_sakura', '#FCE4EC', '#FFF7F9', '#77A8BE', '#8AB886', '#F4A6B8', 'sakura'),
        ('vancouver_bay', '#F4AE7C', '#FCE5BE', '#5D8AA0', '#5E8A65', '#F7CB69', 'bay'),
        ('london_park', '#D9EAF0', '#F0F6F8', '#C9BC9E', '#588C5D', '#B0754E', 'park'),
        ('hangzhou_lake', '#D6ECE8', '#FAF6EE', '#86B8BD', '#669E6E', '#E3DDD0', 'lake'),
    ]

    for sid, sky_hex, fill_hex, ground_hex, foliage_hex, accent_hex, kind in scenes_spec:
        scene = reset_scene()
        configure_cycles(scene, width=640, height=480, samples=28, transparent=False)

        world = bpy.data.worlds.new('SceneWorld')
        scene.world = world
        world.node_tree.nodes['Background'].inputs[0].default_value = hex_to_linear_rgba(sky_hex)
        world.node_tree.nodes['Background'].inputs[1].default_value = 0.85

        # 冷暖双色温阳光 + 天光
        sun_d = bpy.data.lights.new('SunKey', type='SUN')
        sun_d.energy = 3.2
        sun_d.color = hex_to_linear_rgba('#FFE6C4')[:3]
        sun_o = bpy.data.objects.new('SunKey', sun_d)
        sun_o.location = (4, -4, 6)
        bpy.context.collection.objects.link(sun_o)
        point_at(sun_o, (0, 0, 0.5))

        cool_d = bpy.data.lights.new('CoolArea', type='AREA')
        cool_d.energy = 120.0
        cool_d.size = 5.0
        cool_d.color = hex_to_linear_rgba('#CFE6FA')[:3]
        cool_o = bpy.data.objects.new('CoolArea', cool_d)
        cool_o.location = (-4.5, -2.5, 3.0)
        bpy.context.collection.objects.link(cool_o)
        point_at(cool_o, (0, 0, 0.4))

        m_ground = make_pbr_material('Gnd', ground_hex, roughness=0.86)
        m_foliage = make_pbr_material('Fol', foliage_hex, roughness=0.80)
        m_accent = make_pbr_material('Acc', accent_hex, roughness=0.58)
        m_wood = make_pbr_material('Wood', '#825B3E', roughness=0.78)
        m_cream = make_pbr_material('Cream', '#FFFDF8', roughness=0.45)

        # 地面与前景通道
        box('Ground', (0, 2.0, -0.2), (14.0, 14.0, 0.4), m_ground, bev=0)

        if kind == 'sycamore':
            box('Sidewalk', (0, 1.5, 0.02), (2.4, 10.0, 0.05), m_cream, bev=0.01)
            for y in [0.6, 2.6, 4.6]:
                for sx in [-1.5, 1.5]:
                    cyl(f'Trunk_{sx}_{y}', (sx, y, 0.9), 0.13, 1.8, m_wood, verts=12, bev=0.01)
                    sph(f'Crown_{sx}_{y}', (sx * 0.88, y, 2.1), (0.85, 0.85, 0.65), m_foliage)
            # 砖红洋房剪影与咖啡小圆桌
            box('BrickVilla', (2.6, 3.8, 1.2), (2.2, 2.4, 2.4), m_accent, bev=0.03)
            cyl('CafeTable', (-0.65, 1.2, 0.38), 0.34, 0.04, m_cream, verts=20, bev=0.01)
            cyl('CafeLeg', (-0.65, 1.2, 0.19), 0.04, 0.38, m_wood, verts=12, bev=0)
        elif kind == 'tea':
            box('TableTop', (0, 0.8, 0.05), (3.8, 2.8, 0.1), m_wood, bev=0.02)
            cyl('Plate', (-0.42, 0.6, 0.14), 0.38, 0.05, m_cream, verts=28, bev=0.015)
            sph('Bun1', (-0.50, 0.55, 0.21), (0.11, 0.11, 0.08), m_accent)
            sph('Bun2', (-0.30, 0.65, 0.21), (0.10, 0.10, 0.08), m_foliage)
            cyl('TeaCup', (0.45, 0.65, 0.19), 0.16, 0.16, m_foliage, verts=24, bev=0.02)
            cyl('TeaSaucer', (0.45, 0.65, 0.11), 0.24, 0.03, m_cream, verts=24, bev=0.01)
            for bx in [-1.4, -1.0, 1.1, 1.4]:
                cyl(f'Bamboo_{bx}', (bx, 2.6, 1.3), 0.06, 2.8, m_foliage, verts=12, bev=0)
        elif kind == 'sakura':
            # 清澈河道与木小桥
            box('Water', (0, 2.0, 0.01), (4.0, 12.0, 0.04), m_ground, bev=0)
            box('BankL', (-2.8, 2.0, 0.08), (2.2, 12.0, 0.16), m_foliage, bev=0.02)
            box('BankR', (2.8, 2.0, 0.08), (2.2, 12.0, 0.16), m_foliage, bev=0.02)
            box('SakuraBridge', (0, 2.4, 0.22), (4.6, 0.9, 0.08), m_wood, bev=0.015)
            for bx, by in [(-1.9, 1.2), (-2.1, 3.2), (1.9, 1.6), (2.0, 3.5)]:
                cyl(f'STrunk_{bx}_{by}', (bx, by, 0.85), 0.11, 1.6, m_wood, verts=12, bev=0.01)
                sph(f'SBlossom_{bx}_{by}', (bx * 0.82, by, 1.9), (0.95, 0.85, 0.62), m_accent)
        elif kind == 'bay':
            box('Boardwalk', (0, 0.5, 0.06), (3.1, 7.2, 0.12), m_wood, bev=0.02)
            for ry in [-0.6, 0.8, 2.2, 3.6]:
                cyl(f'PierPostL_{ry}', (-1.45, ry, 0.42), 0.07, 0.82, m_wood, verts=12, bev=0.01)
                cyl(f'PierPostR_{ry}', (1.45, ry, 0.42), 0.07, 0.82, m_wood, verts=12, bev=0.01)
            box('PierRailL', (-1.45, 1.5, 0.72), (0.08, 4.6, 0.07), m_cream, bev=0.01)
            box('PierRailR', (1.45, 1.5, 0.72), (0.08, 4.6, 0.07), m_cream, bev=0.01)
            sph('SunDisk', (0.1, 7.8, 1.65), (0.68, 0.25, 0.68), m_accent)
            sph('Mountain1', (-2.4, 6.4, 0.55), (2.5, 1.4, 1.15), m_foliage)
            sph('Mountain2', (2.2, 6.6, 0.45), (2.5, 1.4, 0.95), m_foliage)
        elif kind == 'park':
            box('Path', (0, 1.8, 0.02), (2.0, 11.0, 0.05), m_ground, bev=0.01)
            box('MeadowL', (-3.2, 1.8, 0.01), (4.4, 11.0, 0.05), m_foliage, bev=0)
            box('MeadowR', (3.2, 1.8, 0.01), (4.4, 11.0, 0.05), m_foliage, bev=0)
            # 公园原木长椅（含扎实落地椅腿与扶手）
            box('BenchSeat', (-1.4, 1.5, 0.28), (0.55, 1.1, 0.06), m_accent, bev=0.015)
            box('BenchBack', (-1.62, 1.5, 0.48), (0.06, 1.1, 0.34), m_accent, bev=0.01)
            for by in [1.05, 1.95]:
                box(f'BenchLegF_{by}', (-1.20, by, 0.14), (0.07, 0.07, 0.28), m_wood, bev=0.008)
                box(f'BenchLegB_{by}', (-1.58, by, 0.14), (0.07, 0.07, 0.28), m_wood, bev=0.008)
            for ty in [0.8, 2.8, 4.8]:
                cyl(f'PTrunk_{ty}', (1.8, ty, 0.9), 0.12, 1.8, m_wood, verts=12, bev=0.01)
                sph(f'PLeaf_{ty}', (1.7, ty, 2.0), (0.85, 0.85, 0.7), m_foliage)
        elif kind == 'lake':
            # 西湖石拱桥（无缝石栏柱 + 岸边垂柳簇）
            box('ArchSpan', (0, 2.6, 0.44), (3.2, 0.82, 0.16), m_accent, bev=0.025)
            box('ArchRampL', (-1.85, 2.6, 0.24), (1.35, 0.80, 0.14), m_accent, rot=(0, -0.30, 0), bev=0.02)
            box('ArchRampR', (1.85, 2.6, 0.24), (1.35, 0.80, 0.14), m_accent, rot=(0, 0.30, 0), bev=0.02)
            for px in [-1.4, -0.5, 0.5, 1.4]:
                box(f'BridgePillar_{px}', (px, 2.24, 0.62), (0.12, 0.12, 0.30), m_cream, bev=0.015)
            sph('DistantHill', (0.8, 6.4, 0.4), (3.4, 1.2, 0.9), m_foliage)
            cyl('WillowTrunk', (-2.1, 0.8, 1.0), 0.14, 2.1, m_wood, rot=(0, 0.22, 0), verts=12, bev=0.01)
            for lx, lz, rad in [(-1.55, 2.15, 0.65), (-1.20, 1.75, 0.42), (-1.75, 1.65, 0.45)]:
                sph(f'WillowCanopy_{lx}_{lz}', (lx, 0.8, lz), (rad, rad * 0.8, rad * 1.15), m_foliage)

        create_camera('SceneCam', (0.0, -2.5, 1.15), target=(0.0, 2.4, 0.65), lens=34.0)
        out = os.path.join(SCENES_DIR, f'{sid}.jpg')
        scene.render.image_settings.file_format = 'JPEG'
        scene.render.image_settings.quality = 92
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)
        print('RENDERED_SCENE:', sid)


if __name__ == '__main__':
    render_6_icons()
    render_4_badges()
    render_6_scenes()
