"""ポータブルDVDプレーヤーを作って public/models/dvd.glb に書き出す。

    npm run model

動く部品: c_door（ディスクの蓋）、disc、c_open、c_play / c_pause / c_stop、lid。
座標は build_v4.py と同じで、画面側の (x, 高さ, z) は Blender の (x, -z, 高さ)。
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_v4 as kit  # 形と材質の道具を共用する

ROOT = kit.ROOT
L = json.loads((ROOT / "src" / "dvd-layout.json").read_text())
W, D, H = L["W"], L["D"], L["H"]


def at(u, w, z=H):
    return Vector(((u - 0.5) * W, D / 2 - w * D, z))


def empty(name, location):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = location
    return e


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit._materials.clear()
    mat, prism, box, lathe, rr = kit.mat, kit.prism, kit.box, kit.lathe, kit.rounded_rect
    body = mat("#1b1c1f", 0.42, 0.15)
    top = mat("#232428", 0.33, 0.2)
    black = mat("#08090a", 0.55)
    gloss = mat("#0b0c0e", 0.12, 0.1)
    key = mat("#34363b", 0.35, 0.25)
    silver = mat("#b9bdc4", 0.25, 0.85)
    disc_m = mat("#cfd6e2", 0.14, 0.95)

    # ---------- 本体 ----------
    prism("base_low", rr(W - 0.04, D - 0.04, 0.16), 0.03, H * 0.45, body, bevel=0.015)
    prism("base_seam", rr(W - 0.07, D - 0.07, 0.15), H * 0.45, H * 0.5, black)
    prism("base_top", rr(W, D, 0.17), H * 0.5, H, top, bevel=0.045)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe(f"foot{sx}{sy}", [(0.08, 0), (0.09, 0.03)], black, (sx * (W / 2 - 0.3), sy * (D / 2 - 0.25), 0))

    # ディスクの入る窪みと、ディスク
    d = L["disc"]
    c = at(d["u"], d["w"])
    lathe("well", [(d["r"] + 0.04, 0), (d["r"] + 0.03, 0.004)], black, c, n=64)
    disc = lathe("disc", [(d["r"], 0.005), (d["r"], 0.012)], disc_m, c, n=64)
    lathe("disc_clear", [(0.17, 0.012), (0.17, 0.0135)], silver, parent=disc)
    lathe("disc_hub", [(0.11, 0.013), (0.11, 0.024), (0.07, 0.028)], black, parent=disc)
    lens = at(d["u"] + 0.13, d["w"])
    box("pickup", 0.16, 0.1, 0.004, gloss, lens + Vector((0, 0, 0.003)), r=0.002)

    # 蓋。原点を奥の蝶番に置く
    r = L["door"]
    dw, dd = (r["u1"] - r["u0"]) * W, (r["w1"] - r["w0"]) * D
    hinge = at((r["u0"] + r["u1"]) / 2, r["w0"], H + 0.028)
    door = prism("c_door", [(x, y - dd / 2) for x, y in rr(dw, dd, 0.1)], 0, 0.035, top, bevel=0.022)
    door.location = hinge
    box("door_line", dw - 0.1, 0.012, 0.004, black, (0, -dd * 0.11, 0.036), r=0.002, parent=door)

    # 左手前の OPEN つまみ
    o = at(0.038, 0.8, H + 0.03)
    latch = prism("c_open", rr(0.2, 0.4, 0.05), 0, 0.045, mat("#3b3e44", 0.45, 0.3), bevel=0.018)
    latch.location = o
    for i in range(4):
        box(f"open_rib{i}", 0.14, 0.018, 0.012, silver, (0, -0.09 + i * 0.055, 0.05), r=0.004, parent=latch)

    # ---------- 操作部 ----------
    for name, (u, w) in L["keys"].items():
        lathe_w = 0.19 if name in ("prev", "next") else 0.13
        k = prism(f"c_{name}", rr(lathe_w, 0.075, 0.025), 0, 0.028, key, bevel=0.012)
        k.location = at(u, w)
    j = L["jog"]
    p = at(j["u"], j["w"])
    lathe("jog_seat", [(j["r"] + 0.035, 0), (j["r"] + 0.02, 0.012)], black, p, n=48)
    lathe("jog_ring", [(j["r"], 0.01), (j["r"], 0.035), (j["r"] * 0.93, 0.05), (j["r"] * 0.66, 0.045)], key, p, n=48)
    lathe("jog_trim", [(j["r"] * 0.66, 0.045), (j["r"] * 0.63, 0.056), (j["r"] * 0.55, 0.05)], silver, p, n=48)
    lathe("jog_enter", [(j["r"] * 0.53, 0.05), (j["r"] * 0.5, 0.068), (j["r"] * 0.35, 0.072)], key, p, n=48)
    for name, (u, w) in L["transport"].items():
        k = prism(f"c_{name}", rr(0.24, 0.13, 0.03), 0, 0.04, silver, bevel=0.016)
        k.location = at(u, w)

    # ---------- 前面 ----------
    front = -D / 2
    for i, x in enumerate((-0.18, -0.06)):
        box(f"led{i}", 0.035, 0.012, 0.025, mat("#2a5a38" if i == 0 else "#5a3a20", 0.3), (x, front, H * 0.68), r=0.004)
    box("ir", 0.17, 0.012, 0.11, gloss, (0.42, front, H * 0.55), r=0.006)
    box("card_frame", 0.6, 0.012, 0.1, key, (1.0, front, H * 0.45), r=0.004)
    box("card_slot", 0.52, 0.016, 0.028, black, (1.0, front, H * 0.45), r=0.003)

    # ---------- 右側面の端子 ----------
    def side(name, profile, material, w, n=28):
        o = lathe(name, profile, material, (W / 2 - 0.012, D / 2 - w * D, H * 0.5), n=n)
        o.rotation_euler.y = math.pi / 2
        return o

    colors = {"av": "#e8b800", "coax": "#d8661c", "phones1": "#1e8a52", "phones2": "#1e8a52"}
    # 映像出力はRCA。黄色い座金と、外へ突き出た金属の筒
    side("av_seat", [(0.1, 0), (0.1, 0.022), (0.088, 0.03)], mat(colors.pop("av"), 0.35, 0.3), L["side"]["av"])
    side("av_barrel", [(0.066, 0.02), (0.066, 0.11), (0.058, 0.118)], silver, L["side"]["av"])
    side("av_insulator", [(0.04, 0.11), (0.04, 0.12)], mat("#e8b800", 0.4), L["side"]["av"])
    side("av_hole", [(0.016, 0.115), (0.016, 0.122)], black, L["side"]["av"])
    for name, color in colors.items():
        side(f"{name}_ring", [(0.075, 0), (0.075, 0.016), (0.06, 0.022)], mat(color, 0.35, 0.3), L["side"][name])
        side(f"{name}_hole", [(0.042, 0.015), (0.042, 0.025)], black, L["side"][name])
    side("dc_ring", [(0.07, 0), (0.07, 0.016)], key, L["side"]["dc"])
    side("dc_hole", [(0.045, 0.012), (0.045, 0.02)], black, L["side"]["dc"])
    side("dc_pin", [(0.012, 0.015), (0.012, 0.032)], silver, L["side"]["dc"], n=12)
    y = D / 2 - L["side"]["power"] * D
    box("power_slot", 0.02, 0.2, 0.08, black, (W / 2 - 0.006, y, H * 0.5), r=0.006)
    box("power_knob", 0.05, 0.08, 0.065, key, (W / 2 + 0.01, y + 0.04, H * 0.5), r=0.01)
    lathe("volume", [(0.14, 0), (0.14, 0.06)], key, (W / 2 - 0.12, front + 0.2, H * 0.3), n=40)

    # ---------- 蝶番 ----------
    lid = L["lid"]
    for x in (-W * 0.29, W * 0.29):
        h = lathe(f"hinge{x:.0f}{int(x > 0)}", [(0.085, -0.16), (0.095, -0.14), (0.095, 0.14), (0.085, 0.16)], body, (x, D / 2 - 0.02, H + 0.05), n=28)
        h.rotation_euler.y = math.pi / 2
        box(f"hinge_arm{int(x > 0)}", 0.3, 0.14, 0.1, body, (x, D / 2 - 0.06, H + 0.02), r=0.03)

    # ---------- 液晶の蓋。原点が蝶番、手前向きが -y ----------
    root = empty("lid", (0, D / 2 - 0.02, H + 0.05))
    lh, lt = lid["h"], lid["t"]

    def slab(name, w, h, r, y0, y1, material, cz, bevel=0.02):
        """立てた板。y0 が手前の面、y1 が奥の面"""
        o = prism(name, rr(w, h, r), 0, y1 - y0, material, bevel=bevel, parent=root)
        o.rotation_euler.x = math.pi / 2
        o.location = (0, y1, cz)
        return o

    slab("lid_shell", W, lh, 0.16, -lt / 2, lt / 2, body, 0.06 + lh / 2, bevel=0.035)
    slab("lid_face", W - 0.1, lh - 0.1, 0.12, -lt / 2 - 0.012, -lt / 2 + 0.01, top, 0.06 + lh / 2, bevel=0.008)
    sw, sh = lid["screen"]
    slab("screen_frame", sw + 0.12, sh + 0.12, 0.04, -lt / 2 - 0.02, -lt / 2, gloss, lid["screenY"], bevel=0.006)
    # 外側の筋目（ヘアライン）
    for i in range(34):
        box(f"brush{i}", W - 0.4, 0.004, 0.006, key, (0, lt / 2, 0.24 + i * 0.05), r=0.001, parent=root)
    for sx in (-1, 1):
        box(f"mark{int(sx > 0)}", 0.05, 0.008, 0.2, mat("#e8e8e4", 0.4), (sx * (W / 2 - 0.13), -lt / 2 - 0.016, lh * 0.83), r=0.003, parent=root)

    out = ROOT / "public" / "models" / "dvd.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True, export_apply=True)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"wrote {out} ({len(bpy.data.objects)} objects, {tris} triangles)")


main()
