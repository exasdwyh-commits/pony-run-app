import math
import os
import sys
import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    add_bevel,
    add_subsurf,
    configure_cycles,
    create_camera,
    create_empty,
    ensure_dir,
    hex_to_linear_rgba,
    link_obj,
    make_pbr_material,
    point_at,
    reset_scene,
    set_smooth,
    setup_studio_lighting,
    update_material_color,
)

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GLB_OUT = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'models', 'pony_base.glb')
TURNAROUND_OUT = os.path.join(REPO_ROOT, 'docs', 'art', 'pony_ip_turnaround.png')
SKINS_OUT_DIR = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'skins')

# 与 packages/shared/src/skins.ts 完全同步的 10 套纯外观调色板
SKIN_SETS = [
    {
        'set_id': 'set_01_morning_oat',
        'accessory': 'acc_daisy',
        'coat': '#F3DFC8', 'coatShade': '#DFC09F', 'mane': '#8C583A', 'maneHighlight': '#A97150',
        'saddle': '#E06D44', 'saddleTrim': '#FAF6EE', 'accessoryColor': '#F5C451',
    },
    {
        'set_id': 'set_02_sycamore_autumn',
        'accessory': 'acc_scarf_plaid',
        'coat': '#C98A5B', 'coatShade': '#A86B40', 'mane': '#4E3529', 'maneHighlight': '#6E4C3C',
        'saddle': '#4C8B5C', 'saddleTrim': '#E8D5A7', 'accessoryColor': '#D4623F',
    },
    {
        'set_id': 'set_03_sakura_cloud',
        'accessory': 'acc_petal_crown',
        'coat': '#FFF2EE', 'coatShade': '#F2D7D0', 'mane': '#E38FA3', 'maneHighlight': '#F4B6C4',
        'saddle': '#D46A84', 'saddleTrim': '#FFF8F6', 'accessoryColor': '#F7A8B8',
    },
    {
        'set_id': 'set_04_matcha_breeze',
        'accessory': 'acc_straw_hat',
        'coat': '#FAF5E8', 'coatShade': '#E6DEC8', 'mane': '#55875A', 'maneHighlight': '#77AA7B',
        'saddle': '#C7A97B', 'saddleTrim': '#FAF6EE', 'accessoryColor': '#DFC07F',
    },
    {
        'set_id': 'set_05_sunset_caramel',
        'accessory': 'acc_sunglasses',
        'coat': '#DCA26B', 'coatShade': '#BD7E46', 'mane': '#7C3E26', 'maneHighlight': '#B05D38',
        'saddle': '#7A4F6D', 'saddleTrim': '#F6C270', 'accessoryColor': '#3B2F2F',
    },
    {
        'set_id': 'set_06_blueberry_salt',
        'accessory': 'acc_sailor_kerchief',
        'coat': '#E3ECF2', 'coatShade': '#C4D4E0', 'mane': '#3E5B7D', 'maneHighlight': '#5F82A8',
        'saddle': '#4E82A6', 'saddleTrim': '#FFFFFF', 'accessoryColor': '#E06D44',
    },
    {
        'set_id': 'set_07_lavender_field',
        'accessory': 'acc_bell_ribbon',
        'coat': '#F2ECF7', 'coatShade': '#DBD0E8', 'mane': '#7E65A3', 'maneHighlight': '#A38BC4',
        'saddle': '#69518E', 'saddleTrim': '#F4DFB6', 'accessoryColor': '#E3B76B',
    },
    {
        'set_id': 'set_08_honey_peach',
        'accessory': 'acc_clover_pin',
        'coat': '#FAD8C5', 'coatShade': '#E8B69B', 'mane': '#D97B59', 'maneHighlight': '#F09D7C',
        'saddle': '#E06D44', 'saddleTrim': '#FFF3E4', 'accessoryColor': '#539B62',
    },
    {
        'set_id': 'set_09_starry_camp',
        'accessory': 'acc_lantern_tag',
        'coat': '#EAE6DF', 'coatShade': '#CBC4B8', 'mane': '#2B3A55', 'maneHighlight': '#4C628A',
        'saddle': '#C9933B', 'saddleTrim': '#FAF6EE', 'accessoryColor': '#F9D66D',
    },
    {
        'set_id': 'set_10_laurel_gala',
        'accessory': 'acc_laurel_wreath',
        'coat': '#FAF0DC', 'coatShade': '#E3CFA9', 'mane': '#C9933B', 'maneHighlight': '#ECC36E',
        'saddle': '#BA4B37', 'saddleTrim': '#F3CA6B', 'accessoryColor': '#54965F',
    },
]


def create_curve_tube(name, points, radii, mat, parent, resolution=10, bevel_res=6):
    curve_data = bpy.data.curves.new(name=f'{name}_Curve', type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = resolution
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(points) - 1)
    for i, (pt, rad) in enumerate(zip(points, radii)):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[i].radius = rad
    spline.use_endpoint_u = True

    curve_obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(curve_obj)
    bpy.context.view_layer.objects.active = curve_obj
    curve_obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    mesh_obj = bpy.context.active_object
    mesh_obj.name = name
    mesh_obj.data.materials.append(mat)
    link_obj(mesh_obj, parent)
    return mesh_obj


def add_sphere(name, location, scale, mat, parent, subsurf=1, segs=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    if subsurf > 0:
        add_subsurf(obj, levels=subsurf, render_levels=subsurf)
    link_obj(obj, parent)
    return obj


def add_cylinder(name, location, radius, depth, mat, parent, rotation=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    link_obj(obj, parent)
    return obj


def build_pony_assembly():
    mats = {
        'coat': make_pbr_material('Mat_Coat', '#F3DFC8', roughness=0.80, subsurface=0.12),
        'coatShade': make_pbr_material('Mat_CoatShade', '#DFC09F', roughness=0.82, subsurface=0.08),
        'mane': make_pbr_material('Mat_Mane', '#8C583A', roughness=0.72),
        'maneHighlight': make_pbr_material('Mat_ManeHighlight', '#A97150', roughness=0.68),
        'saddle': make_pbr_material('Mat_Saddle', '#E06D44', roughness=0.65),
        'saddleTrim': make_pbr_material('Mat_SaddleTrim', '#FAF6EE', roughness=0.55),
        'accessory': make_pbr_material('Mat_Accessory', '#F5C451', roughness=0.45, metallic=0.15),
        'eye': make_pbr_material('Mat_Eye', '#231C18', roughness=0.06, specular=0.8, coat_weight=0.6),
        'shine': make_pbr_material('Mat_EyeShine', '#FFFDF8', roughness=0.1, emission_hex='#FFFDF8', emission_strength=0.35),
        'blush': make_pbr_material('Mat_Blush', '#F29B8E', roughness=0.88),
        'innerEar': make_pbr_material('Mat_InnerEar', '#F3B4AF', roughness=0.85),
        'petalWhite': make_pbr_material('Mat_PetalWhite', '#FFFDF8', roughness=0.62),
        'goldMetal': make_pbr_material('Mat_GoldMetal', '#F2C15A', roughness=0.26, metallic=0.82),
        'lanternGlow': make_pbr_material('Mat_LanternGlow', '#FFE694', roughness=0.2, emission_hex='#FFCF5C', emission_strength=1.8),
    }

    root = create_empty('PonyRoot', (0, 0, 0))
    body_pivot = create_empty('BodyPivot', (0, 0, 0.44), root)

    # 1. 圆润躯干 + 胸脯 + 臀部（光滑融合三头身潮玩比例）
    add_sphere('Mesh_Body_Coat', (-0.01, 0, 0.0), (0.295, 0.20, 0.18), mats['coat'], body_pivot, subsurf=1)
    add_sphere('Mesh_Chest_Coat', (0.145, 0, 0.025), (0.165, 0.175, 0.16), mats['coat'], body_pivot, subsurf=1)
    add_sphere('Mesh_Rump_Coat', (-0.165, 0, 0.02), (0.175, 0.185, 0.17), mats['coat'], body_pivot, subsurf=1)
    add_sphere('Mesh_Belly_CoatShade', (-0.01, 0, -0.06), (0.215, 0.15, 0.115), mats['coatShade'], body_pivot, subsurf=0)

    # 2. 手工马鞍 + 连续边框 + 侧翼马镫皮带（零穿模无缝连接）
    saddle = add_sphere('Mesh_Saddle', (-0.02, 0, 0.118), (0.172, 0.186, 0.092), mats['saddle'], body_pivot, subsurf=1)
    saddle.rotation_euler = (0, 0.03, 0)
    trim = add_sphere('Mesh_SaddleTrim', (-0.02, 0, 0.102), (0.184, 0.198, 0.092), mats['saddleTrim'], body_pivot, subsurf=1)
    trim.rotation_euler = (0, 0.03, 0)
    for side, sy in [('L', 1), ('R', -1)]:
        flap = add_sphere(f'Mesh_SaddleFlap_{side}', (-0.02, sy * 0.165, 0.078), (0.115, 0.042, 0.108), mats['saddle'], body_pivot, subsurf=1)
        flap.rotation_euler = (sy * -0.18, 0, 0)

    # 3. 四条无缝胶囊萌腿与圆润马蹄（关节深嵌躯干内部消除断层环，脚底精准贴合 Z=0）
    leg_positions = [
        ('FL', (0.145, 0.098, -0.06)),
        ('FR', (0.145, -0.098, -0.06)),
        ('BL', (-0.165, 0.098, -0.06)),
        ('BR', (-0.165, -0.098, -0.06)),
    ]
    leg_pivots = {}
    for code, pos in leg_positions:
        lp = create_empty(f'LegPivot_{code}', pos, body_pivot)
        leg_pivots[code] = lp
        add_sphere(f'Mesh_Shoulder_{code}_Coat', (0, 0, -0.02), (0.068, 0.068, 0.072), mats['coat'], lp, subsurf=0, segs=18, rings=12)
        leg = add_cylinder(f'Mesh_Leg_{code}_Coat', (0, 0, -0.17), 0.056, 0.30, mats['coat'], lp, verts=22)
        add_bevel(leg, width=0.014, segments=2)
        hoof = add_cylinder(f'Mesh_Hoof_{code}_Mane', (0, 0, -0.345), 0.061, 0.07, mats['mane'], lp, verts=22)
        add_bevel(hoof, width=0.018, segments=2)

    # 4. 蓬松分段尾巴
    tail_pivot = create_empty('TailPivot', (-0.29, 0, 0.075), body_pivot)
    create_curve_tube(
        'Mesh_Tail_Mane',
        [(-0.01, 0, 0.0), (-0.12, 0, 0.005), (-0.19, 0, -0.10), (-0.13, 0, -0.21)],
        [0.044, 0.082, 0.098, 0.046],
        mats['mane'],
        tail_pivot,
    )
    create_curve_tube(
        'Mesh_Tail_Highlight',
        [(-0.02, 0, 0.025), (-0.11, 0.022, 0.02), (-0.16, 0.028, -0.08)],
        [0.028, 0.050, 0.036],
        mats['maneHighlight'],
        tail_pivot,
    )

    # 5. 顺滑融合颈部与头部枢轴（零间隙深嵌入融合）
    neck_pivot = create_empty('NeckPivot', (0.155, 0, 0.075), body_pivot)
    neck = add_sphere('Mesh_Neck_Coat', (0.035, 0, 0.095), (0.145, 0.145, 0.185), mats['coat'], neck_pivot, subsurf=1)
    neck.rotation_euler = (0, 0.20, 0)

    head_pivot = create_empty('HeadPivot', (0.055, 0, 0.165), neck_pivot)

    add_sphere('Mesh_Head_Coat', (0.03, 0, 0.06), (0.205, 0.19, 0.185), mats['coat'], head_pivot, subsurf=1)
    add_sphere('Mesh_Muzzle_CoatShade', (0.19, 0, 0.01), (0.105, 0.115, 0.092), mats['coatShade'], head_pivot, subsurf=1)

    add_sphere('Mesh_NostrilL', (0.278, 0.035, 0.03), (0.013, 0.011, 0.013), mats['eye'], head_pivot, subsurf=0, segs=12, rings=8)
    add_sphere('Mesh_NostrilR', (0.278, -0.035, 0.03), (0.013, 0.011, 0.013), mats['eye'], head_pivot, subsurf=0, segs=12, rings=8)

    for side, sy in [('L', 1), ('R', -1)]:
        eye = add_sphere(
            f'Mesh_Eye_{side}',
            (0.148, sy * 0.132, 0.085),
            (0.030, 0.024, 0.040),
            mats['eye'],
            head_pivot,
            subsurf=0,
            segs=16,
            rings=12,
        )
        eye.rotation_euler = (0, 0, sy * -0.24)
        add_sphere(
            f'Mesh_EyeShine_{side}',
            (0.165, sy * 0.139, 0.098),
            (0.011, 0.010, 0.013),
            mats['shine'],
            head_pivot,
            subsurf=0,
            segs=10,
            rings=8,
        )
        blush = add_sphere(
            f'Mesh_Blush_{side}',
            (0.145, sy * 0.155, 0.018),
            (0.042, 0.016, 0.024),
            mats['blush'],
            head_pivot,
            subsurf=0,
            segs=14,
            rings=10,
        )
        blush.rotation_euler = (0, 0, sy * -0.2)

        ear = add_sphere(
            f'Mesh_Ear_{side}_Coat',
            (-0.04, sy * 0.115, 0.245),
            (0.045, 0.034, 0.088),
            mats['coat'],
            head_pivot,
            subsurf=0,
            segs=14,
            rings=10,
        )
        ear.rotation_euler = (sy * 0.28, -0.18, 0)
        inner = add_sphere(
            f'Mesh_EarInner_{side}',
            (-0.025, sy * 0.118, 0.24),
            (0.024, 0.018, 0.056),
            mats['innerEar'],
            head_pivot,
            subsurf=0,
            segs=10,
            rings=8,
        )
        inner.rotation_euler = (sy * 0.28, -0.18, 0)

    create_curve_tube(
        'Mesh_Bangs_Mane',
        [(0.00, 0.0, 0.245), (0.09, 0.02, 0.238), (0.16, 0.04, 0.175), (0.17, 0.07, 0.125)],
        [0.058, 0.070, 0.054, 0.024],
        mats['maneHighlight'],
        head_pivot,
    )
    create_curve_tube(
        'Mesh_Bangs_Side_Mane',
        [(0.01, -0.02, 0.235), (0.10, -0.05, 0.215), (0.15, -0.08, 0.15)],
        [0.050, 0.058, 0.026],
        mats['mane'],
        head_pivot,
    )
    create_curve_tube(
        'Mesh_NeckMane_Main',
        [(-0.01, 0.005, 0.245), (-0.11, 0.015, 0.15), (-0.14, 0.025, 0.01), (-0.125, 0.02, -0.13)],
        [0.070, 0.088, 0.082, 0.046],
        mats['mane'],
        head_pivot,
    )
    create_curve_tube(
        'Mesh_NeckMane_Lock',
        [(-0.02, -0.025, 0.22), (-0.105, -0.035, 0.10), (-0.12, -0.04, -0.04)],
        [0.056, 0.068, 0.038],
        mats['maneHighlight'],
        head_pivot,
    )

    # 7. 10 款独立 3D 配饰节点（按 Acc_<accessory_id> 精准命名）
    accessories = {}

    def make_acc_group(acc_id, parent):
        grp = create_empty(f'Acc_{acc_id}', (0, 0, 0), parent)
        accessories[acc_id] = grp
        return grp

    # (1) 小雏菊发饰
    g_daisy = make_acc_group('acc_daisy', head_pivot)
    daisy_center = Vector((0.02, 0.148, 0.205))
    add_sphere('Daisy_Core', daisy_center, (0.026, 0.018, 0.026), mats['accessory'], g_daisy, subsurf=0, segs=12, rings=8)
    for k in range(6):
        ang = k * (math.pi / 3)
        pt = daisy_center + Vector((math.cos(ang) * 0.034, 0.004, math.sin(ang) * 0.034))
        add_sphere(f'Daisy_Petal_{k}', pt, (0.018, 0.010, 0.018), mats['petalWhite'], g_daisy, subsurf=0, segs=10, rings=6)

    # (2) 绕颈格纹围巾
    g_scarf = make_acc_group('acc_scarf_plaid', neck_pivot)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.128, minor_radius=0.032, location=(0.015, 0, 0.02), rotation=(0, 0.24, 0))
    scarf_ring = bpy.context.active_object
    scarf_ring.name = 'Scarf_Ring'
    scarf_ring.data.materials.append(mats['accessory'])
    link_obj(scarf_ring, g_scarf)
    create_curve_tube('Scarf_Tail', [(0.11, -0.03, 0.01), (0.16, -0.05, -0.07), (0.18, -0.06, -0.15)], [0.028, 0.032, 0.022], mats['accessory'], g_scarf)

    # (3) 樱花花冠
    g_petal = make_acc_group('acc_petal_crown', head_pivot)
    for idx, (px, py, pz) in enumerate([(-0.01, -0.08, 0.235), (0.03, -0.03, 0.252), (0.04, 0.03, 0.254), (0.00, 0.08, 0.238)]):
        add_sphere(f'Sakura_Blossom_{idx}', (px, py, pz), (0.034, 0.034, 0.020), mats['accessory'], g_petal, subsurf=0, segs=12, rings=8)
        add_sphere(f'Sakura_Center_{idx}', (px + 0.005, py, pz + 0.016), (0.012, 0.012, 0.010), mats['petalWhite'], g_petal, subsurf=0, segs=8, rings=6)

    # (4) 编织草帽
    g_hat = make_acc_group('acc_straw_hat', head_pivot)
    brim = add_cylinder('Hat_Brim', (0.01, 0, 0.235), 0.21, 0.018, mats['accessory'], g_hat, rotation=(0, -0.14, 0), verts=28)
    add_bevel(brim, width=0.006, segments=2)
    add_cylinder('Hat_Crown', (-0.01, 0, 0.275), 0.115, 0.085, mats['accessory'], g_hat, rotation=(0, -0.14, 0), verts=24)
    add_cylinder('Hat_Ribbon', (-0.005, 0, 0.248), 0.120, 0.024, mats['saddle'], g_hat, rotation=(0, -0.14, 0), verts=24)

    # (5) 复古墨镜
    g_glass = make_acc_group('acc_sunglasses', head_pivot)
    for side, sy in [('L', 1), ('R', -1)]:
        lens = add_cylinder(f'Glass_Lens_{side}', (0.185, sy * 0.115, 0.088), 0.046, 0.018, mats['accessory'], g_glass, rotation=(0, math.pi / 2, sy * -0.22), verts=20)
        add_bevel(lens, width=0.005, segments=2)
    add_cylinder('Glass_Bridge', (0.205, 0, 0.095), 0.009, 0.13, mats['goldMetal'], g_glass, rotation=(math.pi / 2, 0, 0), verts=10)

    # (6) 海军小领巾
    g_kerchief = make_acc_group('acc_sailor_kerchief', neck_pivot)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.122, minor_radius=0.022, location=(0.015, 0, 0.025), rotation=(0, 0.26, 0))
    k_ring = bpy.context.active_object
    k_ring.name = 'Kerchief_Band'
    k_ring.data.materials.append(mats['accessory'])
    link_obj(k_ring, g_kerchief)
    knot = add_sphere('Kerchief_Knot', (0.132, 0, -0.01), (0.032, 0.044, 0.042), mats['accessory'], g_kerchief, subsurf=0, segs=12, rings=8)
    knot.rotation_euler = (0, 0.35, 0)

    # (7) 金色铃铛项圈
    g_bell = make_acc_group('acc_bell_ribbon', neck_pivot)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.124, minor_radius=0.018, location=(0.015, 0, 0.025), rotation=(0, 0.25, 0))
    b_band = bpy.context.active_object
    b_band.name = 'Bell_Collar'
    b_band.data.materials.append(mats['saddle'])
    link_obj(b_band, g_bell)
    add_sphere('Bell_Sphere', (0.138, 0, -0.02), (0.038, 0.038, 0.038), mats['goldMetal'], g_bell, subsurf=0, segs=18, rings=12)

    # (8) 四叶草发卡
    g_clover = make_acc_group('acc_clover_pin', head_pivot)
    cl_base = Vector((0.02, 0.15, 0.20))
    for ang_deg in [0, 120, 240]:
        rad = math.radians(ang_deg)
        add_sphere(
            f'Clover_Leaf_{ang_deg}',
            cl_base + Vector((math.cos(rad) * 0.026, 0.006, math.sin(rad) * 0.026)),
            (0.024, 0.012, 0.024),
            mats['accessory'],
            g_clover,
            subsurf=0,
            segs=10,
            rings=6,
        )

    # (9) 露营小灯挂坠
    g_lantern = make_acc_group('acc_lantern_tag', neck_pivot)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.124, minor_radius=0.016, location=(0.015, 0, 0.025), rotation=(0, 0.25, 0))
    l_band = bpy.context.active_object
    l_band.name = 'Lantern_Collar'
    l_band.data.materials.append(mats['saddle'])
    link_obj(l_band, g_lantern)
    add_cylinder('Lantern_Cap', (0.145, 0, -0.025), 0.032, 0.018, mats['goldMetal'], g_lantern, verts=14)
    add_sphere('Lantern_Glass', (0.145, 0, -0.052), (0.030, 0.030, 0.032), mats['lanternGlow'], g_lantern, subsurf=0, segs=14, rings=10)

    # (10) 桂冠金环
    g_laurel = make_acc_group('acc_laurel_wreath', head_pivot)
    for k in range(-3, 4):
        ang = k * 0.32
        lx = 0.02 + math.cos(ang) * 0.145
        ly = math.sin(ang) * 0.155
        leaf = add_sphere(f'Laurel_Leaf_{k}', (lx, ly, 0.228), (0.032, 0.018, 0.012), mats['accessory'], g_laurel, subsurf=0, segs=10, rings=6)
        leaf.rotation_euler = (0, -0.25, ang)

    return {
        'root': root,
        'body': body_pivot,
        'legs': leg_pivots,
        'tail': tail_pivot,
        'neck': neck_pivot,
        'head': head_pivot,
        'mats': mats,
        'accessories': accessories,
    }


def push_action_track(obj, clip_name, keyframes):
    """
    keyframes: list of (frame, attr, value_tuple)
    写入独立 Action 并推送到同名 NLA Track，导出 GLB 后所有关节合为同一名称剪辑。
    """
    if obj.animation_data is None:
        obj.animation_data_create()
    act = bpy.data.actions.new(name=f'{obj.name}_{clip_name}')
    obj.animation_data.action = act
    for frame, attr, val in keyframes:
        setattr(obj, attr, val)
        obj.keyframe_insert(data_path=attr, frame=frame)
    track = obj.animation_data.nla_tracks.new()
    track.name = clip_name
    track.strips.new(clip_name, 1, act)
    obj.animation_data.action = None


def author_pony_animations(rig):
    body = rig['body']
    legs = rig['legs']
    tail = rig['tail']
    neck = rig['neck']
    head = rig['head']

    # --- Clip 1: Idle (1..49 frames, 24fps) ---
    push_action_track(body, 'Idle', [
        (1, 'location', (0, 0, 0.44)),
        (25, 'location', (0, 0, 0.452)),
        (49, 'location', (0, 0, 0.44)),
    ])
    push_action_track(head, 'Idle', [
        (1, 'rotation_euler', (0.0, 0.0, 0.0)),
        (16, 'rotation_euler', (0.04, 0.05, 0.04)),
        (34, 'rotation_euler', (-0.04, -0.02, -0.04)),
        (49, 'rotation_euler', (0.0, 0.0, 0.0)),
    ])
    push_action_track(tail, 'Idle', [
        (1, 'rotation_euler', (0.0, 0.0, -0.14)),
        (25, 'rotation_euler', (0.0, 0.08, 0.14)),
        (49, 'rotation_euler', (0.0, 0.0, -0.14)),
    ])

    # --- Clip 2: Trot (1..25 frames, 24fps) ---
    push_action_track(body, 'Trot', [
        (1, 'location', (0, 0, 0.44)),
        (7, 'location', (0, 0, 0.485)),
        (13, 'location', (0, 0, 0.44)),
        (19, 'location', (0, 0, 0.485)),
        (25, 'location', (0, 0, 0.44)),
    ])
    push_action_track(legs['FL'], 'Trot', [
        (1, 'rotation_euler', (0, 0.42, 0)),
        (13, 'rotation_euler', (0, -0.42, 0)),
        (25, 'rotation_euler', (0, 0.42, 0)),
    ])
    push_action_track(legs['BR'], 'Trot', [
        (1, 'rotation_euler', (0, 0.42, 0)),
        (13, 'rotation_euler', (0, -0.42, 0)),
        (25, 'rotation_euler', (0, 0.42, 0)),
    ])
    push_action_track(legs['FR'], 'Trot', [
        (1, 'rotation_euler', (0, -0.42, 0)),
        (13, 'rotation_euler', (0, 0.42, 0)),
        (25, 'rotation_euler', (0, -0.42, 0)),
    ])
    push_action_track(legs['BL'], 'Trot', [
        (1, 'rotation_euler', (0, -0.42, 0)),
        (13, 'rotation_euler', (0, 0.42, 0)),
        (25, 'rotation_euler', (0, -0.42, 0)),
    ])
    push_action_track(neck, 'Trot', [
        (1, 'rotation_euler', (0, 0.06, 0)),
        (7, 'rotation_euler', (0, -0.05, 0)),
        (13, 'rotation_euler', (0, 0.06, 0)),
        (19, 'rotation_euler', (0, -0.05, 0)),
        (25, 'rotation_euler', (0, 0.06, 0)),
    ])
    push_action_track(tail, 'Trot', [
        (1, 'rotation_euler', (0, 0.15, -0.18)),
        (13, 'rotation_euler', (0, -0.05, 0.18)),
        (25, 'rotation_euler', (0, 0.15, -0.18)),
    ])

    # --- Clip 3: Celebrate (1..37 frames, 24fps) ---
    push_action_track(body, 'Celebrate', [
        (1, 'location', (0, 0, 0.44)),
        (10, 'location', (0, 0, 0.41)),
        (20, 'location', (0, 0, 0.60)),
        (30, 'location', (0, 0, 0.42)),
        (37, 'location', (0, 0, 0.44)),
        (1, 'rotation_euler', (0, 0, 0)),
        (20, 'rotation_euler', (0, -0.18, 0)),
        (37, 'rotation_euler', (0, 0, 0)),
    ])
    push_action_track(legs['FL'], 'Celebrate', [
        (1, 'rotation_euler', (0, 0, 0)),
        (20, 'rotation_euler', (0, -0.55, 0)),
        (37, 'rotation_euler', (0, 0, 0)),
    ])
    push_action_track(legs['FR'], 'Celebrate', [
        (1, 'rotation_euler', (0, 0, 0)),
        (20, 'rotation_euler', (0, -0.45, 0)),
        (37, 'rotation_euler', (0, 0, 0)),
    ])
    push_action_track(head, 'Celebrate', [
        (1, 'rotation_euler', (0, 0, 0)),
        (20, 'rotation_euler', (0.05, -0.12, 0.08)),
        (37, 'rotation_euler', (0, 0, 0)),
    ])


def set_accessory_visibility(rig, active_acc_id, for_export=False):
    for acc_id, grp in rig['accessories'].items():
        show = True if for_export else (acc_id == active_acc_id)
        for obj in [grp] + list(grp.children_recursive):
            obj.hide_render = not show
            obj.hide_viewport = not show


def apply_skin_palette(rig, skin_spec):
    mats = rig['mats']
    update_material_color(mats['coat'], skin_spec['coat'])
    update_material_color(mats['coatShade'], skin_spec['coatShade'])
    update_material_color(mats['mane'], skin_spec['mane'])
    update_material_color(mats['maneHighlight'], skin_spec['maneHighlight'])
    update_material_color(mats['saddle'], skin_spec['saddle'])
    update_material_color(mats['saddleTrim'], skin_spec['saddleTrim'])
    update_material_color(mats['accessory'], skin_spec['accessoryColor'])


def mute_all_nla_tracks(rig, mute=True):
    for key in ['body', 'tail', 'neck', 'head']:
        obj = rig[key]
        if obj.animation_data:
            for tr in obj.animation_data.nla_tracks:
                tr.mute = mute
    for lp in rig['legs'].values():
        if lp.animation_data:
            for tr in lp.animation_data.nla_tracks:
                tr.mute = mute


def reset_rest_pose(rig):
    rig['body'].location = (0, 0, 0.44)
    rig['body'].rotation_euler = (0, 0, 0)
    rig['neck'].rotation_euler = (0, 0, 0)
    rig['head'].rotation_euler = (0, 0, 0)
    rig['tail'].rotation_euler = (0, 0, 0)
    for lp in rig['legs'].values():
        lp.rotation_euler = (0, 0, 0)


def main():
    scene = reset_scene()
    rig = build_pony_assembly()
    reset_rest_pose(rig)

    # 1. 先在 100% 纯净站立姿态下搭建棚拍灯光并渲染三视图 + 10 套缩略图
    setup_studio_lighting(warm_energy=260.0, cool_energy=110.0, rim_energy=145.0)
    apply_skin_palette(rig, SKIN_SETS[0])
    set_accessory_visibility(rig, SKIN_SETS[0]['accessory'], for_export=False)

    # 1a. 渲染 3 个视角并保存至临时路径（完整留白不切耳尖与发饰）
    configure_cycles(scene, width=384, height=384, samples=28, transparent=False)
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = hex_to_linear_rgba('#D8D4CC')

    views = [
        ('front', (2.15, 0.0, 0.64), (0.04, 0.0, 0.50)),
        ('side', (0.0, -2.15, 0.58), (0.02, 0.0, 0.50)),
        ('three_quarter', (1.65, -1.60, 0.96), (0.04, 0.0, 0.50)),
    ]
    ensure_dir(TURNAROUND_OUT)
    tmp_dir = os.path.dirname(TURNAROUND_OUT)
    for key, cam_loc, target in views:
        cam = create_camera(f'Cam_{key}', cam_loc, target=target, lens=52.0)
        tmp_path = os.path.join(tmp_dir, f'_turn_{key}.png')
        scene.render.filepath = tmp_path
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam, do_unlink=True)
        print('RENDERED_TURN_VIEW:', key)

    # 1b. 批量渲染 10 套透明底 256x256 缩略图
    configure_cycles(scene, width=256, height=256, samples=28, transparent=True)
    thumb_cam = create_camera('Cam_Thumb', (1.62, -1.56, 0.94), target=(0.04, 0.0, 0.50), lens=50.0)
    os.makedirs(SKINS_OUT_DIR, exist_ok=True)
    for skin_spec in SKIN_SETS:
        apply_skin_palette(rig, skin_spec)
        set_accessory_visibility(rig, skin_spec['accessory'], for_export=False)
        out_png = os.path.join(SKINS_OUT_DIR, f"{skin_spec['set_id']}.png")
        scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        print('RENDERED_SKIN_THUMB:', skin_spec['set_id'])
    bpy.data.objects.remove(thumb_cam, do_unlink=True)

    # 2. 最后写入 3 段 NLA 动画并导出包含 10 款配饰的通用 GLB
    author_pony_animations(rig)
    mute_all_nla_tracks(rig, mute=False)
    apply_skin_palette(rig, SKIN_SETS[0])
    set_accessory_visibility(rig, None, for_export=True)
    ensure_dir(GLB_OUT)
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format='GLB',
        export_yup=True,
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_nla_strips=True,
        export_apply=False,
    )
    print('EXPORTED_PONY_GLB:', GLB_OUT, os.path.getsize(GLB_OUT))


if __name__ == '__main__':
    main()
