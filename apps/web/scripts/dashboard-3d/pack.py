import os, sys
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE, "../../public/dashboard-3d")
os.chdir(os.path.join(HERE, "out"))
names=sys.argv[1:] or sorted(os.listdir("frames"))
for n in names:
    fr=[Image.open(f"frames/{n}/{n}_{i:02d}.png").convert("RGBA") for i in range(16)]
    w,h=fr[0].size
    strip=Image.new("RGBA",(w*16,h),(0,0,0,0))
    for i,f in enumerate(fr): strip.paste(f,(i*w,0))
    strip.save(f"{OUT}/{n}.webp","WEBP",quality=86,method=6,alpha_quality=90)
    Image.open(f"hero/{n}.png").convert("RGBA").save(f"{OUT}/hero/{n}.webp","WEBP",quality=88,method=6)
print("packed",len(names))
