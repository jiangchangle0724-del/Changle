import sys, time
import numpy as np, bpy
import dancer as D, mesh as M, studio as S
import kit
kit.reset()
PAL = dict(skin="#fbf8ff", ink="ink", top="#8f7bff", trim="#ffffff", pants="#2c2560", waist="#ffd84a", glove="#ffffff", glow="#ffe14a", shoe="#ff5fa2", sole="#ffffff")
mats = {k: S.surface(k, c) for k, c in PAL.items()}
t0 = time.time(); total = 0
def put(name, f, lo, hi, faces, slot, step=0.004, R=np.eye(3), at=(0, 0, 0), mirror=False):
    global total
    v, n, t = M.shape(f, lo, hi, faces, step)
    if mirror: v = v * [-1, 1, 1]; n = n * [-1, 1, 1]; t = t[:, ::-1]
    v = v @ np.asarray(R).T + np.asarray(at); n = n @ np.asarray(R).T
    S.mesh(name, v, n, t, mats[slot]); total += len(v)
    print(name, len(v), len(t), round(time.time() - t0, 1), flush=True)
put("head", D.head, D.HC - 0.27, D.HC + 0.27, 1700, "skin")
put("neck", D.neck, D.HEAD - 0.32, D.HEAD + 0.2, 160, "skin")
put("top", D.top, (-0.75, 0.86, -0.2), (0.75, 1.52, 0.2), 1600, "top")
put("pants", D.pants, (-0.35, 0.04, -0.2), (0.35, 1.0, 0.2), 1300, "pants")
put("hem", D.hem, (-0.2, 0.88, -0.17), (0.2, 1.0, 0.17), 300, "waist", 0.003)
put("collar", D.collar, (-0.16, 1.3, -0.16), (0.16, 1.46, 0.18), 300, "trim", 0.003)
for s in "RL":
    put("cuff" + s, D.cuff(s), D.WR[s] - 0.1, D.WR[s] + 0.1, 200, "trim", 0.003)
    put("ankle" + s, D.ankle(s), D.AN[s] - 0.12, D.AN[s] + 0.16, 200, "trim", 0.003)
    put("hand" + s, D.hand("open"), (-0.18, -0.25, -0.08), (0.12, 0.07, 0.11), 700, "glow" if s == "R" else "glove", 0.003, D.REST["hand" + s][1], D.WR[s], mirror=s == "L")
    put("upper" + s, D.upper, (-0.11, -0.1, -0.15), (0.11, 0.12, 0.25), 420, "shoe", 0.003, np.eye(3), D.AN[s])
    put("sole" + s, D.sole, (-0.11, -0.1, -0.16), (0.11, 0.0, 0.26), 300, "sole", 0.003, np.eye(3), D.AN[s])
    put("toecap" + s, D.toecap, (-0.11, -0.1, 0.08), (0.11, 0.03, 0.26), 160, "sole", 0.003, np.eye(3), D.AN[s])
    put("tongue" + s, D.tongue, (-0.06, -0.03, -0.02), (0.06, 0.12, 0.13), 90, "sole", 0.003, np.eye(3), D.AN[s])
    for k in range(3): put(f"lace{k}{s}", D.lace(k), (-0.07, -0.05, 0.03), (0.07, 0.07, 0.14), 50, "sole", 0.002, np.eye(3), D.AN[s])
print("vertices", total)
kit.face(0, -(D.front(0, -0.02) + D.HC[2]) , D.HC[1] - 0.012, 0.42, mood="smile")
kit.ball(0.030, (0, -(D.front(0, 0.12) + D.HC[2]), D.HC[1] + 0.122), (1, 0.35, 1), kit.mat("pip", "pink", rough=0.3, coat=1))
S.look(sys.argv[1] + ".png", samples=20)
import bpy
for o in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]: bpy.data.objects.remove(o)
S.look(sys.argv[1] + "-hand.png", tuple(S.to_blender(D.WR["R"][None])[0]), 0.5, (460, 460), samples=16)
for o in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]: bpy.data.objects.remove(o)
S.look(sys.argv[1] + "-shoe.png", (0.13, 0, 0.07), 0.5, (460, 460), yaw=35, pitch=14, samples=16)
