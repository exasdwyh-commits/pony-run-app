import math
import os
import bpy
from mathutils import Vector

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    return scene


def configure_cycles(scene, width=512, height=512, samples=32, transparent=True):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transparent_max_bounces = 8

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent

    scene.view_settings.view_transform = 'AgX' if 'AgX' in [
        i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items
    ] else 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.15


def hex_to_linear_rgba(hex_str, alpha=1.0):
    s = hex_str.strip().lstrip('#')
    r = int(s[0:2], 16) / 255.0
    g = int(s[2:4], 16) / 255.0
    b = int(s[4:6], 16) / 255.0

    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


def get_principled_bsdf(mat):
    if not mat.node_tree:
        return None
    return next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def make_pbr_material(
    name,
    hex_color,
    roughness=0.72,
    metallic=0.0,
    subsurface=0.0,
    specular=0.35,
    coat_weight=0.0,
    emission_hex=None,
    emission_strength=0.0,
):
    mat = bpy.data.materials.new(name=name)
    bsdf = get_principled_bsdf(mat)
    if bsdf is None:
        return mat
    rgba = hex_to_linear_rgba(hex_color)
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = specular
    if 'Subsurface Weight' in bsdf.inputs and subsurface > 0:
        bsdf.inputs['Subsurface Weight'].default_value = subsurface
        if 'Subsurface Scale' in bsdf.inputs:
            bsdf.inputs['Subsurface Scale'].default_value = 0.04
    if 'Coat Weight' in bsdf.inputs and coat_weight > 0:
        bsdf.inputs['Coat Weight'].default_value = coat_weight
    if emission_hex and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = hex_to_linear_rgba(emission_hex)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


def update_material_color(mat, hex_color):
    bsdf = get_principled_bsdf(mat)
    if bsdf:
        bsdf.inputs['Base Color'].default_value = hex_to_linear_rgba(hex_color)


def set_smooth(obj):
    if obj.type != 'MESH':
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_subsurf(obj, levels=2, render_levels=2):
    mod = obj.modifiers.new(name='Subsurf', type='SUBSURF')
    mod.levels = levels
    mod.render_levels = render_levels
    set_smooth(obj)
    return mod


def add_bevel(obj, width=0.015, segments=2):
    mod = obj.modifiers.new(name='Bevel', type='BEVEL')
    mod.width = width
    mod.segments = segments
    set_smooth(obj)
    return mod


def create_empty(name, location=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = 'PLAIN_AXES'
    emp.empty_display_size = 0.1
    emp.location = location
    bpy.context.collection.objects.link(emp)
    if parent is not None:
        emp.parent = parent
    return emp


def link_obj(obj, parent=None):
    if parent is not None:
        obj.parent = parent
    set_smooth(obj)
    return obj


def point_at(obj, target):
    direction = Vector(target) - obj.location
    rot_quat = direction.to_track_quat('-Z', 'Y')
    obj.rotation_euler = rot_quat.to_euler()


def setup_studio_lighting(warm_energy=240.0, cool_energy=95.0, rim_energy=130.0):
    # 世界环境柔底光
    world = bpy.data.worlds.new('StudioWorld')
    bpy.context.scene.world = world
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = hex_to_linear_rgba('#E9EEF4')
        bg.inputs[1].default_value = 0.65

    # 暖主光（左前上方，制造温柔暖调主受光面）
    key_data = bpy.data.lights.new(name='WarmKey', type='AREA')
    key_data.energy = warm_energy
    key_data.size = 2.6
    key_data.color = hex_to_linear_rgba('#FFF0DA')[:3]
    key_obj = bpy.data.objects.new('WarmKey', key_data)
    key_obj.location = (2.6, -2.5, 3.0)
    bpy.context.collection.objects.link(key_obj)
    point_at(key_obj, (0, 0, 0.45))

    # 冷青补光（右前侧，拉开冷暖对比）
    fill_data = bpy.data.lights.new(name='CoolFill', type='AREA')
    fill_data.energy = cool_energy
    fill_data.size = 3.2
    fill_data.color = hex_to_linear_rgba('#CFE4F7')[:3]
    fill_obj = bpy.data.objects.new('CoolFill', fill_data)
    fill_obj.location = (-2.8, -1.8, 1.8)
    bpy.context.collection.objects.link(fill_obj)
    point_at(fill_obj, (0, 0, 0.45))

    # 轮廓背光（突出柔绒边缘剪影）
    rim_data = bpy.data.lights.new(name='RimLight', type='AREA')
    rim_data.energy = rim_energy
    rim_data.size = 2.0
    rim_data.color = hex_to_linear_rgba('#FFE2B8')[:3]
    rim_obj = bpy.data.objects.new('RimLight', rim_data)
    rim_obj.location = (-1.6, 2.8, 2.4)
    bpy.context.collection.objects.link(rim_obj)
    point_at(rim_obj, (0, 0, 0.5))


def create_camera(name, location, target=(0, 0, 0.45), lens=50.0, ortho_scale=None):
    cam_data = bpy.data.cameras.new(name)
    if ortho_scale is not None:
        cam_data.type = 'ORTHO'
        cam_data.ortho_scale = ortho_scale
    else:
        cam_data.lens = lens
    cam = bpy.data.objects.new(name, cam_data)
    cam.location = location
    bpy.context.collection.objects.link(cam)
    point_at(cam, target)
    bpy.context.scene.camera = cam
    return cam


def ensure_dir(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
