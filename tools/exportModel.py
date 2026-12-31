# Export model: writes the skeleton, the parts and the animations of characters from Blender in the game's own small format,
# assets/models/player.model. Every mesh is a part. A new one called hair.something or clothes.something turns up in the game by itself.
# Run with: npm run model. script/playerModel.js reads it; the format is described in the specs.
#
# The file is one list of 16-bit whole numbers. Blender looks along -Y with Z up; the game looks along -Z with Y up.
import struct
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

TARGET = Path(bpy.data.filepath).resolve().parent.parent / 'player.model'
PLACE = 1024  # steps per metre
TURN = 8192  # steps for 1 in a quaternion
STILL = 0.002  # a bone that never turns or moves more than this is left out

numbers = []
write = lambda *values: numbers.extend(int(round(value)) for value in values)
toGame = lambda v: (-v[0], v[2], v[1])

skeleton = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
parts = [o for o in bpy.data.objects if o.type == 'MESH']
bones = []  # parents always come before their children


def collect(bone):
    bones.append(bone)
    for child in bone.children:
        collect(child)


for bone in skeleton.data.bones:
    if not bone.parent:
        collect(bone)
names = [bone.name for bone in bones]


def writeName(name):
    write(len(name), *name.encode('ascii'))


# --- Bones: name, parent, and the joint they turn around ---
write(len(bones))
for bone in bones:
    writeName(bone.name)
    write(names.index(bone.parent.name) if bone.parent else -1, *(value * PLACE for value in toGame(bone.head_local)))

# --- Colours, by name, so the game can give each character its own ---
materials = list(dict.fromkeys(material.name for part in parts for material in part.data.materials))
write(len(materials))
for name in materials:
    writeName(name)
    write(*(channel ** (1 / 2.2) * 255 for channel in bpy.data.materials[name].diffuse_color[:3]))

# --- Parts ---
write(len(parts))
for part in parts:
    data = part.data
    writeName(part.name)
    write(*(height * PLACE for height in part.get('covers', (0, 0))))
    # Points: all x, then all y, then all z, then the bone of each. Lists of one kind pack better.
    places = [toGame(vertex.co) for vertex in data.vertices]
    write(len(places))
    for axis in range(3):
        write(*(place[axis] * PLACE for place in places))
    for vertex in data.vertices:
        strongest = max(vertex.groups, key=lambda group: group.weight, default=None)
        if strongest is None:
            raise SystemExit(f'{part.name}: vertex {vertex.index} follows no bone')
        write(names.index(part.vertex_groups[strongest.group].name))
    # Triangles: three points and a colour. Each is stored as the difference from the one before.
    data.calc_loop_triangles()
    write(len(data.loop_triangles))
    for corner in range(3):
        last = 0
        for triangle in data.loop_triangles:
            write(triangle.vertices[corner] - last)
            last = triangle.vertices[corner]
    write(*(materials.index(data.materials[triangle.material_index].name) for triangle in data.loop_triangles))

# --- Animations ---
scene = bpy.context.scene
clips = [bpy.data.actions[name] for name in ('idle', 'walk', 'run', 'jump')]  # tools/addJump.py makes the last one


def readPose():
    """How each bone turned and moved, compared with its parent, around its own joint."""
    bpy.context.view_layer.update()
    moved = {name: skeleton.pose.bones[name].matrix @ skeleton.data.bones[name].matrix_local.inverted() for name in names}
    pose = []
    for bone in bones:
        own = moved[bone.parent.name].inverted() @ moved[bone.name] if bone.parent else moved[bone.name]
        turn = own.to_quaternion()
        if turn.w < 0:
            turn.negate()
        offset = own @ bone.head_local - bone.head_local
        pose.append(((-turn.x, turn.z, turn.y), toGame(offset)))
    return pose


def mirrorPose(pose):
    """The same pose with left and right swapped."""
    result = []
    for name in names:
        other = name[:-1] + {'L': 'R', 'R': 'L'}[name[-1]] if name[-2:] in ('.L', '.R') else name
        turn, offset = pose[names.index(other)]
        result.append(((turn[0], -turn[1], -turn[2]), (-offset[0], offset[1], offset[2])))
    return result


def isSame(a, b):
    return all(abs(p - q) < 0.004 for one, two in zip(a, b) for left, right in zip(one, two) for p, q in zip(left, right))


write(len(clips))
for action in clips:
    skeleton.animation_data.action = action
    keys = int(action['keys'])
    start, end = action.frame_range
    poses = []
    for key in range(keys):
        frame = start + (end - start) * key / keys
        scene.frame_set(int(frame), subframe=frame % 1)
        poses.append(readPose())
    # In a step, the second half is the first half with left and right swapped, so half is enough.
    isStep = all(isSame(mirrorPose(poses[key]), poses[key + keys // 2]) for key in range(keys // 2))
    stored = poses[:keys // 2] if isStep else poses
    write(action['seconds'] * 1000, action['metres'] * 1000, len(stored), isStep)
    for kind, scale in ((0, TURN), (1, PLACE)):
        for i in range(len(bones)):
            values = [pose[i][kind] for pose in poses]
            isUsed = any(abs(value) > STILL for place in values for value in place)
            write(isUsed)
            if isUsed:
                for axis in range(3):
                    write(*(pose[i][kind][axis] * scale for pose in stored))

TARGET.write_bytes(struct.pack(f'<{len(numbers)}h', *numbers))
print(f'MODEL {TARGET.name}: {len(numbers) * 2} bytes before packing')
