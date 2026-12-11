"""Render SVG/HTML to PNG with headless Chrome. Run the brand scripts from a scratch copy: they write temp files next to themselves."""
import subprocess, sys, os
from PIL import Image
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
HERE=os.path.dirname(os.path.abspath(__file__))
def shot(html_path, out, w, h, transparent=True):
    args=[CHROME,"--headless=new",f"--screenshot={out}",f"--window-size={w},{h}","--hide-scrollbars","--force-device-scale-factor=1",
          "--virtual-time-budget=5000"]
    if transparent: args.append("--default-background-color=00000000")
    args.append("file://"+html_path)
    subprocess.run(args,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
    im=Image.open(out); 
    if im.size!=(w,h): print("WARN size",out,im.size,(w,h))
    return im
def svg_png(svg_path, out, size, transparent=True):
    html=os.path.join(HERE,"_wrap_"+os.path.basename(svg_path)+".html")
    open(html,"w").write(f'<!doctype html><html><head><style>html,body{{margin:0;background:transparent}}img{{display:block}}</style></head><body><img src="{os.path.basename(svg_path)}" width="{size}" height="{size}"></body></html>')
    return shot(html,out,size,size,transparent)
