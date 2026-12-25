"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { projects, type AppId } from "@/content";
import { AppIcon } from "./icons";
import MusicShader from "./scene/MusicShader";
import { useChrome } from "./ui";

// Each app is its own chunk. Only the shell, the icons and the player load with the desktop.
const loaders = {
  projects: () => import("./apps/projects"),
  photos: () => import("./apps/photos"),
  gallery: () => import("./apps/gallery"),
  taste: () => import("./apps/taste"),
  doom: () => import("./apps/doom"),
  piano: () => import("./apps/piano"),
  records: () => import("./apps/records"),
  novel: () => import("./apps/novel"),
  contact: () => import("./apps/contact"),
  system: () => import("./apps/system"),
  finder: () => import("./apps/finder"),
  notes: () => import("./apps/notes"),
  browser: () => import("./apps/browser"),
};
// What has arrived already, so an app whose code is here is drawn in its window's first frame.
type Part = keyof typeof loaders;
type Code<K extends Part> = Awaited<ReturnType<(typeof loaders)[K]>>;
const here: { [K in Part]?: Code<K> } = {};
const fetchApp = <K extends Part>(k: K): Promise<Code<K>> =>
  (loaders[k]() as Promise<Code<K>>).then((m) => {
    (here as Record<string, unknown>)[k] = m;
    return m;
  });
// The desktop opens with Music up: its code is fetched as soon as the lock screen shows, so the first window has
// its content the moment it opens.
export const warmFirstWindow = () => void fetchApp("records").catch(() => undefined);
// An app's code is fetched when it is about to be wanted: when the pointer comes to its icon (or a finger goes down on
// it), wherever that icon is. By the time the click lands it is usually there, and nobody downloads an app they never
// look at.
const chunkOf = (id: AppId): Part | null => {
  if (projects[id]) return "projects";
  if (id === "projects" || id === "games") return "finder";
  if (id === "shots") return "photos";
  if (id === "kit") return "taste";
  if (id === "about" || id === "trash" || id === "terminal" || id === "game" || id === "settings") return "system";
  return id in loaders ? (id as Part) : null;
};
const asked = new Set<string>();
export function warmApp(id: AppId) {
  const k = chunkOf(id);
  if (!k || asked.has(k)) return;
  asked.add(k);
  fetchApp(k).catch(() => asked.delete(k));
}
/** Watch for the pointer coming to an app's icon, for as long as the desktop or the phone is up. */
export function warmOnApproach() {
  const on = (e: Event) => {
    const t = e.target as Element | null;
    const el = t?.closest?.("[data-app]") ?? t?.closest?.("button,a")?.querySelector("[data-app]");
    if (el) warmApp((el as HTMLElement).dataset.app as AppId);
  };
  const o = { passive: true, capture: true } as const;
  window.addEventListener("pointerover", on, o);
  window.addEventListener("pointerdown", on, o);
  window.addEventListener("focusin", on, o);
  return () => {
    window.removeEventListener("pointerover", on, o);
    window.removeEventListener("pointerdown", on, o);
    window.removeEventListener("focusin", on, o);
  };
}
// Not React.lazy (which next/dynamic is): it holds back what it loaded for 300 ms after an empty frame, so every app
// opened blank for a third of a second even with its code already here.
function lazy<K extends Part, P extends object>(k: K, pick: (m: Code<K>) => React.ComponentType<P>) {
  return function App(props: P) {
    const [code, setCode] = useState<Code<K> | undefined>(() => here[k] as Code<K> | undefined);
    useEffect(() => {
      if (code) return;
      let on = true;
      let again: number | undefined;
      const get = () =>
        fetchApp(k).then(
          (m) => on && setCode(() => m),
          // the connection dropped: ask again in a moment
          () => on && (again = window.setTimeout(get, 1500)),
        );
      void get();
      return () => {
        on = false;
        window.clearTimeout(again);
      };
    }, [code]);
    const C = code && pick(code);
    return C ? <C {...props} /> : null;
  };
}
const ProjectApp = lazy("projects", (x) => x.ProjectApp);
const Shots = lazy("photos", (x) => x.Shots);
const Gallery = lazy("gallery", (x) => x.Gallery);
const Taste = lazy("taste", (x) => x.Taste);
const Kit = lazy("taste", (x) => x.Kit);
const Doom = lazy("doom", (x) => x.Doom);
const PianoApp = lazy("piano", (x) => x.PianoApp);
const Records = lazy("records", (x) => x.Records);
const Novel = lazy("novel", (x) => x.Novel);
const Contact = lazy("contact", (x) => x.Contact);
const TrashApp = lazy("system", (x) => x.TrashApp);
const About = lazy("system", (x) => x.About);
const Terminal = lazy("system", (x) => x.Terminal);
const Game = lazy("system", (x) => x.Game);
const SettingsApp = lazy("system", (x) => x.SettingsApp);
const Finder = lazy("finder", (x) => x.Finder);
const Notes = lazy("notes", (x) => x.Notes);
const BrowserApp = lazy("browser", (x) => x.BrowserApp);

// The live shader, with a still photo under it: if WebGL is missing or its context is lost, the photo shows
// instead of a blank canvas.
export function LiveWallpaper({ fallback = "/wallpapers/art-bernd-dittrich.webp", intensity = 1 }: { fallback?: string; intensity?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ok, setOk] = useState(true);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const lost = () => setOk(false);
    let canvas: HTMLCanvasElement | null = null;
    const t = window.setTimeout(() => {
      canvas = root.querySelector("canvas");
      if (!canvas) return setOk(false);
      const gl = (canvas.getContext("webgl") ?? canvas.getContext("webgl2")) as WebGLRenderingContext | null;
      if (!gl || gl.isContextLost()) return setOk(false);
      canvas.addEventListener("webglcontextlost", lost);
    }, 400);
    return () => {
      window.clearTimeout(t);
      canvas?.removeEventListener("webglcontextlost", lost);
    };
  }, []);
  return (
    <div ref={ref} className="absolute inset-0 bg-[#070b16] bg-cover bg-center" style={{ backgroundImage: `url(${fallback})` }}>
      {ok && (
        <div className="absolute inset-0">
          <MusicShader intensity={intensity} palette="night" />
        </div>
      )}
    </div>
  );
}

const Blocks = dynamic(() => import("./games/Blocks"), { ssr: false, loading: () => <div className="flex h-full items-center justify-center bg-black text-[13px] text-white/50">Loading…</div> });

function BlocksApp() {
  const { compact } = useChrome();
  return (
    <div className={`bg-black ${compact ? "fixed inset-0" : "relative h-full"}`}>
      <Blocks compact={compact} />
    </div>
  );
}

export function AppView({ id }: { id: AppId }) {
  if (projects[id]) return <ProjectApp id={id} />;
  switch (id) {
    case "projects":
      return <Finder start="projects" />;
    case "games":
      return <Finder start="games" />;
    case "blocks":
      return <BlocksApp />;
    case "shots":
      return <Shots />;
    case "taste":
      return <Taste />;
    case "kit":
      return <Kit />;
    case "doom":
      return <Doom />;
    case "records":
      return <Records />;
    case "piano":
      return <PianoApp />;
    case "novel":
      return <Novel />;
    case "notes":
      return <Notes />;
    case "gallery":
      return <Gallery />;
    case "about":
      return <About />;
    case "contact":
      return <Contact />;
    case "trash":
      return <TrashApp />;
    case "terminal":
      return <Terminal />;
    case "browser":
      return <BrowserApp />;
    case "game":
      return <Game />;
    case "settings":
      return <SettingsApp />;
    default:
      return null;
  }
}

export { AppIcon };
export { player, usePlayer, useSong } from "./apps/player";
