# Reel templates and automatic visual previews

Add new self-contained HTML templates here. They are automatically listed after
catalogue refresh. Include `../../assets/platform.js`, call
`SoftqiraGate.guard('reel')` and use `authorizeSave('reel')` before exporting.
Template page IDs derive **exactly** from the filename, including case. Existing
Founder intro lives at `tools/reel/intro.html`; its ID is `intro`.

## Public cover and movement
The production build automatically discovers matching public sidecars in
`tools/reel/media/` for every actual template:

- `<id>-cover.webp` (a WebP still, up to 150 KB)
- `<id>-preview.mp4` (3–5 seconds, H.264, one video track and **no audio**,
  up to 650 KB, at most 960px per side / 540 × 960 pixels total)

No manual catalogue registration, card edits or special ID mapping are needed
for future templates. A valid cover/preview uploads with the template's source.
A pre-rendered, intentionally public authored visual clip can also be supplied
in those names. The build writes the manifest only for actual template IDs and
rejects malformed, oversized, non-silent or missing media.

For an existing authored video file use a **local video element** as the
deterministic public visual source. For a Canvas reel use its real canvas and
frame-seek control. Add the following declarations to **reviewed public demo
templates only**, never real customer data, private uploaded photos or
protected content. These are a deterministic capture interface, not a
production login bypass.

Canvas example:
```html
<meta name="softqira-reel-preview" content="public-default-v1">
<meta name="softqira-preview-canvas" content="my-canvas">
<meta name="softqira-preview-seek" content="frame-slider">
<meta name="softqira-preview-fps" content="30">
<meta name="softqira-preview-start" content="36">
<meta name="softqira-preview-poster" content="142">
<canvas id="my-canvas" width="1080" height="1920"></canvas>
<input type="range" id="frame-slider" min="0" max="935">
```
The template's existing `input` handler must deterministically render the
specified frame on the canvas without playback, audio or network resources.

Local video example (start/poster are seconds for a video):
```html
<meta name="softqira-reel-preview" content="public-default-v1">
<meta name="softqira-preview-video" content="visual-source">
<meta name="softqira-preview-start" content="1">
<meta name="softqira-preview-poster" content="3">
<video id="visual-source" src="../media/my-authored-visual.mp4" preload="auto" muted playsinline></video>
```
The source must be a locally supplied, intentionally public visual. It needs at
least four seconds after the start time. The capture command seeks frames only;
it never copies or records the source audio.

For new or changed explicitly reviewed templates, the GitHub Actions workflow
**Generate public reel previews** automatically captures missing/changed clips
on pushes to main; there is no manual cover command after publishing a supported
template. It skips ready authored sidecars and unchanged templates. Capture runs
in a read-only job with a loopback-only network namespace; a different
write-permission job validates only the media artifact and publishes a
fast-forward commit. It never runs template code or a media encoder with write
credentials. The hosted job runs only while the repository is **public**, where standard
Linux runners are free; private repositories skip hosted capture to avoid
consuming a paid allowance. The local command remains available. There is no
third-party service or paid runner configured.

For previews before pushing, from a reviewed, uncredentialed local development checkout:
```sh
node deployment/build-site.mjs main
python deployment/capture-reel-preview.py --site-dir dist-sites/main --reviewed-public-template my-template
# Or generate every explicitly marked, reviewed public template:
python deployment/capture-reel-preview.py --site-dir dist-sites/main --all-reviewed
```
Requires local Playwright and its browser, FFmpeg and ffprobe; choose
`--engine webkit` when appropriate. The command captures 60 real visual frames
at 15fps and a poster, writes a silent 4-second MP4 and WebP under the standard
sidecar names, and validates the encoded stream before writing. It uses a
fresh local browser, blocks all external network requests and never visits a
production login or uses production credentials. Run this author-side command
only after reviewing the public template code. Production builds only discover
already generated sidecars and **never run template HTML**.

For arbitrary imported HTML lacking the declared deterministic interface,
do not guess or execute it in the production build. The gallery automatically
falls back to its configured static thumbnail, discovered still or placeholder
until a safe public preview is supplied. The authorised catalogue and existing
reel availability/locks still control which cards appear. Public preview
sidecars must be promotional/public by design; never place private content
here. In-view clips play muted and loop; offscreen, document-hidden,
reduced-motion and data-saving users keep a static image.
