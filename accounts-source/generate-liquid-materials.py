"""Build-time only optical artwork from liquid-wallpaper.txt.

Run with Python + Pillow + NumPy + Playwright installed. The renderer sees only
the checked-in decorative SVG, not a live page, form, or account data. The
generated CSS is checked in; no browser/CPU rendering pipeline runs in users'
sessions. Build a static convex rounded lens by sampling the source art with
an edge displacement field, and embed its translucent pixels in CSS.
"""
from pathlib import Path
from io import BytesIO
from base64 import b64encode
import os
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
wallpaper = (root / 'liquid-wallpaper.txt').read_text()
# All Softqira chrome shares the same decorative optical material. The quiet
# account wallpaper is preserved behind it; the lens curve itself uses the
# platform's actual authored decorative band.
platform_wallpaper=(root.parent/'assets/liquid-scene.svg').read_text()
with sync_playwright() as pw:
    executable = os.environ.get('CHROMIUM_EXECUTABLE')
    kwargs = {'executable_path': executable} if executable else {}
    browser = pw.chromium.launch(headless=True, args=['--no-sandbox'], **kwargs)
    page = browser.new_page(viewport={'width': 780, 'height': 1200}, device_scale_factor=1)
    page.set_content('<style>html,body{margin:0;padding:0}svg{display:block;width:780px;height:1200px}</style>' + wallpaper)
    raw = page.screenshot()
    page.set_content('<style>html,body{margin:0;padding:0}svg{display:block;width:780px;height:1200px}</style>' + platform_wallpaper)
    platform_raw=page.screenshot()
    browser.close()
source = np.array(Image.open(BytesIO(raw)).convert('RGB')).astype(np.float32)
platform_source=np.array(Image.open(BytesIO(platform_raw)).convert('RGB')).astype(np.float32)

def make_lens(width, height, radius, origin_y, region_height, strength, rim_alpha):
    """Bend the decorative scene along rounded corners; center stays clear."""
    y, x = np.mgrid[0:height,0:width].astype(np.float32)
    x += .5
    y += .5
    px, py = x-width*.5, y-height*.5
    qx, qy = np.abs(px)-(width*.5-radius), np.abs(py)-(height*.5-radius)
    ox, oy = np.maximum(qx,0), np.maximum(qy,0)
    length=np.sqrt(ox*ox+oy*oy)
    depth=radius-length-np.minimum(np.maximum(qx,qy),0)
    normal_x=np.where(length>.001, np.sign(px)*ox/np.maximum(length,.001), np.where(qx>qy,np.sign(px),0))
    normal_y=np.where(length>.001, np.sign(py)*oy/np.maximum(length,.001), np.where(qy>=qx,np.sign(py),0))
    edge=np.clip(1-np.maximum(depth,0)/max(8,radius*.82),0,1)**2
    warped_x=np.clip((x-normal_x*edge*strength-px*.012)/width*760+10,0,778)
    warped_y=np.clip((y-normal_y*edge*strength-py*.012)/height*region_height+origin_y,0,1198)
    xi=np.floor(warped_x).astype(int);yi=np.floor(warped_y).astype(int)
    xf=(warped_x-xi)[...,None];yf=(warped_y-yi)[...,None]
    col=(source[yi,xi]*(1-xf)+source[yi,xi+1]*xf)*(1-yf)+(source[yi+1,xi]*(1-xf)+source[yi+1,xi+1]*xf)*yf
    col=np.clip(col+(normal_x+normal_y)[...,None]*-5.2*edge[...,None],0,255)
    # A light tint keeps content legible and lets the live material underneath
    # show through. Only the rim carries stronger optical energy.
    col=.92*col+.08*np.array([247,251,255],dtype=np.float32)
    alpha=(.055+rim_alpha*np.sqrt(edge))*np.clip(depth,0,1)
    image=Image.fromarray(np.uint8(np.dstack((col,alpha*255))), 'RGBA')
    out=BytesIO()
    image.save(out,format='WEBP',quality=87,method=6)
    return 'url("data:image/webp;base64,'+b64encode(out.getvalue()).decode()+'")'

def make_chrome_lens(width,height,radius,center_y,inside,rim_alpha,band):
    """Match the main platform's exact permanent chrome and dock lens curl."""
    yy,xx=np.mgrid[0:height,0:width].astype(np.float32)
    px=xx+.5-width/2;py=yy+.5-height/2
    qx=np.abs(px)-(width/2-radius);qy=np.abs(py)-(height/2-radius)
    ax=np.maximum(qx,0);ay=np.maximum(qy,0);length=np.hypot(ax,ay)
    depth=-(length+np.minimum(np.maximum(qx,qy),0)-radius)
    nx=np.where(length>.001,np.sign(px)*ax/np.maximum(length,.001),np.where(qx>qy,np.sign(px),0))
    ny=np.where(length>.001,np.sign(py)*ay/np.maximum(length,.001),np.where(qx>qy,0,np.sign(py)))
    t=np.clip(depth/band,0,1);lip=(1-t)**2*(.75+.25*np.cos(t*np.pi*2))
    bend=band*1.85*lip
    crop=780/width
    sx=np.clip(390+(px-nx*bend-px*.035)*crop,0,778.99)
    sy=np.clip(center_y+(py-ny*bend-py*.035)*crop,0,1198.99)
    ix,iy=sx.astype(int),sy.astype(int);fx,fy=sx-ix,sy-iy
    rgb=(platform_source[iy,ix]*(1-fx)[...,None]*(1-fy)[...,None]+platform_source[iy,ix+1]*fx[...,None]*(1-fy)[...,None]+platform_source[iy+1,ix]*(1-fx)[...,None]*fy[...,None]+platform_source[iy+1,ix+1]*fx[...,None]*fy[...,None])
    gleam=lip*(-nx-ny)*10
    rgb=np.clip(rgb+gleam[...,None],0,255)
    alpha=(inside+rim_alpha*(1-t)**1.7)*np.clip(depth,0,1)
    image=Image.fromarray(np.dstack([rgb,np.clip(alpha,0,1)*255]).astype(np.uint8),'RGBA')
    out=BytesIO();image.save(out,format='WEBP',quality=83,method=6)
    return 'url("data:image/webp;base64,'+b64encode(out.getvalue()).decode()+'")'

tokens={
    '--sq-account-lens-card':make_lens(400,450,28,180,730,31,.60),
    '--sq-account-lens-chrome':make_chrome_lens(420,64,30,510,.22,.68,27),
    '--sq-account-lens-dock':make_chrome_lens(390,72,35,610,.20,.65,29),
    '--sq-account-lens-control':make_lens(230,54,24,345,150,17,.61),
}
css='/* Generated from liquid-wallpaper.txt by generate-liquid-materials.py. Prepainted local optical artwork. */\n:root{\n'
css+='\n'.join(' '+k+':'+v+';' for k,v in tokens.items())
css+='\n}\n'
(root/'liquid-material-textures.css').write_text(css)
