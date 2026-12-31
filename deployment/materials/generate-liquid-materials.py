#!/usr/bin/env python3
"""Bake one stable, curved optical rim from the existing Softqira wallpaper.
No source photo or user data, no runtime pixel sampling. Python/NumPy/Pillow
and Playwright Chromium are authoring-only; the published CSS is self-contained.
"""
from pathlib import Path
import os, tempfile, base64, io
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory() as d:
    path=Path(d)/"wallpaper.png"
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        launch={"headless":True,"args":["--no-sandbox"]}
        if os.environ.get("SOFTQIRA_CHROMIUM"): launch["executable_path"]=os.environ["SOFTQIRA_CHROMIUM"]
        browser=p.chromium.launch(**launch)
        page=browser.new_page(viewport={"width":780,"height":1200},device_scale_factor=1)
        page.goto((root/"assets/liquid-scene.svg").as_uri())
        page.screenshot(path=str(path),omit_background=True)
        browser.close()
    source=np.asarray(Image.open(path).convert("RGB"),dtype=np.float32)
def texture(w,h,r,center_y,inside,edge_strength,band):
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    px=xx+.5-w/2;py=yy+.5-h/2
    qx=np.abs(px)-(w/2-r);qy=np.abs(py)-(h/2-r)
    ax=np.maximum(qx,0);ay=np.maximum(qy,0);length=np.hypot(ax,ay)
    depth=-(length+np.minimum(np.maximum(qx,qy),0)-r)
    nx=np.where(length>.001,np.sign(px)*ax/np.maximum(length,.001),np.where(qx>qy,np.sign(px),0))
    ny=np.where(length>.001,np.sign(py)*ay/np.maximum(length,.001),np.where(qx>qy,0,np.sign(py)))
    t=np.clip(depth/band,0,1);lip=(1-t)**2*(.75+.25*np.cos(t*np.pi*2))
    bend=band*1.85*lip
    # Sample real decorative artwork through an inward-biased convex lens.
    crop=780/w; sx=np.clip(390+(px-nx*bend-px*.035)*crop,0,778.99)
    sy=np.clip(center_y+(py-ny*bend-py*.035)*crop,0,1198.99)
    ix,iy=sx.astype(int),sy.astype(int)
    fx,fy=sx-ix,sy-iy
    rgb=(source[iy,ix]*(1-fx)[...,None]*(1-fy)[...,None]+source[iy,ix+1]*fx[...,None]*(1-fy)[...,None]+source[iy+1,ix]*(1-fx)[...,None]*fy[...,None]+source[iy+1,ix+1]*fx[...,None]*fy[...,None])
    # A restrained chromatic glint, clear centre and stronger thin curved rim.
    gleam=lip*(-nx-ny)*10
    rgb=np.clip(rgb+gleam[...,None],0,255)
    alpha=(inside+edge_strength*(1-t)**1.7)*np.clip(depth,0,1)
    arr=np.dstack([rgb,np.clip(alpha,0,1)*255]).astype(np.uint8)
    image=Image.fromarray(arr,"RGBA")
    buf=io.BytesIO();image.save(buf,format="WEBP",quality=83,method=6)
    return image,base64.b64encode(buf.getvalue()).decode()
spec={
 "card":(340,210,26,530,.14,.62,29),
 "panel":(320,370,25,580,.11,.62,27),
 "chrome":(420,64,30,510,.22,.68,27),
 "dock":(390,72,35,610,.20,.65,29),
 "button":(168,49,24,515,.18,.60,19),
 "icon":(80,80,19,560,.20,.60,19),
}
lines=["/* Generated permanent curved optical material. Run deployment/materials/generate-liquid-materials.py to regenerate. */",":is(body.sq-liquid,body.sq-reel-editor,body[data-sq-game]){"]
for name,args in spec.items():
    im,data=texture(*args);lines.append(f' --sq-lens-{name}:url("data:image/webp;base64,{data}");')
lines.append("}")
(root/"assets/liquid-material-textures.css").write_text("\n".join(lines)+"\n")
