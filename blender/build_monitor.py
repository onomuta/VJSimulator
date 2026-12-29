"""プレビューモニター（8型 4:3、plus one HDMI LCD-8000VH5B を手本）を public/models/monitor.glb に書き出す。

寸法は製品ページの公称値: 幅210 × 高さ151.5 × 奥行32mm。1 = 62.1mm。
原点は下辺の中央、手前が -y。端子の位置は src/monitor-layout.json を画面側と共用する。
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_v4 as kit

ROOT = kit.ROOT
L = json.loads((ROOT / "src" / "monitor-layout.json").read_text())
MM = 1 / 62.1
W, H = 210 * MM, 151.5 * MM
FRONT_T, BACK_T = 15 * MM, 17 * MM


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit._materials.clear()
    mat, prism, box, lathe, rr = kit.mat, kit.prism, kit.box, kit.lathe, kit.rounded_rect
    body = mat("#17181a", 0.55, 0.05)
    black = mat("#050506", 0.5)
    gloss = mat("#08090b", 0.08, 0.1)
    wire = mat("#1c1d20", 0.3, 0.8)

    root = bpy.data.objects.new("body", None)
    bpy.context.collection.objects.link(root)
    root.location = (0, 0, 0.05)
    root.rotation_euler.x = L["tilt"]  # 上が奥へ倒れる向き

    def slab(name, w, h, r, y_front, y_back, material, cx=0.0, cz=H / 2, bevel=0.02):
        o = prism(name, rr(w, h, r), 0, y_back - y_front, material, bevel=bevel, parent=root)
        o.rotation_euler.x = math.pi / 2
        o.location = (cx, y_back, cz)
        return o

    # 前の板は y=-FRONT_T..0、背中のふくらみは 0..BACK_T
    slab("front", W, H, 0.2, -FRONT_T, 0, body, bevel=0.045)
    slab("bezel_lip", 170 * MM, 128 * MM, 0.03, -FRONT_T - 0.008, -FRONT_T + 0.01, black, bevel=0.004)
    slab("glass", 165 * MM, 124 * MM, 0.01, -FRONT_T - 0.012, -FRONT_T, gloss, bevel=0.002)
    # 端子のある側（正面から見て左）は、ふくらみが内側に引っ込んで段になる
    x0, x1 = L["stepX"], W / 2 - 0.16
    slab("back", x1 - x0, H - 0.34, 0.1, 0, BACK_T, body, cx=(x0 + x1) / 2, bevel=0.05)
    for i in range(3):  # 側面の操作ボタン
        box(f"key{i}", 0.035, 0.09, 0.2, body, (-W / 2 - 0.008, -FRONT_T / 2, H * 0.68 - i * 0.3), r=0.012, parent=root)

    # 背面: スピーカーの穴と、スタンドの取り付け部
    for i in range(6):
        for j in range(5):
            box(f"spk{i}_{j}", 0.045, 0.006, 0.045, black, (0.45 + i * 0.085, BACK_T + 0.001, H * 0.62 + j * 0.085), r=0.002, parent=root)
    box("mount", 1.2, 0.03, 1.0, body, (0, BACK_T + 0.005, H * 0.45), r=0.02, parent=root)

    # 段の側面に並ぶ端子
    def on_step(name, profile, material, z, n=28):
        o = lathe(name, profile, material, (x0 + 0.005, BACK_T / 2, z), n=n, parent=root)
        o.rotation_euler.y = -math.pi / 2
        return o

    p = L["ports"]
    box("vga", 0.06, 0.2, 0.5, mat("#2443a8", 0.4, 0.1), (x0 - 0.02, BACK_T / 2, p["vga"]), r=0.03, parent=root)
    box("vga_face", 0.02, 0.11, 0.3, black, (x0 - 0.055, BACK_T / 2, p["vga"]), r=0.008, parent=root)
    on_step("video_ring", [(0.085, 0), (0.085, 0.05), (0.07, 0.06)], mat("#e8b800", 0.35, 0.3), p["video"])
    on_step("video_hole", [(0.035, 0.05), (0.035, 0.064)], black, p["video"])
    box("hdmi", 0.02, 0.1, 0.24, black, (x0 - 0.008, BACK_T / 2, p["hdmi"]), r=0.006, parent=root)
    box("power", 0.02, 0.1, 0.13, black, (x0 - 0.008, BACK_T / 2, p["power"]), r=0.006, parent=root)
    o = lathe("aux", [(0.06, 0), (0.06, 0.012), (0.03, 0.014)], black, (x1 - 0.002, BACK_T / 2, p["aux"]), parent=root)
    o.rotation_euler.y = math.pi / 2

    # 針金のチルトスタンド（机に接する側は傾けない）
    def rod(name, a, b):
        d = b - a
        o = lathe(name, [(0.025, 0), (0.025, d.length)], wire, a, n=12)
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)

    hinge_z = H * 0.55
    c, s = math.cos(L["tilt"]), math.sin(L["tilt"])
    hinge_y = BACK_T * c - hinge_z * s + 0.02
    hz = BACK_T * s + hinge_z * c + 0.05
    foot_y = hinge_y + 0.7
    for x in (-0.55, 0.55):
        rod(f"leg{int(x > 0)}", Vector((x, hinge_y, hz)), Vector((x, foot_y, 0.025)))
    rod("foot_bar", Vector((-0.55, foot_y, 0.025)), Vector((0.55, foot_y, 0.025)))

    out = ROOT / "public" / "models" / "monitor.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True, export_apply=True)
    print(f"wrote {out} ({len(bpy.data.objects)} objects)")


main()
