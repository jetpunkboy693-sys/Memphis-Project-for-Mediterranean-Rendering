# Create player: builds the first version of the characters in Blender: people in modern clothes with ancient Egyptian touches, with three animations.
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
    'gold': '#e0b040', 'trousers': '#b49a72', 'trousersShade': '#9c845f', 'accent': '#3a6f8c', 'sandal': '#7d5a35', 'eye': '#1c1513',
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

# ----- Clothes. Modern cuts with old Egyptian touches: broad collars in blue and gold, sashes, gold trim -----
# A hem follows the legs, and the middle of its front and back follow the hips.
hem = lambda place: 'hips' if abs(place[0]) < 0.05 else 'thigh.L' if place[0] > 0 else 'thigh.R'
SIDES = (('L', 1), ('R', -1))


def addShirt(low=1.0, bottom='cloth', grow=0.0):
    """A shirt with a broad collar: blue, gold, blue."""
    addTube([
        (0, 0, low, 0.166 + grow, 0.120 + grow, 'hips'), (0, 0, 1.12, 0.148 + grow, 0.110 + grow, 'spine'), (0, -0.005, 1.31, 0.196 + grow, 0.133 + grow, 'spine'),
        (0, 0, 1.43, 0.217 + grow, 0.126 + grow, 'spine'), (0, 0.002, 1.49, 0.176, 0.112, 'spine'), (0, 0.004, 1.54, 0.114, 0.087, 'spine'), (0, 0.005, 1.575, 0.070, 0.067, 'spine'),
    ], [bottom, 'cloth', 'cloth', 'accent', 'gold', 'accent'], 8, 0.5)


def addSleeves(foot, trim, wide=1.0):
    """Short sleeves end above the elbow (foot > 1.19), long ones at the wrist."""
    for side, sign in SIDES:
        rings = [(sign * 0.236, 0.005, 1.36, 0.062 * wide, 0.067 * wide, f'upperArm.{side}'), (sign * 0.198, 0, 1.512, 0.048, 0.061, f'upperArm.{side}')]
        if foot > 1.19:
            ends = [(sign * 0.246, 0.008, foot, 0.062 * wide, 0.066 * wide, f'upperArm.{side}'), (sign * 0.243, 0.007, foot + 0.03, 0.062 * wide, 0.066 * wide, f'upperArm.{side}')]
            colors = [trim, 'cloth', 'cloth']
        else:
            ends = [
                (sign * 0.274, -0.018, foot, 0.050 * wide, 0.052 * wide, f'foreArm.{side}'), (sign * 0.271, -0.013, foot + 0.04, 0.050 * wide, 0.052 * wide, f'foreArm.{side}'),
                (sign * 0.255, 0.010, 1.19, 0.053 * wide, 0.056 * wide, f'foreArm.{side}'),
            ]
            colors = [trim, 'cloth', 'clothShade', 'cloth']
        addTube(ends + rings, colors, 6, 0, 'cloth', 'clothShade')


def addTrousers(foot, trim):
    """The legs are a part of their own, because they reshape like limbs do and not like a skirt."""
    for side, sign in SIDES:
        rings = [(sign * 0.092, 0, 0.80, 0.078, 0.086, f'thigh.{side}'), (sign * 0.083, 0, 0.97, 0.080, 0.100, f'thigh.{side}')]
        if foot < 0.5:
            rings = [
                (sign * 0.100, 0.018, foot, 0.058, 0.065, f'shin.{side}'), (sign * 0.100, 0.016, foot + 0.05, 0.060, 0.067, f'shin.{side}'),
                (sign * 0.100, -0.008, 0.53, 0.064, 0.070, f'shin.{side}'),
            ] + rings
            colors = [trim, 'trousers', 'trousers', 'trousersShade']
        else:
            rings = [(sign * 0.098, -0.004, foot, 0.076, 0.083, f'thigh.{side}'), (sign * 0.097, -0.004, foot + 0.04, 0.076, 0.083, f'thigh.{side}')] + rings
            colors = [trim, 'trousers', 'trousersShade']
        addTube(rings, colors, 6, 0.5, None, 'trousersShade')


def addSeat():
    """Trousers around the hips, with a belt."""
    addTube([(0, 0, 0.88, 0.140, 0.104, 'hips'), (0, 0, 0.98, 0.160, 0.116, 'hips'), (0, 0, 1.03, 0.158, 0.114, 'hips'), (0, 0, 1.065, 0.154, 0.111, 'hips')], ['trousersShade', 'trousers', 'gold'], 8, 0.5, None, 'trousersShade')


def addSash(foot, wide):
    """A sash that hangs from the belt and ends in a golden point."""
    top = [addVertex(place, 'hips') for place in ((-wide * 0.8, -0.124, 1.05), (wide * 0.8, -0.124, 1.05))]
    middle = [addVertex(place, 'hips') for place in ((-wide, -0.150, foot + 0.09), (wide, -0.150, foot + 0.09))]
    end = [addVertex(place, 'hips') for place in ((-wide * 1.05, -0.154, foot + 0.05), (wide * 1.05, -0.154, foot + 0.05), (0, -0.158, foot))]
    addFace((middle[0], middle[1], top[1], top[0]), 'accent')
    addFace((end[0], end[1], middle[1], middle[0]), 'gold')
    addFace((end[0], end[2], end[1]), 'gold')


# A white shirt over straight trousers.
startPart('clothes.shirt', (0.17, 1.55))
addShirt(0.99, 'clothShade')
addSleeves(1.27, 'gold')
addSeat()
startPart('clothes.shirt.legs')
addTrousers(0.12, 'trousersShade')

# A sleeveless top and shorts with a sash.
startPart('clothes.shorts', (0.66, 1.55))
addShirt(1.04, 'gold')
addSeat()
addSash(0.72, 0.045)
startPart('clothes.shorts.legs')
addTrousers(0.60, 'gold')

# A long-sleeved tunic to the thighs, with a wide golden belt.
startPart('clothes.tunic', (0.17, 1.55))
addShirt(1.09, 'cloth', 0.004)
addSleeves(0.93, 'accent')
addTube([(0, 0, 0.70, 0.200, 0.172, hem), (0, 0, 0.75, 0.196, 0.166, hem), (0, 0, 1.02, 0.164, 0.120, 'hips'), (0, 0, 1.10, 0.156, 0.115, 'hips')], ['accent', 'cloth', 'gold'], 8)
startPart('clothes.tunic.legs')
addTrousers(0.12, 'gold')

# A sleeveless dress to below the knee.
startPart('clothes.dress', (0.56, 1.55))
addShirt(1.04, 'gold')
addTube([(0, 0, 0.45, 0.196, 0.168, hem), (0, 0, 0.49, 0.194, 0.166, hem), (0, 0, 0.53, 0.192, 0.164, hem), (0, 0, 0.90, 0.178, 0.142, hem), (0, 0, 1.05, 0.162, 0.117, 'hips')], ['gold', 'accent', 'cloth', 'cloth'], 8, 0.5)
addSash(0.74, 0.035)

# A long open coat over a shirt and trousers.
startPart('clothes.coat', (0.17, 1.55))
addShirt(0.99, 'clothShade')
addSeat()
addTube([
    (0, 0.010, 0.46, 0.222, 0.196, hem), (0, 0.008, 0.51, 0.220, 0.194, hem), (0, 0.004, 0.90, 0.194, 0.156, hem), (0, 0, 1.10, 0.172, 0.130, 'spine'),
    (0, -0.002, 1.31, 0.214, 0.146, 'spine'), (0, 0.004, 1.45, 0.226, 0.134, 'spine'), (0, 0.020, 1.545, 0.120, 0.094, 'spine'),
], ['gold', 'accent', 'accent', 'accent', 'accent', 'gold'], 8, 0, None, None, lambda ring, side: side in (0, 7))
for side, sign in SIDES:
    addTube([
        (sign * 0.274, -0.018, 0.94, 0.058, 0.060, f'foreArm.{side}'), (sign * 0.271, -0.013, 0.98, 0.058, 0.060, f'foreArm.{side}'), (sign * 0.255, 0.010, 1.19, 0.060, 0.063, f'foreArm.{side}'),
        (sign * 0.236, 0.005, 1.36, 0.068, 0.073, f'upperArm.{side}'), (sign * 0.198, 0, 1.520, 0.052, 0.066, f'upperArm.{side}'),
    ], ['gold', 'accent', 'accent', 'accent'], 6, 0, 'accent', 'accent')
startPart('clothes.coat.legs')
addTrousers(0.12, 'trousersShade')

# ----- Extras -----
startPart('extra.collar')
addTube([(0, -0.004, 1.385, 0.219, 0.138, 'spine'), (0, 0.001, 1.475, 0.196, 0.121, 'spine'), (0, 0.005, 1.580, 0.078, 0.073, 'spine')], ['gold', 'accent'], 8, 0.5)
startPart('extra.bracelets')
for side, sign in (('L', 1), ('R', -1)):
    addTube([(sign * 0.274, -0.018, 0.93, 0.036, 0.037, f'foreArm.{side}'), (sign * 0.272, -0.014, 0.975, 0.038, 0.039, f'foreArm.{side}')], ['gold'], 5)
startPart('extra.beard')
addTube([(0, -0.092, 1.585, 0.012, 0.012, 'head'), (0, -0.078, 1.640, 0.030, 0.024, 'head'), (0, -0.056, 1.700, 0.070, 0.052, 'head')], ['hair', 'hair'], 6, 0.5, None, 'hair')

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
    part.hide_set(part.name not in ('body', 'hair.wig', 'clothes.shirt', 'clothes.shirt.legs', 'extra.bracelets'))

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
# The jump is made by tools/addJump.py. Run that next, or the export has no jump.
print(f'PLAYER {len(parts)} parts, {sum(len(part.data.vertices) for part in bodies)} vertices, {len(BONES)} bones')
