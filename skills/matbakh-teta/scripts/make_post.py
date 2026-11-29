#!/usr/bin/env python3
"""Render a 1080x1350 Instagram post for مطبخ تيتة with the real brand fonts and logo.

Photo post:  make_post.py --photo in.png --text "..." --out post.png [options]
Text post:   make_post.py --bg red --text "..." --out post.png [options]
Use "|" in --text for a line break. Requires Node.js with the playwright package (preinstalled in Claude Code cloud sessions).
"""
import argparse, html, os, shutil, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.normpath(os.path.join(HERE, "..", "assets"))
COLORS = {"cream": "#F6EBD9", "red": "#C8412B", "brown": "#3B2418"}
FONTS = {  # css family, file, weight
    "cairo": ("Cairo", "cairo-ar.woff2", 900),
    "ruqaa": ("Ruqaa", "ruqaa.woff2", 700),
    "marhey": ("Marhey", "marhey.woff2", 700),
}
OVERLAYS = {
    "none": "",
    "dark": "linear-gradient(rgba(59,36,24,.82),rgba(59,36,24,.5) 55%,rgba(59,36,24,0))",
    "cream": "linear-gradient(#F6EBD9,rgba(246,235,217,.85) 45%,rgba(246,235,217,0))",
}
# Forbidden text/background pairs (contrast below 3:1)
BAD = {("red", "brown"), ("brown", "red")}


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--photo")
    a.add_argument("--bg", choices=COLORS)
    a.add_argument("--text", required=True)
    a.add_argument("--font", choices=FONTS, default="cairo")
    a.add_argument("--color", choices=COLORS, default="brown")
    a.add_argument("--size", type=int, default=0, help="font px (auto if 0)")
    a.add_argument("--place", choices=["top", "center", "bottom"], default="top")
    a.add_argument("--overlay", choices=OVERLAYS, default="none", help="gradient behind top text on busy photos")
    a.add_argument("--band", choices=["none", "red", "brown", "cream"], default="none", help="solid band behind the text")
    a.add_argument("--logo", choices=["none", "red", "cream", "brown"], default="none")
    a.add_argument("--logo-pos", choices=["bottom-center", "bottom-right", "bottom-left", "top-left", "top-right", "top-center"], default="bottom-center")
    a.add_argument("--out", required=True)
    o = a.parse_args()
    if not o.photo and not o.bg:
        a.error("give --photo or --bg")
    behind = o.band if o.band != "none" else o.bg
    if behind and (o.color, behind) in BAD:
        a.error(f"{o.color} text on {behind} fails contrast; use cream")
    if o.color == "cream" and (behind == "cream"):
        a.error("cream on cream is invisible")

    work = tempfile.mkdtemp()
    for f in os.listdir(os.path.join(ASSETS, "fonts")):
        shutil.copy(os.path.join(ASSETS, "fonts", f), work)
    fam, ffile, fw = FONTS[o.font]
    lines = [html.escape(x.strip()) for x in o.text.split("|")]
    size = o.size or max(56, min(220 if not o.photo else 120, int(1900 / max(len(l) for l in lines))))
    body = ""
    if o.photo:
        shutil.copy(o.photo, os.path.join(work, "photo.png"))
        body += '<img class="bg" src="photo.png">'
    if o.overlay != "none" and o.photo:
        body += f'<div style="position:absolute;left:0;right:0;top:0;height:520px;background:{OVERLAYS[o.overlay]}"></div>'
    logo_top = o.logo != "none" and o.logo_pos.startswith("top")
    logo_bottom = o.logo != "none" and o.logo_pos.startswith("bottom")
    pos = {"top": "top:%dpx" % (230 if logo_top else 70),
           "center": "top:50%;transform:translateY(-50%)",
           "bottom": "bottom:%dpx" % (250 if logo_bottom else 90)}[o.place]
    band_css = ""
    if o.band != "none":
        band_css = f"background:{COLORS[o.band]};padding:30px 60px;"
    text_html = "<br>".join(lines)
    body += (f'<div style="position:absolute;left:0;right:0;{pos};text-align:center;{band_css}'
             f'font-family:{fam};font-weight:{fw};font-size:{size}px;line-height:1.3;color:{COLORS[o.color]}">{text_html}</div>')
    if o.logo != "none":
        shutil.copy(os.path.join(ASSETS, "logo", f"logo-{o.logo}.png"), os.path.join(work, "logo.png"))
        v, h = o.logo_pos.split("-")
        hcss = {"center": "left:475px", "right": "right:60px", "left": "left:60px"}[h]
        body += f'<img src="logo.png" style="position:absolute;width:130px;{v}:45px;{hcss}">'
    bgc = COLORS[o.bg] if o.bg else "#000"
    page = f"""<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{{font-family:Cairo;font-weight:900;src:url(cairo-ar.woff2)}}
@font-face{{font-family:Cairo;font-weight:900;src:url(cairo-lat.woff2);unicode-range:U+0000-00FF}}
@font-face{{font-family:Ruqaa;font-weight:700;src:url(ruqaa.woff2)}}
@font-face{{font-family:Marhey;font-weight:700;src:url(marhey.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1080px;height:1350px;position:relative;overflow:hidden;background:{bgc}}}
.bg{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
</style></head><body>{body}</body></html>"""
    with open(os.path.join(work, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)

    import subprocess
    js = ("const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();"
          "const p=await b.newPage({viewport:{width:1080,height:1350}});"
          "await p.goto('file://'+process.argv[1]);await p.evaluate(()=>document.fonts.ready);"
          "await p.waitForTimeout(500);await p.screenshot({path:process.argv[2]});await b.close();})();")
    subprocess.run(["node", "-e", js, os.path.join(work, "index.html"), os.path.abspath(o.out)], check=True)
    shutil.rmtree(work, ignore_errors=True)
    print("saved", o.out)


if __name__ == "__main__":
    main()
