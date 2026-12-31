from PIL import Image
import os, math, json

# ================= KONFIG =================
INPUT     = "echo-front.png"   # echo front portrait
OUTDIR    = "sprites-echo"
FW, FH    = 128, 256

WALK_FRAMES = 6
RUN_FRAMES  = 8
IDLE_FRAMES = 4
# ==========================================

os.makedirs(OUTDIR, exist_ok=True)
base = Image.open(INPUT).convert("RGBA")
base = base.resize((FW, FH), Image.NEAREST)

# ---------- Hilfsfunktionen ----------
def bob(img, dy=0, dx=0):
    out = Image.new("RGBA", img.size, (0,0,0,0))
    out.paste(img, (dx, dy))
    return out

def squash(img, top=0, bottom=0):
    """Oberkörper und Unterkörper unterschiedlich verschieben -> Beinbewegung."""
    w, h = img.size
    mid = h // 2
    out = Image.new("RGBA", img.size, (0,0,0,0))
    out.paste(img.crop((0, 0, w, mid)), (0, top))
    out.paste(img.crop((0, mid, w, h)), (0, mid + bottom))
    return out

def make_walk(n):
    frames = []
    for i in range(n):
        t = (i / n) * 2 * math.pi
        top    = int(round(3 * math.sin(t)))
        bottom = -int(round(3 * math.sin(t)))
        dy     = int(round(2 * abs(math.sin(t))))
        f = squash(base, top, bottom)
        f = bob(f, dy=dy)
        frames.append(f)
    return frames

def make_run(n):
    frames = []
    for i in range(n):
        t = (i / n) * 2 * math.pi
        top    = int(round(5 * math.sin(t * 2)))
        bottom = -int(round(5 * math.sin(t * 2)))
        dy     = int(round(4 * abs(math.sin(t * 2))))
        dx     = int(round(3 * math.sin(t)))
        f = squash(base, t, bottom) if False else squash(base, top, bottom)
        f = bob(f, dy=dy, dx=dx)
        frames.append(f)
    return frames

def make_idle(n):
    frames = []
    for i in range(n):
        t = (i / n) * 2 * math.pi
        dy = int(round(2 * math.sin(t)))
        frames.append(bob(base, dy=dy))
    return frames

# ---------- Frames bauen ----------
walk_r = make_walk(WALK_FRAMES)
walk_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in walk_r]

run_r  = make_run(RUN_FRAMES)
run_l  = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in run_r]

idle_r = make_idle(IDLE_FRAMES)
idle_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in idle_r]

# ---------- Einzelne PNGs speichern ----------
def save_frames(name, frames):
    for i, f in enumerate(frames):
        f.save(f"{OUTDIR}/{name}_{i:02d}.png")

save_frames("walk_right", walk_r)
save_frames("walk_left",  walk_l)
save_frames("run_right",  run_r)
save_frames("run_left",   run_l)
save_frames("idle_right", idle_r)
save_frames("idle_left",  idle_l)

# ---------- Sprite-Sheets ----------
def make_sheet(rows):
    cols = max(len(f) for _, f in rows)
    sheet = Image.new("RGBA", (cols * FW, len(rows) * FH), (0,0,0,0))
    for r, (_, frames) in enumerate(rows):
        for c, f in enumerate(frames):
            sheet.paste(f, (c * FW, r * FH))
    return sheet

sheet = make_sheet([
    ("walk_right", walk_r),
    ("walk_left",  walk_l),
    ("run_right",  run_r),
    ("run_left",   run_l),
    ("idle_right", idle_r),
    ("idle_left",  idle_l),
])
sheet.save(f"{OUTDIR}/all_sheet.png")

# ---------- Metadaten ----------
meta = {
    "frame_width":  FW,
    "frame_height": FH,
    "animations": {
        "walk_right": {"row": 0, "frames": WALK_FRAMES, "fps": 10},
        "walk_left":  {"row": 1, "frames": WALK_FRAMES, "fps": 10},
        "run_right":  {"row": 2, "frames": RUN_FRAMES,  "fps": 16},
        "run_left":   {"row": 3, "frames": RUN_FRAMES,  "fps": 16},
        "idle_right": {"row": 4, "frames": IDLE_FRAMES, "fps": 6},
        "idle_left":  {"row": 5, "frames": IDLE_FRAMES, "fps": 6},
    }
}
with open(f"{OUTDIR}/sheet.json", "w") as fp:
    json.dump(meta, fp, indent=2)

print("OK - sprites-echo/all_sheet.png + einzelframes")
