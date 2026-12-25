"use client";

// The Mac's desktop: the picture, the menu bar, the icons and the windows on it, the Dock, and what opens over all
// of it (Launchpad, Spotlight). The parts with a life of their own are in MenuBar, Dock, Window, Overview and
// DesktopIcons; how a window knows where it came from is in origin.ts.

import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { allApps, apps, gallery, mainWork, owner, places, projects, type AppId, type UserId } from "@/content";
import { frontApp, isUp, useOS, useWallpaper } from "@/store";
import { AppIcon, LiveWallpaper, warmOnApproach } from "./Apps";
import { DesktopIcons } from "./DesktopIcons";
import { Dock } from "./Dock";
import { MenuBar } from "./MenuBar";
import { Overview, useSlots } from "./Overview";
import { NOTE_W, Window, forgetFrames } from "./Window";
import { TrashArt } from "./icons";
import { trackPresses } from "./origin";
import { Monogram } from "./shell";
import { Sym } from "./symbols";
import { Btn, M, glass, reducedMotion, useGlassScope, useLiveInterval } from "./ui";

// ---------- Apps (Launchpad) ----------

function AppsOverlay() {
  const overlay = useOS((s) => s.overlay);
  const setOverlay = useOS((s) => s.setOverlay);
  const open = useOS((s) => s.open);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (overlay !== "apps") setQ("");
  }, [overlay]);
  const all: AppId[] = [...allApps, "trash"];
  const list = all.filter((id) => apps[id].title.toLowerCase().includes(q.trim().toLowerCase()));
  // Return opens the marked app: the first match, or wherever the arrow keys have walked to
  const [at, setAt] = useState(-1);
  useEffect(() => setAt(-1), [overlay]);
  const grid = useRef<HTMLDivElement>(null);
  const launch = (id: AppId) => {
    setOverlay(null);
    open(id);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      const id = list[Math.max(0, at)];
      if (id && (q.trim() || at >= 0)) launch(id);
      return;
    }
    const cells = [...(grid.current?.children ?? [])] as HTMLElement[];
    const cols = Math.max(1, cells.filter((c) => c.offsetTop === cells[0].offsetTop).length);
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!d || !list.length) return;
    e.preventDefault();
    setAt((i) => (i < 0 ? 0 : Math.max(0, Math.min(list.length - 1, i + d))));
  };
  return (
    <AnimatePresence>
      {overlay === "apps" && (
        <motion.div
          key="apps"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: M.out }}
          transition={M.fade}
          onPointerDown={(e) => e.target === e.currentTarget && setOverlay(null)}
          className="absolute inset-0 z-[1800] flex flex-col items-center bg-black/25 pt-[11vh] [backdrop-filter:blur(36px)_saturate(1.6)]"
        >
          <motion.div initial={{ scale: reducedMotion() ? 1 : 1.08 }} animate={{ scale: 1 }} exit={{ scale: reducedMotion() ? 1 : 1.04 }} transition={M.ui} className="flex w-full flex-col items-center" onPointerDown={(e) => e.target === e.currentTarget && setOverlay(null)}>
            <label htmlFor="apps-search" className="flex h-9 w-[260px] items-center gap-2 rounded-full bg-white/15 px-3 text-white/70 shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.25)]">
              <Sym icon={Search} size={14} weight="medium" />
              <input id="apps-search" autoFocus value={q} onKeyDown={onKey} onChange={(e) => (setQ(e.target.value), setAt(e.target.value.trim() ? 0 : -1))} placeholder="Search" autoComplete="off" className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/55" />
            </label>
            <div ref={grid} className="mt-[7vh] flex w-[min(1000px,86vw)] flex-wrap justify-center gap-x-3 gap-y-5">
              {list.map((id, i) => (
                <motion.button
                  type="button"
                  key={id}
                  whileTap={{ scale: 0.96 }}
                  transition={M.pop}
                  onClick={() => launch(id)}
                  className={`flex w-[112px] flex-col items-center gap-2 rounded-[18px] py-2 outline-none focus-visible:bg-white/15 ${at === i ? "bg-white/15" : ""}`}
                >
                  {id === "trash" ? <TrashArt size={76} /> : <AppIcon id={id} size={76} />}
                  <span className="max-w-full truncate text-[13px] font-medium text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.4)]">{apps[id].title}</span>
                </motion.button>
              ))}
            </div>
            {!list.length && <div className="mt-16 text-[15px] text-white/70">{`No apps match “${q.trim()}”`}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- Spotlight (no open animation: it's keyboard driven) ----------

function Spotlight() {
  const palette = useOS((s) => s.palette);
  const { setPalette, open } = useOS.getState();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const items = useMemo(() => {
    // apps first, then everything in the folders (projects, games, documents), under the folder's name
    const seen = new Set<AppId>(allApps);
    const list: { label: string; hint: string; icon?: AppId; run: () => void }[] = [
      ...allApps.map((id) => ({ label: apps[id].title, hint: id === "projects" || id === "games" ? "Folder" : "Application", icon: id, run: () => open(id) })),
      ...places.flatMap((pl) =>
        pl.groups.flatMap((g) =>
          g.items
            .filter((it) => it.app && !seen.has(it.app))
            .map((it) => ({ label: it.name, hint: `${pl.title} · ${it.kind}`, icon: it.app, run: () => open(it.app!) })),
        ),
      ),
      { label: "View as List", hint: "Page", run: () => (window.location.href = "/work") },
    ];
    return list.filter((i) => i.label.toLowerCase().includes(q.toLowerCase().trim()));
  }, [q, open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isUp(useOS.getState())) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(!useOS.getState().palette);
      }
      if (e.key === "Escape" && useOS.getState().palette) setPalette(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPalette]);

  useEffect(() => {
    setQ("");
    setSel(0);
  }, [palette]);

  // the marked row is always in view, however far the arrow keys go
  const ul = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // (braces: scrollIntoView hands back a promise in newer browsers, which React would take for a clean-up)
    ul.current?.children[sel]?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  if (!palette) return null;
  return (
    <div className="absolute inset-0 z-[2500] flex justify-center pt-[22vh]" onPointerDown={() => setPalette(false)}>
      <div onPointerDown={(e) => e.stopPropagation()} data-glass="" className={`${glass("pop")} sq-panel h-fit w-[min(680px,92vw)] overflow-hidden rounded-[20px]`}>
        <div className="flex h-[54px] items-center gap-2.5 px-4">
          <Sym icon={Search} size={20} className="shrink-0 text-ink-2" weight="medium" />
          <input
            id="spotlight-input"
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            role="combobox"
            aria-expanded
            aria-controls="spotlight-list"
            aria-activedescendant={items[sel] ? `spotlight-${sel}` : undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") e.preventDefault();
              if (e.key === "ArrowDown") setSel((s) => Math.min(s + 1, items.length - 1));
              if (e.key === "ArrowUp") setSel((s) => Math.max(s - 1, 0));
              if (e.key === "Enter" && items[sel]) {
                items[sel].run();
                setPalette(false);
              }
            }}
            placeholder="Spotlight Search"
            className="min-w-0 flex-1 bg-transparent text-[22px] font-light tracking-[-0.02em] text-ink outline-none placeholder:text-ink-3"
          />
        </div>
        <ul id="spotlight-list" ref={ul} role="listbox" className="max-h-[340px] overflow-auto border-t border-black/[0.08] p-[5px]">
          {items.map((it, i) => (
            <li key={`${it.label}:${it.hint}`} id={`spotlight-${i}`} role="option" aria-selected={sel === i}>
              <button
                tabIndex={-1}
                type="button"
                onPointerMove={() => sel !== i && setSel(i)}
                onClick={() => {
                  it.run();
                  setPalette(false);
                }}
                className={`flex h-[34px] w-full items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] tracking-[-0.003em] ${sel === i ? "bg-[#0A84FF] text-white" : "text-ink"}`}
              >
                {it.icon ? <AppIcon id={it.icon} size={22} flat /> : <span className="h-[22px] w-[22px]" />}
                <span className="flex-1 truncate">{it.label}</span>
                <span className={`text-[12px] ${sel === i ? "text-white/75" : "text-ink-3"}`}>{it.hint}</span>
              </button>
            </li>
          ))}
          {!items.length && <li className="px-[9px] py-2.5 text-[13px] text-ink-3">No results for “{q.trim()}”</li>}
        </ul>
      </div>
    </div>
  );
}

// ---------- the note and the widgets ----------

// A note on the desktop, like a widget: who this is and where to start. It sits left of the Music window the
// desktop opens with, and can be closed for the visit.
function Welcome() {
  const open = useOS((s) => s.open);
  const dark = useWallpaper().dark;
  const [gone, setGone] = useState(false);
  return (
    // z-[1]: over the desktop icons' full-screen selection layer (which took its clicks), under every window
    <div className="pointer-events-none absolute left-6 top-6 z-[1] flex flex-col gap-2.5" style={{ width: NOTE_W }}>
    <AnimatePresence>
      {!gone && (
        <motion.aside
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, transition: M.out }}
          transition={{ ...M.arrive, delay: 0.35 }}
          aria-label="Welcome note"
          data-glass=""
          style={{ width: NOTE_W }}
          className={`${glass(dark ? "widget-dark" : "widget")} sq-panel group pointer-events-auto relative rounded-[26px] p-5 ${dark ? "text-white" : "text-ink"}`}
        >
          <button
            type="button"
            aria-label="Close note"
            onClick={() => setGone(true)}
            className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-black/10 opacity-0 transition-opacity duration-150 focus-visible:opacity-100 hov:group-hover:opacity-100"
          >
            <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden>
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <Monogram size={44} />
          <h2 className="t-title3 mt-3">Hi, I&apos;m {owner.name}.</h2>
          <p className={`t-sub mt-1 ${dark ? "text-white/75" : "text-ink-2"}`}>
            {owner.role} from {owner.city}.
          </p>
          <p className={`t-sub mt-3 [text-wrap:pretty] ${dark ? "text-white/75" : "text-ink-2"}`}>
            This is my portfolio, built as a small operating system. My work is in Projects, my music in Records.
          </p>
          <div className="mt-4 flex gap-2">
            <Btn variant="prominent" capsule onClick={() => open("projects")}>
              Open Projects
            </Btn>
            {/* no glass on glass: the second action is a plain tint */}
            <Btn variant="plain" capsule onClick={() => open("contact")} className={dark ? "!bg-white/15 !text-white" : "!bg-black/[0.06]"}>
              Get in Touch
            </Btn>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
    <DeskWidgets dark={dark} />
    </div>
  );
}

// Desktop widgets under the note, macOS style: what he is working on now, one featured project, and a few photos.
// They only show where the screen is tall enough to hold them under the note.
function DeskWidgets({ dark }: { dark: boolean }) {
  const open = useOS((s) => s.open);
  // his own photographs, one after another
  const best = useMemo(() => gallery.media.filter((m) => m.kind === "photo"), []);
  const [i, setI] = useState(0);
  useLiveInterval(() => setI((n) => (n + 1) % best.length), best.length < 2 || reducedMotion() ? null : 7000);
  const featured = projects.contles;
  const shell = `${glass(dark ? "widget-dark" : "widget")} sq-panel press pointer-events-auto relative overflow-hidden rounded-[22px] text-left`;
  const sub = dark ? "text-white/65" : "text-ink-2";
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...M.arrive, delay: 0.5 }} className="hidden flex-col gap-2.5 [@media(min-height:820px)]:flex">
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" data-glass="" onClick={() => open("larpo")} className={`${shell} flex aspect-square flex-col justify-between p-4 ${dark ? "text-white" : "text-ink"}`}>
          <AppIcon id="larpo" size={40} />
          <span>
            <span className={`block text-[11px] font-semibold uppercase tracking-[0.04em] ${dark ? "text-white/55" : "text-ink-3"}`}>Working on</span>
            <span className="t-headline block">{mainWork.name}</span>
            <span className={`block text-[12px] leading-4 ${sub}`}>A team of three</span>
          </span>
        </button>
        <button type="button" onClick={() => open("gallery")} aria-label="Open Gallery" className="sq-panel press pointer-events-auto relative aspect-square overflow-hidden rounded-[22px] bg-black shadow-[0_10px_30px_-12px_rgb(0_0_0/0.5)]">
          <AnimatePresence initial={false}>
            {best[i] && (
              <motion.img key={best[i].id} src={best[i].thumb} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }} className="absolute inset-0 h-full w-full object-cover" />
            )}
          </AnimatePresence>
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-3.5 pb-3 pt-8 text-left text-[13px] font-semibold text-white">Gallery</span>
        </button>
      </div>
      {featured && (
        <button type="button" onClick={() => open("contles")} className="sq-panel press pointer-events-auto relative h-[148px] overflow-hidden rounded-[22px] bg-black text-left shadow-[0_10px_30px_-12px_rgb(0_0_0/0.5)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={featured.image} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <span className="absolute inset-x-0 bottom-0 p-4 text-white">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-white/65">Featured</span>
            <span className="t-headline block">{featured.name}</span>
            <span className="block text-[12px] leading-4 text-white/75">From an idea to Lithuania&apos;s biggest stages</span>
          </span>
        </button>
      )}
    </motion.div>
  );
}

// `user` is still passed by the intro (Experience.tsx); there is one desktop, so it is not read.
export default function Desktop(_: { user?: UserId }) {
  useGlassScope();
  const windows = useOS((s) => s.windows);
  const front = useOS(frontApp);
  const area = useRef<HTMLDivElement>(null);
  const wp = useWallpaper();
  const slots = useSlots(area);

  useEffect(warmOnApproach, []);
  useEffect(() => {
    const stop = trackPresses();
    // the session is over when the desktop goes: the next one starts with a clean desk
    return () => {
      stop();
      forgetFrames();
    };
  }, []);
  // Closing and minimising from the keyboard, where the browser lets the page have the key.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useOS.getState();
      // the session is still here under the lock screen, but it does not hear the keyboard
      if (!isUp(st)) return;
      if (e.key === "F3" || (e.ctrlKey && e.key === "ArrowUp")) {
        e.preventDefault();
        return st.setOverlay(st.overlay === "mission" ? null : "mission");
      }
      if (e.key === "F4") {
        e.preventDefault();
        return st.setOverlay(st.overlay === "apps" ? null : "apps");
      }
      if (e.key === "Escape" && st.overlay) return st.setOverlay(null);
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (e.metaKey && e.ctrlKey && k === "q") {
        e.preventDefault();
        return st.lockScreen();
      }
      const f = frontApp(st);
      if (!f || (k !== "w" && k !== "m")) return;
      e.preventDefault();
      if (k === "w") st.close(f);
      else st.toggleMin(f);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="wp-photo absolute inset-0 select-none overflow-hidden" style={wp.src.startsWith("live:") ? undefined : { backgroundImage: `url(${wp.src})` }}>
      {wp.src.startsWith("live:") && <LiveWallpaper />}
      <MenuBar />
      {/* isolate: windows stack among themselves, always under the menu bar and the dock */}
      <div ref={area} id="os-window-layer" className="absolute inset-x-0 bottom-0 top-[24px] isolate">
        <Welcome />
        <DesktopIcons area={area} />
        <AnimatePresence>
          {windows.map((w) => (
            <Window key={w.id} win={w} area={area} focused={w.id === front} slot={slots?.get(w.id) ?? null} />
          ))}
        </AnimatePresence>
        <Overview slots={slots} />
      </div>
      <AppsOverlay />
      <Dock />
      <Spotlight />
    </div>
  );
}
