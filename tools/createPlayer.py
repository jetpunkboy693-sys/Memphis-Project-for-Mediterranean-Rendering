# Create player: builds the first version of the characters in Blender: Egyptians of the New Kingdom, with three animations.
# Every hairstyle and piece of clothing is an object of its own. script/characterMaker.js puts them together and reshapes them.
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
    'skin': '#a5683f', 'skinShade': '#8f5733', 'cloth': '#e6dcc3', 'clothShade': '#cfc2a2', 'hair': '#2b211d',
    'gold': '#d6a13b', 'accent': '#3a6f8c', 'sandal': '#7d5a35', 'eye': '#1c1513',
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

parts = {}  # name -> its mesh, the bone of each vertex, and which heights of the body it hides
mesh, boneOf = None, None
colorNames = list(COLORS)


def startPart(name, covers=(0, 0)):
    global mesh, boneOf
    mesh, boneOf = bmesh.new(), {}  # vertex -> bone name
    parts[name] = (mesh, boneOf, covers)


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


# ----- Body -----
startPart('body')
addTube([
    (0, 0, 0.93, 0.140, 0.100, 'hips'), (0, 0, 1.00, 0.150, 0.105, 'hips'), (0, 0, 1.12, 0.128, 0.092, 'spine'), (0, -0.005, 1.31, 0.180, 0.118, 'spine'),
    (0, 0, 1.44, 0.205, 0.112, 'spine'), (0, 0.005, 1.535, 0.110, 0.080, 'spine'), (0, 0.005, 1.575, 0.056, 0.056, 'spine'),
    (0, -0.005, 1.66, 0.052, 0.054, 'head'),
], ['skin'] * 6 + ['skinShade'], 8, 0.5)
for side, sign in (('L', 1), ('R', -1)):
    # Leg
    addTube([
        (sign * 0.100, 0.020, 0.08, 0.036, 0.042, f'foot.{side}'), (sign * 0.100, 0.015, 0.34, 0.052, 0.062, f'shin.{side}'),
        (sign * 0.100, -0.010, 0.53, 0.050, 0.055, f'shin.{side}'), (sign * 0.090, 0.000, 0.95, 0.062, 0.070, f'thigh.{side}'),
    ], ['skin', 'skin', 'skin'], 6, 0.5)
    # Foot, on a sandal
    x = sign * 0.1
    sole = [addVertex(place, f'foot.{side}') for place in ((x - 0.042, -0.165, 0), (x + 0.042, -0.165, 0), (x + 0.036, 0.072, 0), (x - 0.036, 0.072, 0))]
    top = [addVertex(place, f'foot.{side}') for place in ((x - 0.040, -0.160, 0.032), (x + 0.040, -0.160, 0.032), (x + 0.034, 0.066, 0.085), (x - 0.034, 0.066, 0.085))]
    addFace(sole[::-1], 'sandal')
    for i in range(4):
        addFace((sole[i], sole[(i + 1) % 4], top[(i + 1) % 4], top[i]), 'sandal' if i == 0 else 'skinShade')
    addFace(top, 'skin')
    # Arm, and a closed hand
    addTube([
        (sign * 0.280, -0.035, 0.80, 0.024, 0.038, f'foreArm.{side}'), (sign * 0.278, -0.025, 0.88, 0.028, 0.040, f'foreArm.{side}'),
        (sign * 0.273, -0.016, 0.95, 0.032, 0.032, f'foreArm.{side}'), (sign * 0.255, 0.010, 1.19, 0.038, 0.040, f'foreArm.{side}'),
        (sign * 0.232, 0.004, 1.38, 0.050, 0.054, f'upperArm.{side}'), (sign * 0.205, 0.000, 1.49, 0.040, 0.052, f'upperArm.{side}'),
    ], ['skinShade', 'skinShade', 'skin', 'skin', 'skin'], 5, 0, 'skin', 'skinShade')
# Head: face, nose, eyes and a bare skull, for those without hair
addTube([
    (0, -0.030, 1.645, 0.045, 0.055, 'head'), (0, -0.018, 1.690, 0.074, 0.088, 'head'), (0, -0.008, 1.760, 0.084, 0.100, 'head'),
    (0, 0.000, 1.830, 0.082, 0.098, 'head'), (0, 0.004, 1.875, 0.062, 0.076, 'head'),
], ['skin'] * 4, 8, 0.5, 'skin', 'skinShade')
nose = [addVertex(place, 'head') for place in ((-0.014, -0.100, 1.715), (0.014, -0.100, 1.715), (0, -0.095, 1.775), (0, -0.130, 1.722))]
addFace((nose[0], nose[3], nose[2]), 'skin')
addFace((nose[3], nose[1], nose[2]), 'skinShade')
for sign in (1, -1):
    eye = [addVertex((sign * x, y, z), 'head') for x, y, z in ((0.014, -0.1035, 1.762), (0.052, -0.087, 1.764), (0.036, -0.099, 1.778))]
    addFace(eye if sign > 0 else eye[::-1], 'eye')

# ----- Hair. Tubes that leave the face free: sides 0 and 7 are the front -----
openFace = lambda rings: lambda ring, side: ring < rings and side in (0, 7)
crown = [(0, 0.004, 1.810, 0.106, 0.116, 'head'), (0, 0.004, 1.870, 0.090, 0.102, 'head'), (0, 0.004, 1.905, 0.048, 0.056, 'head')]
startPart('hair.wig')
addTube([(0, 0.012, 1.635, 0.108, 0.108, 'head'), (0, 0.008, 1.740, 0.110, 0.116, 'head'), *crown], ['hair'] * 4, 8, 0, 'hair', None, openFace(2))
startPart('hair.short')
addTube([
    (0, 0.022, 1.725, 0.088, 0.094, 'head'), (0, 0.010, 1.800, 0.092, 0.106, 'head'), (0, 0.006, 1.862, 0.078, 0.092, 'head'), (0, 0.006, 1.893, 0.040, 0.048, 'head'),
], ['hair'] * 3, 8, 0, 'hair', None, openFace(1))
startPart('hair.long')
addTube([
    (0, 0.075, 1.400, 0.120, 0.070, 'spine'), (0, 0.050, 1.560, 0.124, 0.096, 'head'), (0, 0.012, 1.740, 0.112, 0.118, 'head'), *crown,
], ['hair'] * 5, 8, 0, 'hair', 'hair', openFace(3))
startPart('hair.braids')
addTube([(0, 0.016, 1.700, 0.100, 0.106, 'head'), *crown], ['hair'] * 3, 8, 0, 'hair', None, openFace(1))
for sign in (1, -1):  # a braid in front of each shoulder and two at the back, each held by gold
    for x, y, foot in ((0.098, -0.052, 1.40), (0.070, 0.098, 1.36)):
        addTube([
            (sign * x, y * 1.35, foot, 0.012, 0.012, 'spine'), (sign * x, y * 1.35, foot + 0.05, 0.026, 0.024, 'spine'),
            (sign * x, y * 1.3, foot + 0.08, 0.022, 0.020, 'spine'), (sign * x, y, 1.730, 0.034, 0.030, 'head'),
        ], ['hair', 'gold', 'hair'], 4, 0.5, None, 'hair')
startPart('hair.headcloth')
addTube([
    (0, 0.040, 1.500, 0.150, 0.080, 'head'), (0, 0.022, 1.620, 0.146, 0.104, 'head'), (0, 0.010, 1.740, 0.124, 0.118, 'head'),
    (0, 0.004, 1.815, 0.104, 0.118, 'head'), (0, 0.004, 1.850, 0.098, 0.112, 'head'), (0, 0.006, 1.905, 0.050, 0.060, 'head'),
], ['cloth', 'clothShade', 'cloth', 'accent', 'cloth'], 8, 0, 'cloth', None, openFace(3))

# ----- Clothes. A hem follows the legs, and the middle of its front and back follow the hips -----
hem = lambda place: 'hips' if abs(place[0]) < 0.05 else 'thigh.L' if place[0] > 0 else 'thigh.R'
lowHem = lambda place: 'hips' if abs(place[0]) < 0.05 else 'shin.L' if place[0] > 0 else 'shin.R'
belt = [(0, 0, 1.03, 0.158, 0.114, 'hips'), (0, 0, 1.08, 0.150, 0.108, 'hips')]


def addFlap(foot, wide):
    """The stiff front of a kilt."""
    flap = [addVertex(place, 'hips') for place in ((-wide, -0.180, foot), (wide, -0.180, foot), (0.045, -0.122, 1.04), (-0.045, -0.122, 1.04), (0, -0.215, foot + 0.03))]
    addFace((flap[0], flap[4], flap[3]), 'cloth')
    addFace((flap[4], flap[1], flap[2]), 'clothShade')
    addFace((flap[4], flap[2], flap[3]), 'cloth')


startPart('clothes.loincloth', (0.89, 1.05))
addTube([(0, 0, 0.83, 0.186, 0.150, hem), *belt], ['cloth', 'accent'], 8)
addFlap(0.74, 0.05)
startPart('clothes.kilt', (0.72, 1.05))
addTube([(0, 0, 0.60, 0.215, 0.195, hem), (0, 0, 0.85, 0.185, 0.160, hem), *belt], ['clothShade', 'cloth', 'gold'], 8)
addFlap(0.63, 0.055)
startPart('clothes.longKilt', (0.36, 1.05))
addTube([(0, 0, 0.27, 0.215, 0.190, lowHem), (0, 0, 0.60, 0.205, 0.185, hem), (0, 0, 0.85, 0.185, 0.160, hem), *belt], ['clothShade', 'cloth', 'cloth', 'accent'], 8)
startPart('clothes.dress', (0.30, 1.36))
addTube([
    (0, 0, 0.20, 0.185, 0.160, lowHem), (0, 0, 0.56, 0.180, 0.155, hem), (0, 0, 0.90, 0.176, 0.140, hem), (0, 0, 1.02, 0.164, 0.118, 'hips'),
    (0, 0, 1.12, 0.140, 0.104, 'spine'), (0, -0.005, 1.31, 0.192, 0.130, 'spine'), (0, -0.002, 1.40, 0.202, 0.124, 'spine'),
], ['accent', 'cloth', 'cloth', 'cloth', 'clothShade', 'cloth'], 8, 0.5)
for sign in (1, -1):  # broad straps over the shoulders
    strap = [addVertex((sign * x, y, z), 'spine') for x, y, z in (
        (0.045, -0.128, 1.39), (0.135, -0.108, 1.39), (0.135, -0.066, 1.505), (0.070, -0.084, 1.530), (0.070, 0.092, 1.530), (0.135, 0.074, 1.505), (0.135, 0.110, 1.39), (0.045, 0.130, 1.39))]
    for a, b, c, d in ((0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 6, 7)):
        addFace([strap[i] for i in ((a, b, c, d) if sign > 0 else (d, c, b, a))], 'cloth')
startPart('clothes.robe', (0.42, 1.48))
addTube([
    (0, 0, 0.32, 0.235, 0.200, lowHem), (0, 0, 0.62, 0.218, 0.190, hem), (0, 0, 0.90, 0.192, 0.152, hem), (0, 0, 1.06, 0.166, 0.122, 'hips'), (0, 0, 1.11, 0.162, 0.118, 'spine'),
    (0, -0.005, 1.31, 0.202, 0.136, 'spine'), (0, 0, 1.45, 0.214, 0.126, 'spine'), (0, 0.004, 1.548, 0.112, 0.088, 'spine'),
], ['accent', 'cloth', 'cloth', 'accent', 'clothShade', 'cloth', 'cloth'], 8, 0.5)
for side, sign in (('L', 1), ('R', -1)):  # wide sleeves to the elbow
    addTube([
        (sign * 0.252, 0.010, 1.170, 0.078, 0.084, f'upperArm.{side}'), (sign * 0.232, 0.004, 1.380, 0.066, 0.072, f'upperArm.{side}'), (sign * 0.196, 0.000, 1.510, 0.046, 0.060, f'upperArm.{side}'),
    ], ['clothShade', 'cloth'], 6, 0, 'cloth')

# ----- Extras -----
startPart('extra.collar')
addTube([(0, -0.002, 1.425, 0.212, 0.124, 'spine'), (0, 0.003, 1.500, 0.152, 0.106, 'spine'), (0, 0.005, 1.560, 0.074, 0.068, 'spine')], ['accent', 'gold'], 8, 0.5)
startPart('extra.bracelets')
for side, sign in (('L', 1), ('R', -1)):
    addTube([(sign * 0.274, -0.018, 0.93, 0.036, 0.037, f'foreArm.{side}'), (sign * 0.272, -0.014, 0.975, 0.038, 0.039, f'foreArm.{side}')], ['gold'], 5)
startPart('extra.beard')
addTube([(0, -0.092, 1.585, 0.012, 0.012, 'head'), (0, -0.078, 1.640, 0.030, 0.024, 'head'), (0, -0.056, 1.700, 0.070, 0.052, 'head')], ['hair', 'hair'], 6, 0.5, None, 'hair')
startPart('extra.top', (1.20, 1.36))
addTube([(0, -0.003, 1.17, 0.146, 0.106, 'spine'), (0, -0.005, 1.31, 0.190, 0.129, 'spine'), (0, -0.002, 1.40, 0.200, 0.122, 'spine')], ['clothShade', 'cloth'], 8, 0.5)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
materials = []
for name, color in COLORS.items():
    material = bpy.data.materials.new(name)
    red, green, blue = (int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    material.diffuse_color = (red ** 2.2, green ** 2.2, blue ** 2.2, 1)
    materials.append(material)
bodies = []
for name, (partMesh, owners, covers) in parts.items():
    data = bpy.data.meshes.new(name)
    for material in materials:
        data.materials.append(material)
    partMesh.verts.index_update()
    groups = {vertex.index: bone for vertex, bone in owners.items()}
    partMesh.to_mesh(data)
    part = bpy.data.objects.new(name, data)
    part['covers'] = covers
    scene.collection.objects.link(part)
    for bone in BONES:
        members = [i for i, own in groups.items() if own == bone]
        if members:
            part.vertex_groups.new(name=bone).add(members, 1, 'REPLACE')
    bodies.append(part)
    if name == 'body':
        soles = [(vertex.co.copy(), groups[vertex.index]) for vertex in data.vertices if vertex.co.z < 0.001]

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
for part in bodies:
    part.parent = skeleton
    part.modifiers.new('skeleton', 'ARMATURE').object = skeleton
    # Only one outfit shows when the file is opened. The others are there too: click their eye in the list.
    part.hide_set(part.name not in ('body', 'hair.wig', 'clothes.kilt', 'extra.collar', 'extra.bracelets'))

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
        lowest = min((reach[bone] @ place).z for place, bone in soles)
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
print(f'PLAYER {len(parts)} parts, {sum(len(part.data.vertices) for part in bodies)} vertices, {len(BONES)} bones')
