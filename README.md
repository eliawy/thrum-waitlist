# THRUM website

The public THRUM homepage: one scroll page (problem, how it works, the machine, prototype, evidence, pricing, FAQ) with a waitlist and newsletter sign-up. Plain HTML, CSS and JS, no build step, made for GitHub Pages.

## Go live on GitHub Pages
1. Repo **Settings → Pages → Build and deployment**: Source "Deploy from a branch", branch `new-homepage`, folder `/ (root)`. Save.
2. After about a minute the site is at `https://eliawy.github.io/thrum-waitlist/`.
3. Own domain later: add it under Settings → Pages → Custom domain (e.g. `thrum.ch`) and set the DNS records GitHub shows.

## Turn on the sign-up form
1. Follow the steps at the top of `backend/waitlist.gs` (Google Apps Script, about 5 minutes).
2. Paste the Web app URL into `js/config.js` as `endpoint` and push.
3. Sign-ups land in the "THRUM Waitlist" Google Sheet. Only email the newsletter to rows with Newsletter = yes.

## Change the machine (new prototype)
Everything about the machine in the hero is in `js/config.js` under `machine`:
- **New 3D model:** export it as `.glb` (from Fusion, Onshape, Blender...), put it in `assets/models/` and point `model` to it. Keep it under about 3 MB. If it is Draco-compressed, decode it first (`npx @gltf-transform/cli copy in.glb out.glb`).
- **No 3D model yet:** set `model: ""` and the hero shows `image` instead (a photo or render).
The rest of the page uses photos in `assets/img/` and `assets/video/`; swap files with the same names to update them.

## Before sharing
- Fill the highlighted placeholders in `imprint.html` and `privacy.html` (name, address, contact email, date).

## Files
- `index.html`, `css/style.css`, `js/main.js`: the page
- `imprint.html`, `privacy.html`: legal pages
- `assets/`: compressed images (WebP), short videos, font, favicon
- `backend/waitlist.gs`: the Google Apps Script that stores sign-ups
