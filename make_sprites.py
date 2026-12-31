from PIL import Image
import os, math

# ==== KONFIG ====
INPUT   = "echo-front.png"     # echo front portrait
OUTDIR  = "sprites-echo"
FW, FH  = 128, 256
WALK_FRAMES = 6
RUN_FRAMES  = 8
# ================

os.makedirs(OUTDIR, exist_ok=True)
base = Image.open(INPUT).convert("RGBA")
base = base.resize((FW, FH), Image.NEAREST)

def bob(img, dy=0, dx=0):
    out = Image.new("RGBA", img.size, (0,0,0,0))
    out.paste(img, (dx, dy))
    return out

def squash(img, top=0, bottom=0):
    w, h = img.size
    mid = h // 2
    out = Image.new("RGBA", img.size, (0,0,0,0))
    top_part = img.crop((0, 0, w, mid)).resize((w, mid - top), Image.NEAREST)   # stretched, no gap
    bot_part = img.crop((0, mid, w, h)).resize((w, h - mid + top + bottom if bottom else h - mid), Image.NEAREST)
    # simpler correct approach: scale top by (1 - top/h), bottom by (1 + top/h)
    top_h = mid - top
    bot_h = (h - mid) + top + bottom
    top_part = img.crop((0, 0, w, mid)).resize((w, max(1, top_h)), Image.NEAREST)
    bot_part = img.crop((0, mid, w, h)).resize((w, max(1, bot_h)), Image.NEAREST)
    out.paste(top_part, (0, 0))
    out.paste(bot_part, (0, mid - top))
    return out

def make_frames(n, run=False):
    frames = []
    for i in range(n):
        t = (i / n) * 2 * math.pi
        if run:
            b = int(round(6 * math.sin(t * 2)))
            s_top = int(round(3 * math.sin(t * 2)))
            s_bot = -s_top
            tilt = int(round(4 * math.sin(t)))
        else:
            b = int(round(3 * math.sin(t * 2)))
            s_top = int(round(2 * math.sin(t * 2)))
            s_bot = -s_top
            tilt = int(round(2 * math.sin(t)))
        f = squash(base, s_top, s_bot)
        f = bob(f, dy=b, dx=tilt)
        frames.append(f)
    return frames

walk_r = make_frames(WALK_FRAMES, run=False)
walk_l = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in walk_r]

run_r  = make_frames(RUN_FRAMES, run=True)
run_l  = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in run_r]

idle   = [base, bob(base, dy=-2), bob(base, dy=-4), bob(base, dy=-2)]

def save_seq(name, frames):
    for i, f in enumerate(frames):
        f.save(f"{OUTDIR}/{name}_{i:02d}.png")

save_seq("walk_right", walk_r)
save_seq("walk_left",  walk_l)
save_seq("run_right",  run_r)
save_seq("run_left",   run_l)
save_seq("idle",       idle)

def sheet(name, frames):
    w = FW * len(frames)
    img = Image.new("RGBA", (w, FH), (0,0,0,0))
    for i, f in enumerate(frames):
        img.paste(f, (i*FW, 0))
    img.save(f"{OUTDIR}/{name}_sheet.png")
    print(f"[OK] {name}_sheet.png  ({w}x{FH})")

sheet("walk_right", walk_r)
sheet("walk_left",  walk_l)
sheet("run_right",  run_r)
sheet("run_left",   run_l)
sheet("idle",       idle)

print("OK - sprites in:", OUTDIR)
