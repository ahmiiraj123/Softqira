#!/usr/bin/env python3
"""Local authoring command for explicitly reviewed PUBLIC default visuals.

The production build only discovers the resulting silent MP4/WebP sidecars.
No template HTML is ever executed by this command on a production URL, and
no login, user photo, browser storage, external network or audio is captured.
"""
import argparse
import base64
import functools
import http.server
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import sys
import subprocess
import tempfile
import threading
from urllib.parse import urlsplit

ID = re.compile(r'^[A-Za-z0-9_-]{1,100}$')
DOM_ID = re.compile(r'^[A-Za-z][A-Za-z0-9_-]{0,100}$')
FRAME_FPS, FRAME_COUNT, DURATION = 15, 60, 4

class MetaParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.meta = {}
    def handle_starttag(self, tag, attrs):
        if tag == 'meta':
            a = dict(attrs)
            if a.get('name', '').startswith('softqira-'):
                self.meta[a['name']] = a.get('content', '')

def configuration(file, ident):
    # The existing authored intro predates the opt-in convention. It is the
    # specifically reviewed public default for this feature; no editor changes.
    if ident == 'intro':
        return dict(canvas='c', seek='seek', fps=30, start=36, poster=142, ready='play')
    parser = MetaParser(); parser.feed(file.read_text(encoding='utf-8'))
    m = parser.meta
    if m.get('softqira-reel-preview') != 'public-default-v1':
        return None
    video=m.get('softqira-preview-video')
    if video:
        if not DOM_ID.fullmatch(video): raise ValueError('Invalid preview video ID')
        start=float(m.get('softqira-preview-start','0')); poster=float(m.get('softqira-preview-poster',str(start+2)))
        if not 0<=start<=3600 or not 0<=poster<=3600: raise ValueError('Invalid video preview timestamps')
        return dict(video=video,start=start,poster=poster)
    canvas,seek=m.get('softqira-preview-canvas',''),m.get('softqira-preview-seek','')
    if not DOM_ID.fullmatch(canvas) or not DOM_ID.fullmatch(seek):raise ValueError('Declare one canvas and its deterministic seek control')
    fps=int(m.get('softqira-preview-fps','30'));start=int(m.get('softqira-preview-start','0'));poster=int(m.get('softqira-preview-poster',str(start+fps*2)))
    if not 1<=fps<=120 or not 0<=start<=432000 or not 0<=poster<=432000:raise ValueError('Invalid frame range')
    return dict(canvas=canvas,seek=seek,fps=fps,start=start,poster=poster)

def template_path(root, ident):
    if not ID.fullmatch(ident): raise ValueError('Invalid template ID')
    rel=Path('tools/reel/intro.html') if ident=='intro' else Path('tools/reel/templates')/(ident+'.html')
    file=root/rel
    if file.is_symlink() or not file.is_file():raise ValueError(f'Missing template {ident}')
    if not file.resolve().is_relative_to(root.resolve()):raise ValueError('Template path escapes root')
    return rel,file

class PublicHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        url=urlsplit(self.path)
        if not (url.path.startswith(('/tools/reel/','/tools/assets/','/assets/')) or url.path=='/central-session.js'):
            self.send_error(404);return
        target=Path(self.translate_path(self.path))
        if not target.resolve().is_relative_to(Path(self.directory).resolve()):
            self.send_error(404);return
        super().do_GET()
    def log_message(self,*args): pass

DRAW = """
async ({config,position,width,height})=>{
 const byId=id=>document.getElementById(id);
 let source;
 if(config.video){
  source=byId(config.video);
  if(!(source instanceof HTMLVideoElement))throw Error('Preview video element missing');
  source.muted=true;source.pause();
  if(!Number.isFinite(source.duration))await new Promise((ok,no)=>{
   const t=setTimeout(()=>no(Error('Video metadata unavailable')),5000);
   source.addEventListener('loadedmetadata',()=>{clearTimeout(t);ok()},{once:true});
  });
  if(position>=source.duration)throw Error('Preview source video is shorter than declared interval');
  if(Math.abs(source.currentTime-position)>.001||source.readyState<2){
   await new Promise((ok,no)=>{
    const t=setTimeout(()=>no(Error('Unable to seek visual source')),5000);
    source.addEventListener('seeked',()=>{clearTimeout(t);ok()},{once:true});source.currentTime=position;
   });
  }
 }else{
  source=byId(config.canvas);const seek=byId(config.seek);
  if(!(source instanceof HTMLCanvasElement)||!(seek instanceof HTMLInputElement)||seek.type!=='range')throw Error('Invalid canvas preview interface');
  if(position<Number(seek.min)||position>Number(seek.max))throw Error('Preview frame outside seek range');
  seek.value=String(position);seek.dispatchEvent(new Event('input',{bubbles:true}));
  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
 }
 const sw=source.videoWidth||source.width,sh=source.videoHeight||source.height;
 if(!sw||!sh)throw Error('No visual frame');
 const out=document.createElement('canvas');out.width=width;out.height=height;
 const ctx=out.getContext('2d');ctx.fillStyle='#0d1720';ctx.fillRect(0,0,width,height);
 const scale=Math.min(width/sw,height/sh),dw=sw*scale,dh=sh*scale;
 ctx.drawImage(source,(width-dw)/2,(height-dh)/2,dw,dh);
 return out.toDataURL('image/png').split(',')[1];
}
"""

def encode_frames(temp, output, ident):
    clip=temp/'clip.mp4'; poster=temp/'cover.webp'; motion=temp/'motion.webp'
    commands=[
      ['ffmpeg','-v','error','-y','-framerate',str(FRAME_FPS),'-f','image2','-i',str(temp/'frame-%03d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-preset','slow','-crf','23','-an','-movflags','+faststart','-t',str(DURATION),str(clip)],
      ['ffmpeg','-v','error','-y','-i',str(temp/'cover.png'),'-frames:v','1','-c:v','libwebp','-quality','88','-an',str(poster)],
    ]
    for cmd in commands:subprocess.run(cmd,check=True,timeout=120)
    if clip.stat().st_size>650000:
        retry=commands[0].copy();retry[retry.index('23')]='30';subprocess.run(retry,check=True,timeout=120)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(clip)],timeout=20))
    streams=probe.get('streams',[])
    if len(streams)!=1 or streams[0].get('codec_type')!='video' or streams[0].get('codec_name')!='h264' or not 3<=float(probe['format']['duration'])<=5.1 or clip.stat().st_size>650000 or poster.stat().st_size>150000:
        raise RuntimeError('Generated media is not the expected bounded silent preview')
    # A bounded silent animated image works even where mobile video autoplay is denied.
    for size,fps,quality in [(240,12,74),(180,8,58)]:
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(clip),'-vf',f'fps={fps},scale={size}:-2','-c:v','libwebp_anim','-quality',str(quality),'-loop','0','-an',str(motion)],check=True,timeout=120)
        if motion.stat().st_size<=300000:break
    if motion.stat().st_size>300000:raise RuntimeError('Animated preview exceeds its bounded size')
    output.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(clip,output/(ident+'-preview.mp4'));shutil.copyfile(poster,output/(ident+'-cover.webp'));shutil.copyfile(motion,output/(ident+'-motion.webp'))
    print(f'{ident}: 4s silent video {clip.stat().st_size} bytes, still {poster.stat().st_size} bytes',flush=True)

def capture(browser, site_url, rel, config, ident, output):
    # A fresh, uncredentialed local browser, with all external requests and
    # non-GET requests blocked. No production session or access grant is used.
    context=browser.new_context(viewport={'width':900,'height':900},service_workers='block',accept_downloads=False)
    context.route('**/*',lambda route: route.continue_() if route.request.url.startswith(site_url+'/') and route.request.method in ('GET','HEAD') else route.abort())
    if hasattr(context,'route_web_socket'):
        context.route_web_socket('**/*',lambda socket: socket.close())
    page=context.new_page();page.on('dialog',lambda dialog:dialog.dismiss())
    # Prevent script-triggered playback. We sample visual frames by deterministic
    # seek; no sound, stream or recording API is involved.
    page.add_init_script("HTMLMediaElement.prototype.play=function(){this.muted=true;this.pause();return Promise.resolve()}")
    try:
        page.goto(site_url+'/'+rel.as_posix(),wait_until='domcontentloaded',timeout=20000)
        if config.get('ready'):page.locator('#'+config['ready']+':not(:disabled)').wait_for(timeout=20000)
        elif config.get('canvas'):page.locator('#'+config['canvas']).wait_for(state='attached',timeout=10000)
        else:page.locator('#'+config['video']).wait_for(state='attached',timeout=10000)
        page.evaluate("()=>document.fonts?.ready")
        with tempfile.TemporaryDirectory(prefix='sq-public-reel-frames-') as work:
            tmp=Path(work)
            for i in range(FRAME_COUNT):
                position=config['start']+(i/FRAME_FPS if config.get('video') else round(i*config['fps']/FRAME_FPS))
                data=page.evaluate(DRAW,{'config':config,'position':position,'width':360,'height':640})
                (tmp/f'frame-{i:03d}.png').write_bytes(base64.b64decode(data,validate=True))
            data=page.evaluate(DRAW,{'config':config,'position':config['poster'],'width':540,'height':960})
            (tmp/'cover.png').write_bytes(base64.b64decode(data,validate=True))
            encode_frames(tmp,output,ident)
    finally:context.close()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--reviewed-public-template',action='append',metavar='ID',help='Explicitly reviewed public default template; repeat for multiple')
    g.add_argument('--all-reviewed',action='store_true',help='All reviewed templates with the public-default marker, plus the approved Founder intro')
    p.add_argument('--source-root',type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument('--site-dir',type=Path,help='Public static BUILD output (not repository root)')
    p.add_argument('--automatic',action='store_true',help='Only reviewed new/missing/changed templates; skip authored ready media')
    p.add_argument('--changed-since',default='',help='Optional previous Git revision for automatic capture')
    p.add_argument('--plan-only',action='store_true',help='List eligible template IDs without executing or encoding anything')
    p.add_argument('--output-dir',type=Path,help='Defaults to source-root/tools/reel/media')
    p.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
    p.add_argument('--browser-executable',help='Optional trusted local Chromium executable')
    args=p.parse_args()
    root=args.source_root.resolve();out=(args.output_dir or root/'tools/reel/media').resolve()
    if args.automatic and not args.all_reviewed:p.error('--automatic requires --all-reviewed')
    if not args.plan_only:
        if not args.site_dir:p.error('Specify a built public --site-dir.')
        site=args.site_dir.resolve()
        if site==root or not site.is_dir():p.error('Use a built public site directory, never the repository root.')
        if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):p.error('Local ffmpeg and ffprobe are required.')
    ids=args.reviewed_public_template or (['intro'] if (root/'tools/reel/intro.html').is_file() else [])+[f.stem for f in sorted((root/'tools/reel/templates').glob('*.html')) if f.stem!='intro' and not f.is_symlink()]
    changed=set()
    if args.automatic and re.fullmatch(r'[0-9a-f]{40}',args.changed_since or '') and int(args.changed_since,16):
        diff=subprocess.run(['git','diff','--name-only','-z',args.changed_since,'HEAD','--','tools/reel'],cwd=root,capture_output=True,check=False)
        if diff.returncode==0:changed=set(diff.stdout.decode('utf-8','replace').split('\0'))
    shared_change=any(x.startswith(('tools/reel/templates/','tools/reel/lib/','tools/reel/media/')) and not x.endswith(('.html','-preview.mp4','-cover.webp','-motion.webp')) for x in changed)
    def present(path,max_size):
        return path.is_file() and not path.is_symlink() and 1000<=path.stat().st_size<=max_size
    def ready_pair(clip,poster):
        if not present(clip,650000) or not present(poster,150000):return False
        # Only skip a ready, explicitly supplied pair after the same bounded,
        # non-decoding validation used by production discovery.
        validator=Path(__file__).resolve().with_name('reel-previews.mjs')
        code="import fs from 'node:fs';import {pathToFileURL} from 'node:url';const {readSilentPreview,isWebP}=await import(pathToFileURL(process.argv[1]).href);process.exit(readSilentPreview(fs.readFileSync(process.argv[2]))&&isWebP(fs.readFileSync(process.argv[3]))?0:1)"
        try:return subprocess.run(['node','--input-type=module','-e',code,str(validator),str(clip),str(poster)],capture_output=True,timeout=10).returncode==0
        except (OSError,subprocess.TimeoutExpired):return False
    jobs=[]
    for ident in list(dict.fromkeys(ids))[:100]:
        try:rel,file=template_path(root,ident);config=configuration(file,ident)
        except (ValueError,OSError) as error:
            if args.automatic:print(f'{ident}: skipped unsafe/invalid interface: {error}',file=sys.stderr);continue
            raise
        if config is None:
            if args.all_reviewed:print(f'{ident}: skipped, no explicit public-preview interface.',file=sys.stderr);continue
            p.error(f'{ident}: no reviewed public-preview marker/interface.')
        if args.automatic:
            media=root/'tools/reel/media'
            poster=media/(ident+'-cover.webp')
            if ident=='intro' and not present(poster,150000):poster=media/'founder-intro-cover.webp'
            clip=media/(ident+'-preview.mp4')
            ready=ready_pair(clip,poster) and present(media/(ident+'-motion.webp'),300000)
            visual_changed=rel.as_posix() in changed or shared_change
            authored=clip.relative_to(root).as_posix() in changed
            if ready and (not visual_changed or authored):continue
        if not args.plan_only:
            built=site/rel
            if not built.is_file() or built.is_symlink() or not built.resolve().is_relative_to(site):p.error(f'{ident}: missing built public template')
        jobs.append((ident,rel,config))
    if args.plan_only:
        print(json.dumps([ident for ident,_,_ in jobs]));return
    if not jobs:
        if args.automatic:print('No new or changed reviewed public previews.');return
        p.error('No reviewed visual-preview templates.')
    from playwright.sync_api import sync_playwright
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(PublicHandler,directory=str(site)))
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
        with sync_playwright() as pw:
            if args.engine=='webkit':browser=pw.webkit.launch(headless=True)
            else:
                options={'headless':True,'chromium_sandbox':True,'args':['--mute-audio']}
                if args.browser_executable:options['executable_path']=args.browser_executable
                browser=pw.chromium.launch(**options)
            try:
                for ident,rel,config in jobs:
                    try:capture(browser,f'http://127.0.0.1:{server.server_port}',rel,config,ident,out)
                    except Exception as error:
                        if not args.automatic:raise
                        print(f'::warning::Public preview {ident} could not be generated; keeping still/placeholder ({type(error).__name__}).',file=sys.stderr)
            finally:browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
