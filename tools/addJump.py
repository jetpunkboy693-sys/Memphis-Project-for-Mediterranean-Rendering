# Add jump: puts the action `jump` into player.blend and touches nothing else in it. Run it again to replace that action.
# Afterwards edit the action in Blender if you like, and run: npm run model
# Run with: blender --background assets/models/source/player.blend --python-exit-code 1 --python tools/addJump.py
#
# The game does not play it by the clock: the speed up or down chooses the moment (see createPerson in script/playerModel.js).
import math

import bpy
from mathutils import Matrix, Vector

KEYS = 8
# One pose per key, as turns in degrees. Legs: thigh, shin, foot for left and right. Arms: swing (forward is negative), out to the side, elbow.
# stands: the lower foot is on the ground, so the hips sink. Otherwise the body hangs in the air.
POSES = [
    # spine head  left leg         right leg        left arm         right arm        stands
    (30, -22, (-72, 98, -26), (-72, 98, -26), (48, 8, -22), (48, 8, -22), True),        # crouch, arms back
    (-4, 6, (6, 8, 38), (10, 12, 40), (-150, 14, -14), (-138, 14, -18), False),         # push off, arms up
    (4, 0, (-74, 82, 14), (14, 24, 36), (-52, 30, -50), (-104, 34, -36), False),        # one knee up
    (9, -4, (-84, 98, 12), (-14, 58, 26), (-26, 62, -34), (-44, 66, -30), False),       # the highest point: tucked, arms out
    (7, -8, (-62, 72, 4), (-26, 50, 14), (-14, 78, -22), (-22, 80, -22), False),        # tipping over
    (5, -10, (-38, 40, 0), (-22, 30, 4), (-8, 84, -16), (-12, 84, -16), False),         # falling, legs reach down
    (9, -10, (-26, 26, 0), (-16, 20, 0), (-14, 62, -18), (-14, 62, -18), False),
    (24, -16, (-60, 84, -24), (-54, 78, -24), (-30, 26, -30), (-26, 26, -30), True),    # landing, the knees give way
]

skeleton = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = bpy.data.objects['body']
shown = skeleton.animation_data.action
# The points of the soles, to put the feet on the ground.
names = {group.index: group.name for group in body.vertex_groups}
soles = [(vertex.co.copy(), names[max(vertex.groups, key=lambda group: group.weight).group]) for vertex in body.data.vertices if vertex.co.z < 0.03]


def poseBone(name, x=0, y=0, z=0):
    bone = skeleton.pose.bones[name]
    rest = bone.bone.matrix_local.to_3x3()
    x, y, z = (math.radians(angle) for angle in (x, y, z))
    turn = Matrix.Rotation(z, 3, 'Z') @ Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X')
    bone.rotation_quaternion = (rest.inverted() @ turn @ rest).to_quaternion()


old = bpy.data.actions.get('jump')
if old:
    bpy.data.actions.remove(old)
action = bpy.data.actions.new('jump')
action.use_fake_user = True
action.use_cyclic = True
action['seconds'], action['metres'], action['keys'] = 0.7, 0.0, KEYS
skeleton.animation_data.action = action
for key in range(KEYS + 1):  # the last one repeats the first
    spine, head, *limbs, stands = POSES[key % KEYS]
    for bone in skeleton.pose.bones:
        bone.rotation_mode = 'QUATERNION'
        bone.rotation_quaternion = (1, 0, 0, 0)
        bone.location = (0, 0, 0)
    poseBone('hips', spine * 0.4)
    poseBone('spine', spine * 0.6)
    poseBone('head', head)
    for (side, sign), (thigh, shin, foot), (swing, out, elbow) in zip((('L', 1), ('R', -1)), limbs[:2], limbs[2:]):
        poseBone(f'thigh.{side}', thigh - spine * 0.4 if stands else thigh)
        poseBone(f'shin.{side}', shin)
        poseBone(f'foot.{side}', foot)
        poseBone(f'upperArm.{side}', swing, -sign * out)
        poseBone(f'foreArm.{side}', elbow)
    if stands:
        bpy.context.view_layer.update()
        reach = {bone.name: bone.matrix @ bone.bone.matrix_local.inverted() for bone in skeleton.pose.bones}
        lowest = min((reach[bone] @ place).z for place, bone in soles)
        hips = skeleton.pose.bones['hips']
        hips.location = hips.bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, -lowest))
    frame = 1 + key * 3
    for bone in skeleton.pose.bones:
        bone.keyframe_insert('rotation_quaternion', frame=frame)
        if bone.name in ('hips', 'spine'):
            bone.keyframe_insert('location', frame=frame)
action.use_frame_range = True
action.frame_start, action.frame_end = 1, 1 + KEYS * 3
skeleton.animation_data.action = shown

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_mainfile(compress=True)
print(f'JUMP added with {KEYS} keys; actions: {[a.name for a in bpy.data.actions]}')
