import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    add_bevel,
    add_subsurf,
    ensure_dir,
    make_pbr_material,
    reset_scene,
    set_smooth,
)

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RANCH_GLB_OUT = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'models', 'ranch_diorama.glb')
TRACK_GLB_OUT = os.path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'models', 'race_track.glb')


def add_box(name, location, scale, mat, rotation=(0, 0, 0), bevel_w=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    if bevel_w > 0:
        add_bevel(obj, width=bevel_w, segments=2)
    return obj


def add_cyl(name, location, radius, depth, mat, rotation=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_sph(name, location, scale, mat, segs=16, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def make_stylized_tree(prefix, base_xy, scale, mats):
    x, y = base_xy
    trunk = add_cyl(f'{prefix}_Trunk', (x, y, 0.34 * scale), 0.08 * scale, 0.72 * scale, mats['timber'], verts=12)
    add_bevel(trunk, width=0.01, segments=1)
    canopy_offsets = [
        ((0.0, 0.0, 0.82), 0.34, mats['foliage1']),
        ((0.18, 0.12, 0.70), 0.25, mats['foliage2']),
        ((-0.18, -0.08, 0.72), 0.24, mats['foliage1']),
        ((0.02, -0.14, 0.90), 0.22, mats['foliage2']),
    ]
    for idx, (off, rad, mat) in enumerate(canopy_offsets):
        add_sph(
            f'{prefix}_Leaf_{idx}',
            (x + off[0] * scale, y + off[1] * scale, off[2] * scale),
            (rad * scale, rad * scale, rad * 0.86 * scale),
            mat,
            segs=14,
            rings=10,
        )


def make_fence_segment(prefix, p1, p2, mats):
    v1 = Vector((p1[0], p1[1], 0))
    v2 = Vector((p2[0], p2[1], 0))
    mid = (v1 + v2) * 0.5
    diff = v2 - v1
    length = diff.length
    angle = math.atan2(diff.y, diff.x)
    add_box(f'{prefix}_PostA', (p1[0], p1[1], 0.17), (0.06, 0.06, 0.34), mats['timber'], bevel_w=0.008)
    add_box(f'{prefix}_PostB', (p2[0], p2[1], 0.17), (0.06, 0.06, 0.34), mats['timber'], bevel_w=0.008)
    for rail_z, tag in [(0.13, 'Low'), (0.25, 'Top')]:
        add_box(
            f'{prefix}_Rail_{tag}',
            (mid.x, mid.y, rail_z),
            (length, 0.036, 0.042),
            mats['timberLight'],
            rotation=(0, 0, angle),
            bevel_w=0.006,
        )


def make_water_strip_with_baked_attributes(name, mat, x_range, y_center_fn, half_width, nx, ny, bridge_centers):
    """
    生成细分水面网格，并在顶点颜色 COLOR_0 中烘焙：
      R = 归一化水深 aDepth (0 浅滩 .. 1 河心)
      G = 桥拱暗部遮蔽 aBridgeShade (0.22 桥正下 .. 1.0 日照区)
      B = 岸边羽化 aEdgeFade (0 极边缘 .. 1 水体)
    供 Three.js GLSL Beer-Lambert + Fresnel Shader 直接读取。
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    verts_grid = []
    for ix in range(nx + 1):
        tx = ix / nx
        x = x_range[0] + (x_range[1] - x_range[0]) * tx
        yc = y_center_fn(x)
        row = []
        for iy in range(ny + 1):
            ty = iy / ny  # 0..1 across stream width
            y = yc + (ty - 0.5) * 2.0 * half_width
            z = -0.045
            v = bm.verts.new((x, y, z))
            row.append((v, x, y, ty))
        verts_grid.append(row)

    bm.verts.ensure_lookup_table()
    for ix in range(nx):
        for iy in range(ny):
            v00 = verts_grid[ix][iy][0]
            v10 = verts_grid[ix + 1][iy][0]
            v11 = verts_grid[ix + 1][iy + 1][0]
            v01 = verts_grid[ix][iy + 1][0]
            bm.faces.new((v00, v10, v11, v01))

    color_layer = bm.loops.layers.color.new('Color')
    for face in bm.faces:
        face.smooth = True
        for loop in face.loops:
            co = loop.vert.co
            yc = y_center_fn(co.x)
            dist_norm = min(1.0, abs(co.y - yc) / max(0.001, half_width))
            # 河心深(1.0)，浅滩卵石区浅(0.06)
            depth = max(0.05, 1.0 - (dist_norm ** 1.75))
            edge_fade = min(1.0, max(0.0, (1.0 - dist_norm) * 3.2))

            bridge_shade = 1.0
            for bx, by, br in bridge_centers:
                d = math.hypot(co.x - bx, co.y - by)
                if d < br:
                    shade = 0.24 + 0.76 * ((d / br) ** 1.6)
                    bridge_shade = min(bridge_shade, shade)

            loop[color_layer] = (depth, bridge_shade, edge_fade, 1.0)

    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def make_ranch_materials():
    return {
        'meadow': make_pbr_material('Mat_Meadow', '#7FB382', roughness=0.88),
        'meadowWarm': make_pbr_material('Mat_MeadowWarm', '#95BD77', roughness=0.86),
        'soil': make_pbr_material('Mat_SoilBase', '#A58362', roughness=0.92),
        'stone': make_pbr_material('Mat_Stone', '#B7B0A4', roughness=0.84),
        'stoneDark': make_pbr_material('Mat_StoneDark', '#857F76', roughness=0.88),
        'timber': make_pbr_material('Mat_Timber', '#8C6747', roughness=0.80),
        'timberLight': make_pbr_material('Mat_TimberLight', '#B8926A', roughness=0.76),
        'slateRoof': make_pbr_material('Mat_SlateRoof', '#54616A', roughness=0.72),
        'hay': make_pbr_material('Mat_Hay', '#E3BF6B', roughness=0.88),
        'terracotta': make_pbr_material('Mat_Terracotta', '#E06D44', roughness=0.68),
        'lanternGlow': make_pbr_material('Mat_LanternWarm', '#FFB852', roughness=0.25, emission_hex='#FFA73B', emission_strength=2.2),
        'foliage1': make_pbr_material('Mat_Foliage1', '#5D9B6B', roughness=0.82),
        'foliage2': make_pbr_material('Mat_Foliage2', '#7DB375', roughness=0.80),
        'flowerWhite': make_pbr_material('Mat_FlowerWhite', '#FFFDF8', roughness=0.65),
        'flowerGold': make_pbr_material('Mat_FlowerGold', '#F5C451', roughness=0.55),
        'waterPlaceholder': make_pbr_material('Mat_Water', '#4D9699', roughness=0.18),
    }


def make_carved_meadow_disc(name, mat, radius, stream_center_fn, stream_half_w):
    """
    创建带真实挖槽河道的圆润草甸网格：
    远离溪流的草甸顶面保持 Z=-0.005，溪流槽区向下凹陷至 Z=-0.165，让河水与卵石真实嵌入槽中。
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    n = 42
    verts = []
    for ix in range(n + 1):
        row = []
        x = -radius + (2.0 * radius) * (ix / n)
        yc = stream_center_fn(x)
        for iy in range(n + 1):
            y = -radius + (2.0 * radius) * (iy / n)
            r = math.hypot(x, y)
            if r > radius:
                ang = math.atan2(y, x)
                x_clamped = math.cos(ang) * radius
                y_clamped = math.sin(ang) * radius
            else:
                x_clamped, y_clamped = x, y

            dist_stream = abs(y_clamped - stream_center_fn(x_clamped))
            if dist_stream < stream_half_w + 0.14:
                t = max(0.0, min(1.0, dist_stream / (stream_half_w + 0.14)))
                carve = (1.0 - t * t) * 0.16
                z = -0.004 - carve
            else:
                # 边缘微圆角下收
                edge_drop = max(0.0, (r / radius - 0.90) / 0.10) * 0.06
                z = -0.004 - edge_drop
            v = bm.verts.new((x_clamped, y_clamped, z))
            row.append(v)
        verts.append(row)

    for ix in range(n):
        for iy in range(n):
            bm.faces.new((verts[ix][iy], verts[ix + 1][iy], verts[ix + 1][iy + 1], verts[ix][iy + 1]))

    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def build_ranch_diorama():
    reset_scene()
    mats = make_ranch_materials()

    stream_center_fn = lambda x: -1.12 + 0.22 * math.sin(x * 1.1)

    # 1. 分层圆润微缩沙盘底座 + 真实挖槽草甸（中心站台严格贴合 Z=0.0）
    base_soil = add_cyl('Diorama_SoilPlinth', (0, 0, -0.22), 2.48, 0.34, mats['soil'], verts=48)
    add_bevel(base_soil, width=0.04, segments=2)

    make_carved_meadow_disc('Diorama_MeadowTop', mats['meadow'], 2.44, stream_center_fn, stream_half_w=0.38)

    # 后方起伏小山丘（增加场景景深，绝不遮挡中心小马）
    add_sph('Diorama_BackHill_1', (-1.2, 1.55, -0.04), (1.15, 0.72, 0.32), mats['meadowWarm'], segs=20, rings=12)
    add_sph('Diorama_BackHill_2', (1.15, 1.48, -0.05), (1.05, 0.70, 0.28), mats['meadowWarm'], segs=20, rings=12)

    # 中央鹅卵石圆形小马站台（顶面严格 Z=0.00，确保马蹄零悬浮）
    paddock = add_cyl('Diorama_CenterPad', (0.0, 0.0, -0.014), 0.74, 0.028, mats['stone'], verts=32)
    add_bevel(paddock, width=0.012, segments=2)
    for idx, (sx, sy, rad) in enumerate([(-0.48, -0.42, 0.15), (-0.70, -0.68, 0.13), (0.62, -0.52, 0.13)]):
        st = add_cyl(f'SteppingStone_{idx}', (sx, sy, -0.006), rad, 0.024, mats['stoneDark'], verts=10)
        add_bevel(st, width=0.008, segments=1)

    # 2. 溪流鹅卵石 + 拱形原木小桥 + 烘焙水深网格 Mesh_StreamWater
    for ix in range(18):
        x = -1.85 + ix * (3.7 / 17.0)
        yc = stream_center_fn(x)
        add_sph(f'RiverPebble_{ix}', (x, yc + ((ix % 3) - 1) * 0.16, -0.105), (0.12, 0.09, 0.032), mats['stoneDark'], segs=10, rings=6)

    bridge_x = -0.78
    bridge_y = stream_center_fn(bridge_x)
    # 拱形小木桥（中段抬高 z=0.10，两端落向河岸 z=0.02）
    add_box('Bridge_DeckCenter', (bridge_x, bridge_y, 0.095), (0.48, 0.44, 0.055), mats['timberLight'], rotation=(0, 0, -0.22), bevel_w=0.01)
    for side_s in [-1, 1]:
        rx = -side_s * 0.34 * math.sin(-0.22)
        ry = side_s * 0.34 * math.cos(-0.22)
        add_box(f'Bridge_Ramp_{side_s}', (bridge_x + rx, bridge_y + ry, 0.052), (0.48, 0.32, 0.05), mats['timberLight'], rotation=(side_s * 0.24, 0, -0.22), bevel_w=0.01)
    for post_off in [(-0.20, -0.38), (-0.20, 0.38), (0.20, -0.38), (0.20, 0.38)]:
        rx = post_off[0] * math.cos(-0.22) - post_off[1] * math.sin(-0.22)
        ry = post_off[0] * math.sin(-0.22) + post_off[1] * math.cos(-0.22)
        add_box(f'Bridge_Post_{post_off[0]}_{post_off[1]}', (bridge_x + rx, bridge_y + ry, 0.17), (0.05, 0.05, 0.26), mats['timber'], bevel_w=0.008)
    for side_x in [-0.20, 0.20]:
        rx = side_x * math.cos(-0.22)
        ry = side_x * math.sin(-0.22)
        add_box(f'Bridge_Rail_{side_x}', (bridge_x + rx, bridge_y + ry, 0.27), (0.035, 0.80, 0.038), mats['timber'], rotation=(0, 0, -0.22), bevel_w=0.006)

    make_water_strip_with_baked_attributes(
        'Mesh_StreamWater',
        mats['waterPlaceholder'],
        (-1.90, 1.90),
        stream_center_fn,
        half_width=0.38,
        nx=34,
        ny=10,
        bridge_centers=[(bridge_x, bridge_y, 0.44)],
    )

    # 3. 精致木质马棚 + 青灰瓦檐 + 草料垛 + 暖橙小提灯（右后方冷暖对比核心焦点）
    barn_x, barn_y = 1.12, 1.02
    add_box('Barn_Floor', (barn_x, barn_y, 0.015), (0.98, 0.86, 0.05), mats['timber'], rotation=(0, 0, -0.35), bevel_w=0.01)
    for px, py in [(-0.40, -0.34), (0.40, -0.34), (-0.40, 0.34), (0.40, 0.34)]:
        rx = px * math.cos(-0.35) - py * math.sin(-0.35)
        ry = px * math.sin(-0.35) + py * math.cos(-0.35)
        add_box(f'Barn_Pillar_{px}_{py}', (barn_x + rx, barn_y + ry, 0.38), (0.075, 0.075, 0.76), mats['timber'], rotation=(0, 0, -0.35), bevel_w=0.01)
    # 屋顶青灰瓦坡面
    for side, ang_x, off_y in [('Front', 0.34, -0.24), ('Back', -0.34, 0.24)]:
        rx = -off_y * math.sin(-0.35)
        ry = off_y * math.cos(-0.35)
        add_box(f'Barn_Roof_{side}', (barn_x + rx, barn_y + ry, 0.82), (1.14, 0.58, 0.06), mats['slateRoof'], rotation=(ang_x, 0, -0.35), bevel_w=0.012)
    # 马棚门楣悬挂暖橙小提灯
    add_cyl('Barn_LanternCap', (barn_x - 0.16, barn_y - 0.44, 0.63), 0.05, 0.03, mats['stoneDark'], verts=12)
    add_sph('Barn_LanternGlow', (barn_x - 0.16, barn_y - 0.44, 0.57), (0.048, 0.048, 0.062), mats['lanternGlow'], segs=12, rings=8)

    # 草料垛与草料木箱（呼应早中晚收草料机制）
    add_box('Barn_HayBale1', (barn_x + 0.15, barn_y + 0.05, 0.14), (0.34, 0.24, 0.22), mats['hay'], rotation=(0, 0, -0.25), bevel_w=0.025)
    add_box('Barn_HayBale2', (barn_x + 0.18, barn_y + 0.08, 0.33), (0.28, 0.20, 0.18), mats['hay'], rotation=(0, 0, -0.45), bevel_w=0.022)
    add_box('Forage_Crate', (-0.75, 0.62, 0.10), (0.28, 0.24, 0.20), mats['terracotta'], rotation=(0, 0, 0.28), bevel_w=0.015)

    # 4. 梧桐/樱花风格圆润树 + 后方木围栏 + 野花簇
    make_stylized_tree('Tree_Left', (-1.45, 0.78), 1.15, mats)
    make_stylized_tree('Tree_Right', (1.72, -0.15), 0.95, mats)
    make_stylized_tree('Tree_Back', (-0.25, 1.72), 1.05, mats)

    make_fence_segment('Fence_1', (-1.15, 1.25), (-0.45, 1.38), mats)
    make_fence_segment('Fence_2', (-0.45, 1.38), (0.30, 1.36), mats)

    for idx, (fx, fy) in enumerate([(0.68, -0.35), (0.85, -0.52), (-0.98, 0.18), (-1.22, -0.22), (0.32, 0.86)]):
        add_sph(f'Flower_Petals_{idx}', (fx, fy, 0.03), (0.045, 0.045, 0.022), mats['flowerWhite'], segs=10, rings=6)
        add_sph(f'Flower_Core_{idx}', (fx, fy, 0.046), (0.02, 0.02, 0.018), mats['flowerGold'], segs=8, rings=6)

    ensure_dir(RANCH_GLB_OUT)
    bpy.ops.export_scene.gltf(
        filepath=RANCH_GLB_OUT,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
    )
    print('EXPORTED_RANCH_GLB:', RANCH_GLB_OUT, os.path.getsize(RANCH_GLB_OUT))


def build_race_track():
    reset_scene()
    mats = make_ranch_materials()

    # 1. 分段阳光草甸底盘 + 6赛道泥土跑道（中段 x=10.6..13.4 留出真实溪谷，顶部严格 Z=0.0）
    add_box('Track_MeadowWest', (4.3, 0.0, -0.115), (12.8, 8.5, 0.22), mats['meadow'], bevel_w=0.04)
    add_box('Track_MeadowEast', (19.9, 0.0, -0.115), (13.0, 8.5, 0.22), mats['meadow'], bevel_w=0.04)
    add_box('Track_StreamBed', (12.0, 0.0, -0.20), (3.4, 8.5, 0.14), mats['stoneDark'], bevel_w=0.02)

    add_box('Track_DirtWest', (4.4, 0.0, -0.025), (12.6, 4.4, 0.05), mats['timberLight'], bevel_w=0.015)
    add_box('Track_DirtEast', (19.8, 0.0, -0.025), (12.8, 4.4, 0.05), mats['timberLight'], bevel_w=0.015)

    # 6条跑道白色细分隔线
    for lane_idx in range(7):
        ly = -1.95 + lane_idx * 0.65
        add_box(f'Track_LaneLineW_{lane_idx}', (4.4, ly, 0.002), (12.0, 0.025, 0.006), mats['flowerWhite'], bevel_w=0)
        add_box(f'Track_LaneLineE_{lane_idx}', (19.8, ly, 0.002), (12.2, 0.025, 0.006), mats['flowerWhite'], bevel_w=0)

    # 2. 起点木拱门 (X = 0) & 终点鲜花凯旋拱门 (X = 24)
    for tag, arch_x, col_mat in [('Start', 0.0, mats['timber']), ('Finish', 24.0, mats['terracotta'])]:
        add_box(f'{tag}_PostL', (arch_x, 2.35, 0.85), (0.18, 0.18, 1.70), col_mat, bevel_w=0.015)
        add_box(f'{tag}_PostR', (arch_x, -2.35, 0.85), (0.18, 0.18, 1.70), col_mat, bevel_w=0.015)
        add_box(f'{tag}_Banner', (arch_x, 0.0, 1.62), (0.22, 5.1, 0.28), col_mat, bevel_w=0.02)
        if tag == 'Finish':
            for k in range(-3, 4):
                add_sph(f'Finish_Flower_{k}', (arch_x, k * 0.62, 1.82), (0.12, 0.12, 0.10), mats['flowerGold'] if k % 2 == 0 else mats['flowerWhite'], segs=10, rings=6)

    # 3. 中段溪水木桥 (X = 12.0) + 烘焙水深网格 Mesh_TrackStream（y_center 沿 Z/Y 方向，需沿 X 方向计算 depth）
    add_box('Track_BridgeDeck', (12.0, 0.0, 0.02), (2.8, 4.7, 0.06), mats['timber'], bevel_w=0.015)
    add_box('Track_BridgeRailL', (12.0, 2.32, 0.34), (2.8, 0.08, 0.08), mats['timber'], bevel_w=0.01)
    add_box('Track_BridgeRailR', (12.0, -2.32, 0.34), (2.8, 0.08, 0.08), mats['timber'], bevel_w=0.01)

    # 生成沿 Y 轴流淌、宽度沿 X(10.6..13.4) 的赛道溪流网格
    mesh = bpy.data.meshes.new('Mesh_TrackStream')
    obj = bpy.data.objects.new('Mesh_TrackStream', mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    nx, ny = 14, 24
    grid = []
    for ix in range(nx + 1):
        x = 10.6 + 2.8 * (ix / nx)
        row = []
        for iy in range(ny + 1):
            y = -4.0 + 8.0 * (iy / ny)
            row.append(bm.verts.new((x, y, -0.055)))
        grid.append(row)
    for ix in range(nx):
        for iy in range(ny):
            bm.faces.new((grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1]))
    cl = bm.loops.layers.color.new('Color')
    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            co = lp.vert.co
            dist_x = abs(co.x - 12.0) / 1.4
            depth = max(0.06, 1.0 - (dist_x ** 1.7))
            edge_fade = min(1.0, max(0.0, (1.0 - dist_x) * 3.0))
            bridge_shade = 0.25 if abs(co.y) < 2.35 else min(1.0, 0.25 + (abs(co.y) - 2.35) * 0.9)
            lp[cl] = (depth, bridge_shade, edge_fade, 1.0)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mats['waterPlaceholder'])

    # 4. 沿途梧桐花树与暖橙路灯柱
    for idx, tx in enumerate([2.5, 6.5, 10.0, 14.5, 18.5, 22.0]):
        side = 1 if idx % 2 == 0 else -1
        make_stylized_tree(f'Track_Tree_{idx}', (tx, side * 3.15), 1.05, mats)
        add_cyl(f'Track_LampPost_{idx}', (tx, -side * 2.8, 0.55), 0.045, 1.1, mats['stoneDark'], verts=10)
        add_sph(f'Track_LampGlow_{idx}', (tx, -side * 2.8, 1.14), (0.09, 0.09, 0.11), mats['lanternGlow'], segs=10, rings=8)

    ensure_dir(TRACK_GLB_OUT)
    bpy.ops.export_scene.gltf(
        filepath=TRACK_GLB_OUT,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
    )
    print('EXPORTED_TRACK_GLB:', TRACK_GLB_OUT, os.path.getsize(TRACK_GLB_OUT))


if __name__ == '__main__':
    build_ranch_diorama()
    build_race_track()
