# Augustas OS

The personal site of Augustas Armalis, design engineer and founder from Kaunas: a 3D field with a desk, and a little macOS / iOS-style operating system inside the display.

Live at [augustasarmalis.com](https://augustasarmalis.com).

## Run locally

```bash
bun install
bun run dev
```

## Stack

Next.js (static export), React Three Fiber, Tailwind v4, Motion, Zustand. Deployed to GitHub Pages by `.github/workflows/deploy.yml`.

Asset credits are in [CREDITS.md](CREDITS.md).

## The operating system

`src/store.ts` holds the session: which windows are open, their order, the wallpaper, the settings. A window's position and size are motion values in `src/components/Window.tsx`, so dragging one never draws the rest of the desktop again.

- **Desktop:** `Desktop.tsx` puts together the `MenuBar`, `Dock`, `DesktopIcons`, `Overview` (every window at once), `Window` and `LookWindow` (Quick Look). `origin.ts` remembers what was pressed, so a window opens from it and closes back to it. `keys.ts` sends the keyboard to the app in front.
- **Phone:** `PhoneOS.tsx`. `phoneShots.tsx` takes the pictures of screens shown in the app switcher and under a back swipe.
- **Apps:** one file each in `src/components/apps/`, loaded when first opened. Shared controls and the springs (`M`) are in `ui.tsx`: use those rather than a new curve.
- **Addresses:** `src/links.ts` gives every app, project and song its page. Copy Link uses the same list.

### Wallpapers

`src/wallpapers.ts` lists them. Those made from the site's own worlds are in `public/wallpapers/worlds/`: a still (`<id>.webp`, `<id>-phone.webp`) and a silent 11-second loop beside it (`.mp4`), with thumbnails in `public/wallpapers/thumbs/`. The desktop loops are stored at 60 frames a second, each picture twice: with a slower loop and a film playing in an app, Chrome drops the whole page to 30. The still is always shown first; the loop loads only for the chosen wallpaper, once the desktop is up, and stops when a window fills the screen, the tab is hidden or motion is reduced (`Wallpaper.tsx`).

## Adding photos and films to the Gallery

Drop the originals in a folder (or in `media/inbox/`, which git ignores) and run:

```bash
bun run media -- "/path/to/folder"
```

`scripts/optimize-media.mjs` only reads the originals. It writes web copies to `public/gallery/own/` and the list of them to `src/media.json`, and the Gallery shows them in My travels, the film first, then the photos newest first.

- **Each photo:** turned upright, with all metadata dropped (no EXIF, no GPS). It's saved as webp at three sizes: 800 px for the grid (aim 80 KB or under), 1920 px for the viewer (400 KB or under), and 3200 px, fetched only when zoomed in. A 24 px copy is inlined as a blur-up placeholder.
- **Each film:** H.264 at 1080p at most, capped at 2.6 Mbit/s, with AAC audio, fast start and no metadata. It also gets a webp poster and a 6-second silent 480p loop for its tile.

Only new or changed files are encoded again; add `--force` to redo everything. Titles come from the filename, or the date for camera names like `IMG_1234`. A better title (and an optional `place`) goes in `scripts/media-captions.json`, keyed by the file's id (`porshe.JPG` is `porshe`).

Design work goes through the same script with `--set=work` (into `public/gallery/work/` and `src/work.json`, files named `<project>--<nn>-<caption>.png`, titles in `scripts/work-captions.json`). Add `--add` to bring in a few new pictures and keep the ones already there.

The Gallery shows only your own photos and film, film first, under a few words from you. Design work is on the Webstern page: case study cards, then a gallery of screens chosen by id in `larpo.gallery` in `src/content.ts`, with a link to webstern.co/work. The old `/shots/` address opens Webstern.
