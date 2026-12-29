"""V-4の本体を作って public/models/v4.glb に書き出す。

    npm run model

印字は画面側（src/v4.js）で描くので、ここでは形と材質だけを作る。
動く部品の名前は c_<id>、ボタン上のランプは lamp_<id>。
座標は Blender の Z が上。画面側の (x, 高さ, z) は Blender の (x, -z, 高さ)。
"""
import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
L = json.loads((ROOT / "src" / "v4-layout.json").read_text())
K, (CX, CY), TOP = L["K"], L["center"], L["top"]
KY = L["KY"]  # 奥行きの縮尺。丸い部品の形は K のまま、位置だけ KY で伸ばす
# 上面は奥が高く手前が低い。上面の部品は傾いた親 "deck" の中で、高さ0を表面として作る
_bx0, _by0, _bx1, _by1 = L["body"]
HALF_W = (_bx1 - _bx0) * K / 2
BODY_CX = ((_bx0 + _bx1) / 2 - CX) * K
Y_BACK, Y_FRONT = -(_by0 - CY) * KY, -(_by1 - CY) * KY
TILT = math.atan((L["slope"]["back"] - L["slope"]["front"]) / (Y_BACK - Y_FRONT))
Z_CENTER = L["slope"]["back"] - Y_BACK * math.tan(TILT)


def surface(y):
    """床から見た上面の高さ"""
    return Z_CENTER + y * math.tan(TILT)


def pos(px, py, z=0.0):
    return Vector(((px - CX) * K, -(py - CY) * KY, z))


# ---------- 材質 ----------
def linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


_materials = {}


def mat(color, rough=0.5, metal=0.0):
    key = (color, rough, metal)
    if key not in _materials:
        m = bpy.data.materials.new(f"m_{color[1:]}_{int(rough * 100)}_{int(metal * 100)}")
        m.use_nodes = True
        bsdf = m.node_tree.nodes["Principled BSDF"]
        rgb = [linear(int(color[i:i + 2], 16) / 255) for i in (1, 3, 5)]
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        _materials[key] = m
    return _materials[key]


SILVER = mat("#cdd1d6", 0.38, 0.6)
SILVER_D = mat("#a9adb4", 0.42, 0.7)
CHROME = mat("#e6e9ee", 0.18, 0.95)
BLACK = mat("#141518", 0.45)
RUBBER = mat("#202227", 0.75)
GRAPHITE = mat("#33353b", 0.4, 0.3)
WHITE = mat("#f2f2ee", 0.5)
YELLOW = mat("#f2c500", 0.35)
GOLD = mat("#c9a24a", 0.3, 0.9)


# ---------- 形 ----------
def finish(bm, name, material, location=(0, 0, 0), smooth=True, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.set_sharp_from_angle(angle=math.radians(38))
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if parent:
        obj.parent = parent
    return obj


def rounded_rect(w, d, r, seg=5):
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def circle(r, n=32):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def prism(name, outline, z0, z1, material, at=(0, 0), bevel=0.0, seg=3, parent=None):
    """輪郭を z0 から z1 まで押し出し、上の角を丸める"""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, verts=[v for v in top if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, z1 - z0))
    if bevel:
        edges = [e for e in bm.edges if all(abs(v.co.z - z1) < 1e-6 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    return finish(bm, name, material, (at[0], at[1], 0), parent=parent)


def lathe(name, profile, material, location=(0, 0, 0), n=32, parent=None):
    """(半径, 高さ) の並びを回転させた形"""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return finish(bm, name, material, location, parent=parent)


def box(name, w, d, h, material, location, r=0.01, parent=None):
    obj = prism(name, rounded_rect(w, d, r), -h / 2, h / 2, material, bevel=min(r, h / 3), seg=2, parent=parent)
    obj.location = location
    return obj


def screw(name, p, r=0.035):
    lathe(name, [(r, 0), (r, 0.012), (r * 0.7, 0.022)], SILVER_D, p, n=20)
    for a in (0, 90):
        o = box(f"{name}_{a}", r * 1.1, r * 0.22, 0.006, BLACK, p + Vector((0, 0, 0.022)), r=0.002)
        o.rotation_euler.z = math.radians(a + 45)


# ---------- 本体 ----------
def wedge(name, outline, z0, drop, material, at, bevel=0.0):
    """上面が傾いた台。drop は表面からどれだけ下げるか"""
    obj = prism(name, outline, z0, Z_CENTER, material, at=at, bevel=bevel)
    for v in obj.data.vertices:
        if v.co.z > z0 + 1e-5:
            v.co.z += surface(v.co.y + at[1]) - Z_CENTER - drop
    return obj


def chassis():
    w, d = HALF_W * 2, Y_BACK - Y_FRONT
    cy = (Y_BACK + Y_FRONT) / 2
    side = mat("#5f636c", 0.45, 0.45)
    wedge("shell", rounded_rect(w - 0.03, d - 0.05, 0.06), 0.07, 0.04, side, (BODY_CX, cy), bevel=0.012)
    wedge("base", rounded_rect(w - 0.1, d - 0.1, 0.05), 0.035, surface(cy) - 0.07, GRAPHITE, (BODY_CX, cy))
    # 背面は銀色の板。上面の板が折れて続いている形
    f = L["rearFace"]
    h = f["top"] - f["bottom"]
    box("rearpanel", w, 0.04, h, SILVER, (BODY_CX, Y_BACK - 0.02, f["bottom"] + h / 2), r=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe(f"foot{sx}{sy}", [(0.11, 0.0), (0.12, 0.035)], RUBBER, (BODY_CX + sx * (w / 2 - 0.25), cy + sy * (d / 2 - 0.25), 0))
        for i, fy in enumerate((-0.36, 0.3)):
            y = cy + fy * d
            o = lathe(f"sidescrew{sx}{i}", [(0.05, 0), (0.04, 0.018)], BLACK, (BODY_CX + sx * (w / 2 - 0.015), y, surface(y) * 0.6), n=20)
            o.rotation_euler.y = sx * math.pi / 2


def deck_parts():
    """傾いた上面の板と、その上のねじ"""
    w, d = HALF_W * 2, (Y_BACK - Y_FRONT) / math.cos(TILT)
    cy = (Y_BACK + Y_FRONT) / 2 / math.cos(TILT)
    prism("deckplate", rounded_rect(w, d, 0.07), -0.045, 0.0, SILVER, at=(BODY_CX, cy), bevel=0.022)
    for px, py in ((28, 8), (286, 8), (28, 314), (286, 314), (28, 104), (286, 104)):
        screw(f"screw{px}_{py}", pos(px, py, TOP))


def rear_point(u, v):
    f = L["rearFace"]
    (u0, u1), (v0, v1) = f["u"], f["v"]
    x = BODY_CX + HALF_W - (u - u0) / (u1 - u0) * HALF_W * 2
    z = f["top"] - (v - v0) / (v1 - v0) * (f["top"] - f["bottom"])
    return Vector((x, Y_BACK, z))


def rear():
    """背面の端子、電源スイッチ、コード掛け"""
    def round_part(name, profile, material, p, n=32):
        o = lathe(name, profile, material, p, n=n)
        o.rotation_euler.x = -math.pi / 2  # 後ろ向きに寝かせる
        return o

    for name in ("midiout", "midiin", "sout", "s2", "s1"):
        p = rear_point(*L["rear"][name])
        din = name.startswith("midi")
        r = 0.115 if din else 0.085
        round_part(f"{name}_ring", [(r, 0), (r, 0.022), (r * 0.9, 0.03)], CHROME if not din else BLACK, p)
        round_part(f"{name}_face", [(r * 0.8, 0.02), (r * 0.8, 0.032)], BLACK, p)
        for i, a in enumerate((190, 235, 270, 305, 350) if din else (45, 135, 225, 315)):
            q = p + Vector((math.cos(math.radians(a)) * r * 0.45, 0, math.sin(math.radians(a)) * r * 0.45))
            round_part(f"{name}_pin{i}", [(0.01, 0.028), (0.01, 0.036)], CHROME, q, n=10)
    for i, (u, v) in enumerate(((680, 480), (815, 480), (965, 520), (1055, 520), (100, 620))):
        round_part(f"rscrew{i}", [(0.04, 0), (0.028, 0.02)], SILVER_D, rear_point(u, v), n=20)

    p = rear_point(*L["rear"]["dc"])
    box("dc_house", 0.19, 0.03, 0.17, BLACK, p + Vector((0, 0.015, 0)), r=0.015)
    round_part("dc_hole", [(0.055, 0.028), (0.055, 0.033)], RUBBER, p)
    round_part("dc_pin", [(0.015, 0.03), (0.015, 0.045)], CHROME, p, n=12)

    p = rear_point(*L["rear"]["power"])
    box("power_house", 0.21, 0.02, 0.27, RUBBER, p + Vector((0, 0.01, 0)), r=0.012)
    sw = box("c_power", 0.17, 0.06, 0.23, BLACK, p + Vector((0, 0.035, 0)), r=0.015)
    for i in range(3):
        for j in (-1, 1):
            box(f"power_dot{i}_{j}", 0.022, 0.01, 0.022, GRAPHITE, (j * 0.035, 0.033, 0.03 - i * 0.045), r=0.004, parent=sw)

    p = rear_point(*L["rear"]["hook"])
    box("hook_stem", 0.11, 0.1, 0.24, BLACK, p + Vector((0, 0.05, 0)), r=0.02)
    box("hook_lip", 0.16, 0.05, 0.1, BLACK, p + Vector((0, 0.1, 0.11)), r=0.02)
    round_part("hook_screw", [(0.026, 0.1), (0.02, 0.112)], SILVER_D, p + Vector((0, 0, -0.02)), n=16)
    p = rear_point(*L["rear"]["ground"])
    round_part("ground", [(0.05, 0), (0.05, 0.025), (0.035, 0.03), (0.035, 0.07)], GOLD, p, n=20)


def jacks():
    for name, (px, py, kind) in L["jacks"].items():
        p = pos(px, py, TOP)
        if kind == "rca":
            lathe(f"{name}_nut", [(0.094, 0), (0.094, 0.022), (0.082, 0.028)], CHROME, p, n=6)
            lathe(f"{name}_body", [(0.076, 0.022), (0.076, 0.07), (0.068, 0.082)], GOLD, p)
            lathe(f"{name}_ins", [(0.056, 0.07), (0.056, 0.088)], YELLOW if name != "sout" else BLACK, p)
            lathe(f"{name}_hole", [(0.02, 0.08), (0.02, 0.0895)], BLACK, p, n=16)
        elif kind == "dc":
            lathe(f"{name}_body", [(0.085, 0), (0.085, 0.07), (0.07, 0.085)], BLACK, p)
            lathe(f"{name}_pin", [(0.022, 0.07), (0.022, 0.092)], CHROME, p, n=16)
        else:  # S端子とMIDIは丸いDIN型
            r = 0.092 if kind == "din" else 0.068
            lathe(f"{name}_ring", [(r, 0), (r, 0.04), (r * 0.9, 0.05)], CHROME, p)
            lathe(f"{name}_face", [(r * 0.8, 0.03), (r * 0.8, 0.052)], BLACK, p)
            angles = (200, 245, 270, 295, 340) if kind == "din" else (45, 135, 225, 315)
            for i, a in enumerate(angles):
                q = p + Vector((math.cos(math.radians(a)) * r * 0.45, math.sin(math.radians(a)) * r * 0.45, 0))
                lathe(f"{name}_pin{i}", [(0.009, 0.045), (0.009, 0.056)], CHROME, q, n=10)


def round_buttons():
    for name, (px, py, size, color) in L["round"].items():
        r = size * K / 2
        p = pos(px, py, TOP)
        lathe(f"bezel_{name}", [(r * 1.34, 0), (r * 1.3, 0.022), (r * 1.08, 0.028), (r * 1.06, 0.006)], CHROME, p)
        dome = [(r, 0), (r, 0.05), (r * 0.93, 0.07), (r * 0.72, 0.085), (r * 0.4, 0.094)]
        lathe(f"c_{name}", dome, mat(color, 0.25), p)


def keys():
    w, d = (s * K for s in L["keySize"])
    for bus in "AB":
        xs = [L["keys"][f"in{bus}_{i}"] for i in (1, 4)]
        mid = pos((xs[0][0] + xs[1][0]) / 2, xs[0][1], TOP)
        width = (xs[1][0] - xs[0][0]) * K + w + 0.05
        prism(f"keywell{bus}", rounded_rect(width, d + 0.05, 0.03), TOP - 0.002, TOP + 0.022, BLACK, at=(mid.x, mid.y), bevel=0.008)
    for name, (px, py) in L["keys"].items():
        p = pos(px, py, TOP)
        key = prism(f"c_{name}", rounded_rect(w, d, 0.03), 0, 0.105, mat("#e8e3d5", 0.38), bevel=0.028)
        key.location = p
        box(f"lamp_{name}", 0.028, 0.085, 0.008, mat("#7a6a66", 0.3), (0, d * 0.18, 0.106), r=0.003, parent=key)


def pads():
    for name, (px, py, pw, pd, color) in L["pads"].items():
        w, d = pw * K, pd * K
        p = pos(px, py, TOP)
        prism(f"well_{name}", rounded_rect(w + 0.07, d + 0.07, 0.06), TOP - 0.002, TOP + 0.02, BLACK, at=(p.x, p.y), bevel=0.01)
        pad = prism(f"c_{name}", rounded_rect(w, d, 0.05), 0, 0.11, mat(color, 0.62), bevel=0.035, seg=4)
        pad.location = p


def knurled(r, teeth=26):
    return [((r if i % 2 == 0 else r * 0.9) * math.cos(math.pi * i / teeth), (r if i % 2 == 0 else r * 0.9) * math.sin(math.pi * i / teeth)) for i in range(teeth * 2)]


def knobs():
    for name, (px, py, size) in L["knobs"].items():
        r = size * K
        p = pos(px, py, TOP)
        lathe(f"washer_{name}", [(r * 1.22, 0), (r * 1.18, 0.018), (r * 0.95, 0.022)], CHROME, p)
        skirt = lathe(f"c_{name}", [(r * 1.0, 0.02), (r * 0.98, 0.05), (r * 0.8, 0.062)], BLACK, p)
        prism(f"{name}_grip", knurled(r * 0.8), 0.055, 0.17, GRAPHITE, bevel=0.012, parent=skirt)
        lathe(f"{name}_cap", [(r * 0.62, 0.168), (r * 0.62, 0.178), (r * 0.5, 0.183)], BLACK, parent=skirt)
        box(f"{name}_mark", 0.022, r * 0.66, 0.008, WHITE, (0, r * 0.4, 0.186), r=0.003, parent=skirt)


def display():
    d = L["display"]
    p = pos(d["px"], d["py"], TOP)
    w, h = d["w"] * K, d["h"] * K
    # 表示面は画面側が置くので、縁だけ
    for name, sx, sy, sw, sh in (("t", 0, h / 2 + 0.02, w + 0.08, 0.04), ("b", 0, -h / 2 - 0.02, w + 0.08, 0.04),
                                 ("l", -w / 2 - 0.02, 0, 0.04, h), ("r", w / 2 + 0.02, 0, 0.04, h)):
        box(f"disp_{name}", sw, sh, 0.04, BLACK, p + Vector((sx, sy, 0.015)), r=0.008)


def fader():
    f = L["fader"]
    c = pos(f["px"], f["py"], TOP)
    R = f["plate"] * K
    lathe("plate", [(R, 0), (R, 0.012), (R - 0.02, 0.022)], SILVER, c, n=72)
    lathe("plate_ring", [(R + 0.012, 0), (R + 0.006, 0.014), (R, 0.0)], SILVER_D, c, n=72)
    for i, (dx, dy) in enumerate(((-34, -42), (34, -42), (-34, 42), (34, 42))):
        screw(f"fscrew{i}", pos(f["px"] + dx, f["py"] + dy, TOP + 0.022), r=0.04)

    # かまぼこ形のカバー。支点を中心にした円弧なので、レバーが沿って動く
    pivot = c.z - 0.55
    radius, half_angle, half_depth = 0.69, math.radians(48), 0.25
    n = 28

    def arc(name, r, a0, a1, y0, y1, material, steps=n):
        bm = bmesh.new()
        rows = []
        for i in range(steps + 1):
            a = a0 + (a1 - a0) * i / steps
            x, z = c.x + r * math.sin(a), pivot + r * math.cos(a)
            rows.append((bm.verts.new((x, c.y + y0, z)), bm.verts.new((x, c.y + y1, z))))
        for (a, b), (d, e) in zip(rows, rows[1:]):
            bm.faces.new((a, b, e, d))
        return bm, rows, name, material

    bm, rows, name, material = arc("cover", radius, -half_angle, half_angle, -half_depth, half_depth, GRAPHITE)
    floor = c.z + 0.01
    for side in (0, 1):  # 前後の側面
        low = [bm.verts.new((v[side].co.x, v[side].co.y, floor)) for v in rows]
        for i in range(n):
            bm.faces.new((rows[i][side], rows[i + 1][side], low[i + 1], low[i]))
    finish(bm, name, material)
    for name, y0, y1 in (("slot", -0.028, 0.028),):
        bm, _, n_, m_ = arc(name, radius + 0.002, -0.62, 0.62, y0, y1, BLACK)
        finish(bm, n_, m_)
    for i in range(11):  # 目盛り
        a = -0.5 + i * 0.1
        for s, sy in enumerate((-0.17, 0.17)):
            length = 0.05 + 0.006 * i
            bm, _, n_, m_ = arc(f"tick{i}_{s}", radius + 0.003, a - 0.008, a + 0.008, sy - length / 2, sy + length / 2, WHITE, steps=1)
            finish(bm, n_, m_)

    # レバー。原点が支点
    reach = f["lever"]  # 支点から握りの中心まで
    # 実機の写真から: 握りは丸棒（長さ45mm、直径12mm）。首は短い薄板で、握りの側が広い
    grey = mat("#3b3c41", 0.55)
    half, r, thick = 0.36, 0.1, 0.07
    side = [(-0.07, 0.6), (0.07, 0.6), (0.085, reach - 0.27), (0.2, reach - 0.05), (-0.2, reach - 0.05), (-0.085, reach - 0.27)]
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((-thick / 2, y, z)) for y, z in side])
    pushed = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, verts=[v for v in pushed if isinstance(v, bmesh.types.BMVert)], vec=(thick, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.012, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    stem = finish(bm, "c_tbar", grey, (c.x, c.y, pivot))
    prism("tbar_neck", rounded_rect(0.15, 0.22, 0.03), 0.685, 0.705, BLACK, bevel=0.006, parent=stem)  # カバーの上を滑る板

    # 握り: 両端は面取りして、中央がくぼむ
    grip = lathe("tbar_grip", [(0.046, -half + 0.045), (0.052, -half), (r - 0.022, -half), (r, -half + 0.024),
                               (r, half - 0.024), (r - 0.022, half), (0.052, half), (0.046, half - 0.045)], grey, (0, 0, reach), parent=stem)
    grip.rotation_euler.x = math.pi / 2
    for s in (-1, 1):
        lathe(f"tbar_hole{int(s > 0)}", [(0.047, 0), (0.047, 0.002)], BLACK, (0, s * (half - 0.044), reach), n=24, parent=stem).rotation_euler.x = -s * math.pi / 2


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()
    # 読み直すと材質が消えるので、作り直す
    global SILVER, SILVER_D, CHROME, BLACK, RUBBER, GRAPHITE, WHITE, YELLOW, GOLD
    SILVER, SILVER_D = mat("#cdd1d6", 0.38, 0.6), mat("#a9adb4", 0.42, 0.7)
    CHROME, BLACK = mat("#e6e9ee", 0.18, 0.95), mat("#141518", 0.45)
    RUBBER, GRAPHITE = mat("#202227", 0.75), mat("#33353b", 0.4, 0.3)
    WHITE, YELLOW, GOLD = mat("#f2f2ee", 0.5), mat("#f2c500", 0.35), mat("#c9a24a", 0.3, 0.9)

    chassis()
    rear()
    # ここから下は上面の部品。作ったあとでまとめて傾いた親に入れる
    before = set(bpy.data.objects)
    deck_parts()
    jacks()
    round_buttons()
    keys()
    pads()
    knobs()
    display()
    fader()
    deck = bpy.data.objects.new("deck", None)
    bpy.context.collection.objects.link(deck)
    deck.location = (0, 0, Z_CENTER)
    deck.rotation_euler.x = TILT
    for o in set(bpy.data.objects) - before - {deck}:
        if o.parent is None:
            o.parent = deck

    out = ROOT / "public" / "models" / "v4.glb"
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True, export_apply=True)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"wrote {out} ({len(bpy.data.objects)} objects, {tris} triangles)")


if __name__ == "__main__":
    main()
