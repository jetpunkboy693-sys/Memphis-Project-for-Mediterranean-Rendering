# Create player: builds the first version of the player in Blender: an Egyptian of the New Kingdom, with three animations.
# Run with: blender --background --python tools/createPlayer.py. It REPLACES assets/models/source/player.blend.
# To change the player by hand, edit that file in Blender instead, and then run: npm run model
#
# The model looks along -Y, stands on z = 0, and its left is +X. As on the PS1, every vertex follows exactly one bone.
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

TARGET = Path(__file__).resolve().parent.parent / 'assets/models/source/player.blend'
FPS = 24

# ---------------------------------------------------------------------------
# Colours and bones
# ---------------------------------------------------------------------------

COLORS = {
    'skin': '#a5683f', 'skinShade': '#8f5733', 'linen': '#e6dcc3', 'linenShade': '#cfc2a2', 'hair': '#2b211d',
    'gold': '#d6a13b', 'blue': '#3a6f8c', 'sandal': '#7d5a35', 'eye': '#1c1513',
}
# name: (parent, where it starts, where it ends)
BONES = {
    'hips': (None, (0, 0, 1.0), (0, 0, 1.1)),
    'spine': ('hips', (0, 0, 1.1), (0, 0, 1.55)),
    'head': ('spine', (0, 0, 1.57), (0, 0, 1.9)),
}
for side, sign in (('L', 1), ('R', -1)):
    BONES[f'upperArm.{side}'] = ('spine', (sign * 0.215, 0, 1.47), (sign * 0.255, 0.01, 1.19))
    BONES[f'foreArm.{side}'] = (f'upperArm.{side}', (sign * 0.255, 0.01, 1.19), (sign * 0.275, -0.02, 0.92))
    BONES[f'thigh.{side}'] = ('hips', (sign * 0.095, 0, 0.98), (sign * 0.1, -0.01, 0.53))
    BONES[f'shin.{side}'] = (f'thigh.{side}', (sign * 0.1, -0.01, 0.53), (sign * 0.1, 0.02, 0.09))
    BONES[f'foot.{side}'] = (f'shin.{side}', (sign * 0.1, 0.02, 0.09), (sign * 0.1, -0.16, 0.03))

# ---------------------------------------------------------------------------
# Mesh
# ---------------------------------------------------------------------------

mesh = bmesh.new()
boneOf = {}  # vertex -> bone name
colorNames = list(COLORS)


def addVertex(place, bone):
    vertex = mesh.verts.new(place)
    boneOf[vertex] = bone
    return vertex


def addFace(vertices, color):
    face = mesh.faces.new(vertices)
    face.material_index = colorNames.index(color)


def addTube(rings, colors, sides, turn=0.0, capTop=None, capBottom=None, skip=lambda ring, side: False):
    """Joins rings from bottom to top. A ring is (x, y, z, half width, half depth, bone); bone may depend on x."""
    built = []
    for x, y, z, wide, deep, bone in rings:
        ring = []
        for i in range(sides):
            angle = (i + turn) / sides * math.tau - math.pi / 2  # 0 is the front
            place = (x + math.cos(angle) * wide, y + math.sin(angle) * deep, z)
            ring.append(addVertex(place, bone(place) if callable(bone) else bone))
        built.append(ring)
    for r, (low, high) in enumerate(zip(built, built[1:])):
        for i in range(sides):
            if not skip(r, i):
                addFace((low[i], low[(i + 1) % sides], high[(i + 1) % sides], high[i]), colors[r])
    if capTop:
        addFace(built[-1], capTop)
    if capBottom:
        addFace(built[0][::-1], capBottom)
    return built


# Trunk: waist, chest, a broad collar and the neck.
addTube([
    (0, 0, 1.00, 0.150, 0.105, 'hips'), (0, 0, 1.12, 0.128, 0.092, 'spine'), (0, -0.005, 1.31, 0.180, 0.118, 'spine'),
    (0, 0, 1.44, 0.205, 0.112, 'spine'), (0, 0.005, 1.535, 0.110, 0.080, 'spine'), (0, 0.005, 1.575, 0.056, 0.056, 'spine'),
    (0, -0.005, 1.66, 0.052, 0.054, 'head'),
], ['skin', 'skin', 'skin', 'blue', 'gold', 'skinShade'], 8, 0.5)

# Kilt: hangs from a belt. Its hem follows the legs, and the middle of the front and back follow the hips.
hem = lambda place: 'hips' if abs(place[0]) < 0.05 else 'thigh.L' if place[0] > 0 else 'thigh.R'
addTube([
    (0, 0, 0.60, 0.215, 0.195, hem), (0, 0, 0.85, 0.185, 0.160, hem), (0, 0, 1.03, 0.158, 0.114, 'hips'), (0, 0, 1.08, 0.150, 0.108, 'hips'),
], ['linenShade', 'linen', 'gold'], 8)
# The stiff front flap.
flap = [addVertex(place, 'hips') for place in ((-0.055, -0.150, 0.63), (0.055, -0.150, 0.63), (0.045, -0.122, 1.04), (-0.045, -0.122, 1.04), (0, -0.185, 0.66))]
addFace((flap[0], flap[4], flap[3]), 'linen')
addFace((flap[4], flap[1], flap[2]), 'linenShade')
addFace((flap[4], flap[2], flap[3]), 'linen')

for side, sign in (('L', 1), ('R', -1)):
    # Leg
    addTube([
        (sign * 0.100, 0.020, 0.08, 0.036, 0.042, f'foot.{side}'), (sign * 0.100, 0.015, 0.34, 0.052, 0.062, f'shin.{side}'),
        (sign * 0.100, -0.010, 0.53, 0.050, 0.055, f'shin.{side}'), (sign * 0.096, 0.000, 0.80, 0.058, 0.058, f'thigh.{side}'),
    ], ['skin', 'skin', 'skin'], 6, 0.5)
    # Foot, on a sandal
    x = sign * 0.1
    sole = [addVertex(place, f'foot.{side}') for place in ((x - 0.042, -0.165, 0), (x + 0.042, -0.165, 0), (x + 0.036, 0.072, 0), (x - 0.036, 0.072, 0))]
    top = [addVertex(place, f'foot.{side}') for place in ((x - 0.040, -0.160, 0.032), (x + 0.040, -0.160, 0.032), (x + 0.034, 0.066, 0.085), (x - 0.034, 0.066, 0.085))]
    addFace(sole[::-1], 'sandal')
    for i in range(4):
        addFace((sole[i], sole[(i + 1) % 4], top[(i + 1) % 4], top[i]), 'sandal' if i == 0 else 'skinShade')
    addFace(top, 'skin')
    # Arm, with a gold band at the wrist, and a closed hand
    addTube([
        (sign * 0.280, -0.035, 0.80, 0.024, 0.038, f'foreArm.{side}'), (sign * 0.278, -0.025, 0.88, 0.028, 0.040, f'foreArm.{side}'),
        (sign * 0.274, -0.018, 0.93, 0.030, 0.030, f'foreArm.{side}'), (sign * 0.272, -0.014, 0.97, 0.034, 0.034, f'foreArm.{side}'),
        (sign * 0.255, 0.010, 1.19, 0.038, 0.040, f'foreArm.{side}'), (sign * 0.232, 0.004, 1.38, 0.050, 0.054, f'upperArm.{side}'),
        (sign * 0.205, 0.000, 1.49, 0.040, 0.052, f'upperArm.{side}'),
    ], ['skinShade', 'skinShade', 'gold', 'skin', 'skin', 'skin'], 5, 0, 'skin', 'skinShade')

# Head: face, nose, eyes and a wig that leaves the face free.
addTube([
    (0, -0.030, 1.645, 0.045, 0.055, 'head'), (0, -0.018, 1.690, 0.074, 0.088, 'head'), (0, -0.008, 1.760, 0.084, 0.100, 'head'),
    (0, 0.000, 1.830, 0.082, 0.098, 'head'),
], ['skin', 'skin', 'skin'], 8, 0.5, None, 'skinShade')
nose = [addVertex(place, 'head') for place in ((-0.014, -0.100, 1.715), (0.014, -0.100, 1.715), (0, -0.095, 1.775), (0, -0.130, 1.722))]
addFace((nose[0], nose[3], nose[2]), 'skin')
addFace((nose[3], nose[1], nose[2]), 'skinShade')
for sign in (1, -1):
    eye = [addVertex((sign * x, y, z), 'head') for x, y, z in ((0.014, -0.1035, 1.762), (0.052, -0.087, 1.764), (0.036, -0.099, 1.778))]
    addFace(eye if sign > 0 else eye[::-1], 'eye')
addTube([
    (0, 0.012, 1.635, 0.108, 0.108, 'head'), (0, 0.008, 1.740, 0.110, 0.116, 'head'), (0, 0.004, 1.810, 0.106, 0.116, 'head'),
    (0, 0.004, 1.870, 0.090, 0.102, 'head'), (0, 0.004, 1.905, 0.048, 0.056, 'head'),
], ['hair'] * 4, 8, 0, 'hair', None, lambda ring, side: ring < 2 and side in (0, 7))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
data = bpy.data.meshes.new('player')
for name, color in COLORS.items():
    material = bpy.data.materials.new(name)
    red, green, blue = (int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    material.diffuse_color = (red ** 2.2, green ** 2.2, blue ** 2.2, 1)
    data.materials.append(material)
mesh.verts.index_update()
groups = {vertex.index: bone for vertex, bone in boneOf.items()}
mesh.to_mesh(data)
body = bpy.data.objects.new('player', data)
scene.collection.objects.link(body)
for bone in BONES:
    body.vertex_groups.new(name=bone).add([i for i, name in groups.items() if name == bone], 1, 'REPLACE')

# ---------------------------------------------------------------------------
# Skeleton
# ---------------------------------------------------------------------------

skeleton = bpy.data.objects.new('skeleton', bpy.data.armatures.new('skeleton'))
scene.collection.objects.link(skeleton)
bpy.context.view_layer.objects.active = skeleton
bpy.ops.object.mode_set(mode='EDIT')
for name, (parent, start, end) in BONES.items():
    bone = skeleton.data.edit_bones.new(name)
    bone.head, bone.tail = start, end
    if parent:
        bone.parent = skeleton.data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
body.parent = skeleton
body.modifiers.new('skeleton', 'ARMATURE').object = skeleton

# ---------------------------------------------------------------------------
# Animations
# Each is a function of the phase, 0 to 1 over one loop. It gives turns in degrees around the model's own axes:
# x swings (forward is negative for limbs, positive for the trunk), y tilts sideways, z twists.
# ---------------------------------------------------------------------------


def wave(phase, shift=0.0):
    return math.sin((phase + shift) * math.tau)


def makeStep(phase, legSwing, legRest, kneeBend, kneeRest, armSwing, armRest, elbow, lean, twist):
    """Walking and running are the same movement with other sizes. The right side does what the left did half a loop ago."""
    turns = {
        'hips': (lean * 0.4, 0, twist * 0.6 * wave(phase)),
        'spine': (lean * 0.6, 0, -twist * 1.6 * wave(phase)),
        'head': (-lean * 0.7, 0, twist * wave(phase)),
    }
    for side, shift in (('L', 0), ('R', 0.5)):
        forward = wave(phase, shift)
        swinging = max(0.0, wave(phase, shift + 0.25 + 0.06)) ** 1.5  # the knee bends while the leg comes forward
        thigh = -legSwing * forward - legRest
        knee = kneeRest + kneeBend * swinging
        turns[f'thigh.{side}'] = (thigh, 0, 0)
        turns[f'shin.{side}'] = (knee, 0, 0)
        turns[f'foot.{side}'] = (-(thigh + knee) * 0.55, 0, 0)
        turns[f'upperArm.{side}'] = (armSwing * forward + armRest, 0, 0)
        turns[f'foreArm.{side}'] = (-elbow - armSwing * 0.35 * max(0.0, -forward), 0, 0)
    return turns


def idle(phase):
    breath = wave(phase)
    late = wave(phase, -0.08)
    turns = {'spine': (-1.3 * breath, 0, 0), 'head': (1.6 * late, 0, 1.5 * wave(phase, 0.3))}
    for side, sign in (('L', 1), ('R', -1)):
        turns[f'upperArm.{side}'] = (1.0 * late, -sign * (2.0 + 1.2 * late), 0)
        turns[f'foreArm.{side}'] = (-9 - 1.2 * late, 0, 0)
    return turns


walk = lambda phase: makeStep(phase, 29, 2, 50, 5, 22, 0, 16, 3, 4)
run = lambda phase: makeStep(phase, 44, 10, 88, 14, 42, 6, 82, 15, 7)
# name: (pose, seconds of one loop, metres walked in it, keys, how high the body flies between steps, how much the chest lifts)
CLIPS = {
    'idle': (idle, 4.0, 0.0, 8, 0.0, 0.009),
    'walk': (walk, 0.7, 1.75, 8, 0.0, 0.0),
    'run': (run, 0.48, 3.6, 8, 0.075, 0.0),
}
soles = [vertex for vertex in data.vertices if vertex.co.z < 0.001]


def poseBones(turns):
    for bone in skeleton.pose.bones:
        bone.rotation_mode = 'QUATERNION'
        x, y, z = (math.radians(angle) for angle in turns.get(bone.name, (0, 0, 0)))
        rest = bone.bone.matrix_local.to_3x3()
        turn = (Matrix.Rotation(z, 3, 'Z') @ Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X'))
        bone.rotation_quaternion = (rest.inverted() @ turn @ rest).to_quaternion()
        bone.location = (0, 0, 0)


def moveBone(name, offset):
    bone = skeleton.pose.bones[name]
    bone.location = bone.bone.matrix_local.to_3x3().inverted() @ Vector(offset)


skeleton.animation_data_create()
for name, (pose, seconds, metres, keys, flight, lift) in CLIPS.items():
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    action.use_cyclic = True
    action['seconds'], action['metres'], action['keys'] = seconds, metres, keys
    skeleton.animation_data.action = action
    for key in range(keys + 1):  # the last one repeats the first
        phase = key / keys
        poseBones(pose(phase))
        # The hips sink until the lower foot stands on the ground. That alone makes the body bob, just as in real walking.
        bpy.context.view_layer.update()
        reach = {bone.name: bone.matrix @ bone.bone.matrix_local.inverted() for bone in skeleton.pose.bones}
        lowest = min((reach[groups[vertex.index]] @ vertex.co).z for vertex in soles)
        moveBone('hips', (0, 0, -lowest + flight * max(0.0, math.cos(phase * 2 * math.tau))))
        if lift:
            moveBone('spine', (0, 0, lift * wave(phase)))
        frame = 1 + phase * keys * 3
        for bone in skeleton.pose.bones:
            bone.keyframe_insert('rotation_quaternion', frame=frame)
            if bone.name in ('hips', 'spine'):
                bone.keyframe_insert('location', frame=frame)
    action.use_frame_range = True
    action.frame_start, action.frame_end = 1, 1 + keys * 3
skeleton.animation_data.action = bpy.data.actions['idle']
scene.frame_start, scene.frame_end = 1, 25

TARGET.parent.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(TARGET), compress=True)
print(f'PLAYER {len(data.vertices)} vertices, {sum(len(face.vertices) - 2 for face in data.polygons)} triangles, {len(BONES)} bones')
