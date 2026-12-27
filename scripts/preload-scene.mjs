// After the build: the home page's own HTML asks for the 3D scene's code at once, instead of only when the page's
// scripts have arrived and run (about half a second later on a phone). Quietly does nothing if it cannot find it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const MANIFEST = ".next/server/app/page/react-loadable-manifest.json";
const PAGE = "out/index.html";
const MARK = "Tap the phone to start"; // a line only the scene has (Room.tsx)

if (existsSync(MANIFEST) && existsSync(PAGE)) {
  const js = (e) => e.files.filter((f) => f.endsWith(".js"));
  const scene = Object.values(JSON.parse(readFileSync(MANIFEST, "utf8"))).find((e) => js(e).some((f) => readFileSync(`.next/${f}`, "utf8").includes(MARK)));
  if (scene) {
    // (not for a visitor who asked for less motion: they go to the desktop and never load it)
    const tags = js(scene)
      .map((f) => `<link rel="preload" as="script" href="/_next/${f}" fetchpriority="low" media="(prefers-reduced-motion: no-preference)"/>`)
      .join("");
    writeFileSync(PAGE, readFileSync(PAGE, "utf8").replace("</head>", `${tags}</head>`));
    console.log(`scene preloaded from the page: ${js(scene).length} files`);
  } else console.warn("scene chunk not found: nothing preloaded");
}
