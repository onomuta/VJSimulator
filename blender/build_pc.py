"""ノートPC、VJコンソール、ダウンスキャンコンバーターを public/models/pc.glb に書き出す。

1 = 62.1mm。それぞれ laptop / console / conv という親の下に、床の中央を原点にして作る。手前が -y。
"""
import json
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_v4 as kit

ROOT = kit.ROOT
L = json.loads((ROOT / "src" / "pc-layout.json").read_text())
MM = 1 / 62.1


def empty(name, parent=None, location=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.parent, e.location = parent, location
    return e


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit._materials.clear()
    mat, prism, box, lathe, rr = kit.mat, kit.prism, kit.box, kit.lathe, kit.rounded_rect
    black = mat("#0c0d0f", 0.45)
    gloss = mat("#08090b", 0.1, 0.1)
    panel = mat("#17181b", 0.3, 0.2)
    button = mat("#222428", 0.38, 0.1)
    silver = mat("#c6c9cf", 0.34, 0.7)
    keycap = mat("#dcdee2", 0.5, 0.15)
    chrome = mat("#e6e9ee", 0.18, 0.95)
    white = mat("#e9e8e2", 0.45)
    blue = mat("#2443a8", 0.4, 0.1)

    def side_port(name, root, x, y, z, facing, w, h, material, hole=True):
        """facing: 'back' は +y 向き、'left' は -x 向き"""
        if facing == "back":
            box(f"{name}_frame", w, 0.02, h, material, (x, y, z), r=0.008, parent=root)
            if hole:
                box(f"{name}_hole", w * 0.7, 0.012, h * 0.5, black, (x, y + 0.012, z), r=0.004, parent=root)
        else:
            box(f"{name}_frame", 0.02, w, h, material, (x, y, z), r=0.008, parent=root)
            if hole:
                box(f"{name}_hole", 0.012, w * 0.7, h * 0.5, black, (x - 0.012, y, z), r=0.004, parent=root)

    # ---------- ノートPC ----------
    c = L["laptop"]
    w, d, h = c["w"] * MM, c["d"] * MM, c["h"] * MM
    pc = empty("laptop")
    prism("pc_base", rr(w, d, 0.16), 0.03, h, silver, bevel=0.05, parent=pc)
    prism("pc_under", rr(w - 0.2, d - 0.2, 0.12), 0.0, 0.035, black, parent=pc)
    box("pc_hingebar", w - 0.1, 0.45, 0.02, black, (0, d / 2 - 0.3, h + 0.006), r=0.008, parent=pc)
    box("pc_keywell", w - 0.4, 1.75, 0.012, black, (0, 0.55, h + 0.004), r=0.004, parent=pc)
    for row in range(5):
        for col in range(14):
            x = -(w - 0.55) / 2 + (col + 0.5) * (w - 0.55) / 14
            box(f"key{row}_{col}", (w - 0.55) / 14 - 0.045, 0.29, 0.03, keycap, (x, 1.23 - row * 0.34, h + 0.022), r=0.012, parent=pc)
    box("pc_space", 1.7, 0.24, 0.034, keycap, (-0.2, 1.23 - 4 * 0.34, h + 0.024), r=0.012, parent=pc)
    box("pc_pad", 1.55, 0.95, 0.012, mat("#b4b8bf", 0.55, 0.3), (0, -d / 2 + 0.68, h + 0.004), r=0.004, parent=pc)
    for sx in (-1, 1):
        box(f"pc_click{int(sx > 0)}", 0.74, 0.16, 0.022, silver, (sx * 0.39, -d / 2 + 0.1, h + 0.008), r=0.008, parent=pc)
    z = c["portZ"] * MM
    side_port("pc_vga", pc, c["vga"] * MM, d / 2 + 0.004, z, "back", 0.42, 0.14, blue)
    side_port("pc_dc", pc, c["dc"] * MM, d / 2 + 0.004, z, "back", 0.15, 0.15, black)
    side_port("pc_usb", pc, -w / 2 - 0.004, d / 2 - c["usbY"] * MM, z, "left", 0.22, 0.1, chrome)
    lid = empty("pc_lid", pc, (0, d / 2 - 0.1, h + 0.03))
    lid.rotation_euler.x = c["tilt"]
    lh, t = c["lidH"] * MM, 0.13

    def slab(name, sw, sh, r, y0, y1, material, cz, bevel=0.02):
        o = prism(name, rr(sw, sh, r), 0, y1 - y0, material, bevel=bevel, parent=lid)
        o.rotation_euler.x = math.pi / 2
        o.location = (0, y1, cz)

    slab("pc_lidshell", w, lh, 0.14, -t / 2, t / 2, silver, lh / 2 + 0.04, bevel=0.035)
    slab("pc_bezel", w - 0.12, lh - 0.12, 0.08, -t / 2 - 0.012, -t / 2 + 0.01, black, lh / 2 + 0.04, bevel=0.006)

    # ---------- コンソール ----------
    c = L["console"]
    w, d, h = c["w"] * MM, c["d"] * MM, c["h"] * MM
    cs = empty("console")

    def at(x, y, z=h):
        return ((x - c["w"] / 2) * MM, (c["d"] / 2 - y) * MM, z)

    outline = [(-w / 2 + 0.1, d / 2), (w / 2 - 0.45, d / 2), (w / 2, d / 2 - 0.35), (w / 2, -d / 2 + 0.55),
               (w / 2 - 0.6, -d / 2), (-w / 2 + 0.1, -d / 2), (-w / 2, -d / 2 + 0.1), (-w / 2, d / 2 - 0.1)]
    prism("cs_body", outline, 0.02, h, panel, bevel=0.06, parent=cs)
    for name, (x, y, bw, bd) in c["buttons"].items():
        px, py, _ = at(x, y)
        box(f"well_{name}", bw * MM + 0.035, bd * MM + 0.035, 0.01, black, (px, py, h + 0.002), r=0.004, parent=cs)
        b = prism(f"cs_{name}", rr(bw * MM, bd * MM, 0.035), 0, 0.075, button, bevel=0.022, parent=cs)
        b.location = at(x, y)
    for name, (x, y) in c["knobs"].items():
        px, py, _ = at(x, y)
        lathe(f"knobseat_{name}", [(0.17, 0), (0.165, 0.02)], black, (px, py, h), parent=cs)
        k = lathe(f"cs_knob_{name}", [(0.14, 0.02), (0.14, 0.08), (0.1, 0.1), (0.085, 0.3), (0.06, 0.33)], button, (px, py, h), parent=cs)
        lathe(f"tip_{name}", [(0.072, 0.33), (0.066, 0.355), (0.03, 0.362)], white, parent=k)
        box(f"mark_{name}", 0.022, 0.11, 0.012, white, (0, 0.085, 0.29), r=0.003, parent=k)
        for i in range(10):
            a = 2 * math.pi * i / 10
            box(f"grip_{name}{i}", 0.022, 0.022, 0.07, black, (0.138 * math.cos(a), 0.138 * math.sin(a), 0.055), r=0.004, parent=k)
    x, y, r = c["jog"]
    px, py, _ = at(x, y)
    lathe("jogseat", [(r * MM + 0.05, 0), (r * MM + 0.03, 0.02)], black, (px, py, h), n=64, parent=cs)
    jog = lathe("cs_jog", [(r * MM, 0.02), (r * MM, 0.16), (r * MM * 0.88, 0.22), (0.02, 0.22)], button, (px, py, h), n=64, parent=cs)
    lathe("jogrubber", [(r * MM + 0.012, 0.03), (r * MM + 0.012, 0.1), (r * MM, 0.11)], black, n=64, parent=jog)
    lathe("jogdimple", [(0.09, 0.222), (0.07, 0.228)], black, (0, r * MM * 0.55, 0), parent=jog)
    s = c["slider"]
    px, py, _ = at(s["x"], s["y"])
    for dy in (-0.14, 0.14):
        box(f"rail{int(dy > 0)}", s["len"] * MM + 0.3, 0.2, 0.012, silver, (px, py + dy, h + 0.004), r=0.004, parent=cs)
    box("slot", s["len"] * MM + 0.15, 0.06, 0.016, black, (px, py, h + 0.008), r=0.004, parent=cs)
    cap = box("cs_slider", 0.22, 0.42, 0.3, chrome, (px, py, h + 0.16), r=0.05, parent=cs)
    box("capline", 0.02, 0.43, 0.02, black, (0, 0, 0.152), r=0.004, parent=cap)
    for sx in (-1, 1):
        box(f"capridge{int(sx > 0)}", 0.035, 0.42, 0.035, chrome, (sx * 0.085, 0, 0.16), r=0.01, parent=cap)
    side_port("cs_usb", cs, -w / 2 - 0.004, d / 2 - c["usbY"] * MM, h * 0.55, "left", 0.2, 0.18, chrome)

    # ---------- ダウンスキャンコンバーター ----------
    c = L["conv"]
    w, d, h = c["w"] * MM, c["d"] * MM, c["h"] * MM
    cv = empty("conv")
    prism("conv_body", rr(w, d, 0.14), 0.02, h, white, bevel=0.06, parent=cv)
    box("conv_panel", w * 0.62, d * 0.55, 0.012, mat("#8b857c", 0.35, 0.35), (-0.1, -0.22, h + 0.004), r=0.004, parent=cv)
    for i in range(4):
        x = -0.6 + i * 0.34
        lathe(f"conv_key{i}", [(0.065, 0), (0.06, 0.03), (0.02, 0.038)], mat("#c4c2bb", 0.5), (x, -d / 2 + 0.16, h), parent=cv)
    for i in range(10):
        for j in range(2):
            box(f"vent{i}_{j}", 0.11, 0.028, 0.008, black, (-0.675 + i * 0.15, d / 2 - 0.22 - j * 0.12, h + 0.002), r=0.002, parent=cv)
    z = c["portZ"] * MM
    for name in ("rgbout", "rgbin"):  # 奥の面
        x = c[name] * MM
        side_port(f"conv_{name}", cv, x, d / 2 + 0.006, z, "back", 0.5, 0.2, chrome)
        for sx in (-1, 1):
            o = lathe(f"conv_{name}_nut{int(sx > 0)}", [(0.05, 0), (0.05, 0.07)], chrome, (x + sx * 0.33, d / 2, z), n=6, parent=cv)
            o.rotation_euler.x = -math.pi / 2
    for name, color, r in (("svideo", black, 0.13), ("video", mat("#f2c500", 0.35), 0.11)):  # 左の面
        o = lathe(f"conv_{name}", [(r, 0), (r, 0.03), (r * 0.7, 0.04)], chrome if name == "video" else black, (-w / 2 + 0.005, -c[name] * MM, z), parent=cv)
        o.rotation_euler.y = -math.pi / 2
        o2 = lathe(f"conv_{name}_in", [(r * 0.55, 0.03), (r * 0.55, 0.05)], color if name == "video" else chrome, (-w / 2 + 0.005, -c[name] * MM, z), parent=cv)
        o2.rotation_euler.y = -math.pi / 2
    side_port("conv_dc", cv, -w / 2 - 0.004, -c["dc"] * MM, z, "left", 0.2, 0.2, black)

    out = ROOT / "public" / "models" / "pc.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True, export_apply=True)
    print(f"wrote {out} ({len(bpy.data.objects)} objects)")


main()
