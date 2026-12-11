import os, shutil
from PIL import Image
from render import svg_png
from final_marks import icon, favicon, fg, bgimg, mono, splash
B="/Volumes/T7/alioth/brand"
open("icon.svg","w").write(icon()); open("favicon.svg","w").write(favicon(64))
for name,fn in [("fg",fg),("bg",bgimg),("mono",mono),("splash",splash)]: open(name+".svg","w").write(fn())
# icon-1024: opaque RGB
im=svg_png(os.path.abspath("icon.svg"),"icon_raw.png",1024,transparent=False)
im.convert("RGB").save(f"{B}/icon-1024.png",optimize=True)
im=svg_png(os.path.abspath("bg.svg"),"bg_raw.png",1024,transparent=False)
im.convert("RGB").save(f"{B}/android-icon-background.png",optimize=True)
for src,dst in [("fg.svg","android-icon-foreground.png"),("mono.svg","android-icon-monochrome.png"),("splash.svg","splash-icon.png")]:
    im=svg_png(os.path.abspath(src),"raw_"+dst,1024,transparent=True)
    im.convert("RGBA").save(f"{B}/{dst}",optimize=True)
# favicon 48: render big then downsample
im=svg_png(os.path.abspath("favicon.svg"),"fav_raw.png",384,transparent=True).convert("RGBA")
im.resize((48,48),Image.LANCZOS).save(f"{B}/favicon.png",optimize=True)
shutil.copy("icon.svg",f"{B}/icon.svg"); shutil.copy("favicon.svg",f"{B}/favicon.svg")
for f in sorted(os.listdir(B)):
    if f.startswith("._"): continue
    p=f"{B}/{f}"
    if f.endswith(".png"):
        im=Image.open(p); ex=im.getextrema()
        alpha = ex[3] if im.mode=="RGBA" else None
        print(f, im.size, im.mode, "alpha range" , alpha)
    else: print(f, os.path.getsize(p),"bytes")
