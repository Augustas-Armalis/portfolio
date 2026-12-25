"use client";

// The menu bar, with Control Center and Notification Center under its right-hand end.

import { AnimatePresence, motion } from "motion/react";
import { AppWindow, Info, LayoutGrid, List, Maximize2, Minus, Moon, Pause, Play, Power, RotateCcw, Search, Settings, Settings2, Trash2, Wallpaper as WallpaperSym, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apps, deskSharedApps, dockApps, mainWork, timeline, tracks, type AppId } from "@/content";
import { asked, urlFor } from "@/links";
import { frontApp, useOS } from "@/store";
import { AppIcon, player, usePlayer } from "./Apps";
import { SystemMenuMark } from "./Mark";
import { copyLink, MenuList, useDismiss, type MenuAction } from "./Menu";
import { Bars } from "./shell";
import { Sym } from "./symbols";
import { M, Segmented, glass, reducedMotion, sfx, useMorph } from "./ui";
import { useClock } from "./useClock";

// A menu is simply there when its title is pressed, as on the Mac, and fades when it goes. A panel is a drop of
// glass let out of its icon: it grows from it and goes back. (The refraction is off while it moves: useMorph.)
function Pop({ open, align = "left", width, panel = false, children }: { open: boolean; align?: "left" | "right"; width?: number; panel?: boolean; children: ReactNode }) {
  const morph = useMorph<HTMLDivElement>();
  const grows = panel && !reducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          {...morph}
          initial={{ opacity: panel ? 0 : 1, scale: grows ? 0.5 : 1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: grows ? 0.8 : 1, transition: M.out }}
          transition={panel ? M.glass : M.pop}
          data-glass=""
          style={{ width, transformOrigin: align === "left" ? "18px -11px" : "calc(100% - 18px) -11px" }}
          className={`${glass("pop")} absolute top-[23px] z-[3000] ${panel ? "sq-panel rounded-[20px] p-2.5" : "min-w-[200px] rounded-[8px] p-[5px]"} ${align === "left" ? "left-0" : "right-0"}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- Control Center ----------

const TILE = "rounded-[16px] bg-white/60 shadow-[0_0_0_0.5px_rgb(0_0_0/0.06)] dark:bg-white/10";

function ControlCenter({ close }: { close: () => void }) {
  const sound = useOS((s) => s.sound);
  const appearance = useOS((s) => s.appearance);
  const { setSound, lockScreen, setAppearance } = useOS.getState();
  const p = usePlayer();
  const track = tracks.find((t) => t.id === p.id);
  return (
    <div className="space-y-2">
      <div className={`flex items-center justify-between px-3 py-2.5 ${TILE}`}>
        <span className="text-[12px] font-semibold text-ink">Appearance</span>
        <Segmented
          id="cc-appearance"
          value={appearance}
          onChange={setAppearance}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "auto", label: "Auto" },
          ]}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={sound} onClick={() => setSound(!sound)} className={`press flex h-[64px] flex-col justify-between p-2.5 text-left ${TILE}`}>
          <span className={`flex h-[26px] w-[26px] items-center justify-center rounded-full transition-colors duration-150 ${sound ? "bg-[#0A84FF] text-white" : "bg-black/[0.08] text-ink dark:bg-white/15"}`}>
            <Sym icon={sound ? "speaker2" : "speakerOff"} size={15} weight="medium" />
          </span>
          <span className="text-[12px] font-semibold leading-none text-ink">Sound</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            lockScreen();
          }}
          className={`press flex h-[64px] flex-col justify-between p-2.5 text-left ${TILE}`}
        >
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-black/[0.08] text-ink dark:bg-white/15">
            <Sym icon="lock" size={14} weight="medium" />
          </span>
          <span className="text-[12px] font-semibold leading-none text-ink">Lock Screen</span>
        </button>
      </div>
      {track && (
        <div className={`flex items-center gap-2.5 p-2 pr-3 ${TILE}`}>
          <button
            type="button"
            aria-label={`Open ${apps.records.title}`}
            onClick={() => {
              close();
              useOS.getState().open("records");
            }}
            className="press flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={track.cover} alt="" className="h-9 w-9 shrink-0 rounded-[9px] object-cover" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold leading-[16px] text-ink">{track.title}</span>
              <span className="block truncate text-[11px] leading-[14px] text-ink-3">{track.artist}</span>
            </span>
          </button>
          <button type="button" aria-label={p.playing ? "Pause" : "Play"} onClick={() => player.toggle()} className="press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.08] text-ink dark:bg-white/15">
            <Sym icon={p.playing ? Pause : Play} size={15} fill />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- Notification Center: a few widgets under the clock ----------

// a button only if it goes somewhere: the clock and the date are just there to be read
function Widget({ children, className = "", onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const cls = `block w-full rounded-[22px] bg-white/60 p-3.5 text-left shadow-[0_0_0_0.5px_rgb(0_0_0/0.06)] dark:bg-white/10 ${className}`;
  if (!onClick) return <div className={cls}>{children}</div>;
  return (
    <button type="button" onClick={onClick} className={`press ${cls}`}>
      {children}
    </button>
  );
}

function Clock({ now }: { now: Date }) {
  const m = now.getMinutes();
  const hand = (deg: number, len: number, w: number, c: string) => (
    <line x1="50" y1="50" x2={50 + Math.sin((deg * Math.PI) / 180) * len} y2={50 - Math.cos((deg * Math.PI) / 180) * len} stroke={c} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label="Clock">
      <circle cx="50" cy="50" r="47" fill="var(--bg-elevated)" stroke="var(--separator-opaque)" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1="50" y1="8" x2="50" y2={i % 3 ? 11 : 14} stroke="var(--label-3s)" strokeWidth={i % 3 ? 1 : 2} strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />
      ))}
      {hand((now.getHours() % 12) * 30 + m / 2, 24, 3.4, "var(--label)")}
      {hand(m * 6, 34, 2.4, "var(--label)")}
      {hand(now.getSeconds() * 6, 37, 1, "#FF9500")}
      <circle cx="50" cy="50" r="2.4" fill="#FF9500" />
    </svg>
  );
}

// the ones that matter most, newest last
const milestones = timeline.filter((m) => m.key);

function NotificationCenter({ close }: { close: () => void }) {
  const playing = useOS((s) => s.playing);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const iv = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(iv);
  }, []);
  const go = (id: AppId) => () => {
    close();
    useOS.getState().open(id);
  };
  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <Widget className="aspect-square">
          <Clock now={now} />
        </Widget>
        <Widget className="!flex aspect-square flex-col justify-between">
          <div className="eyebrow !text-[11px] text-[#FF3B30]">{now.toLocaleDateString("en-GB", { weekday: "long" })}</div>
          <div>
            <div className="text-[44px] font-light leading-none tracking-[-0.03em] text-ink">{now.getDate()}</div>
            <div className="m-body mt-1 text-ink-2">{now.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</div>
          </div>
        </Widget>
      </div>
      <Widget onClick={go("larpo")}>
        <div className="eyebrow !text-[11px] text-ink-3">Currently working on</div>
        <div className="mt-2 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mainWork.image} alt="" className="h-12 w-[76px] rounded-[10px] object-cover object-top shadow-[0_0_0_0.5px_rgb(0_0_0/0.12)]" />
          <div className="min-w-0">
            <div className="t-headline truncate text-ink">{mainWork.name}</div>
            <div className="m-body truncate text-ink-2">{mainWork.role}</div>
          </div>
        </div>
      </Widget>
      <Widget
        onClick={() => {
          useOS.getState().setSettingsPane("about");
          go("settings")();
        }}
      >
        <div className="eyebrow !text-[11px] text-ink-3">Milestones</div>
        <ol className="mt-2.5">
          {milestones.map((m, i) => (
            <li key={m.title} className="relative flex gap-3 pb-2.5 last:pb-0">
              {/* the rail: a dot per milestone, joined by a hairline */}
              <span className="relative flex w-[7px] shrink-0 justify-center">
                {i < milestones.length - 1 && <span className="absolute bottom-[-10px] top-[9px] w-px bg-[var(--separator-opaque)]" />}
                <span className={`relative mt-[5px] h-[7px] w-[7px] rounded-full ${i === milestones.length - 1 ? "bg-[var(--accent)]" : "bg-[var(--label-3s)]"}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="m-headline block truncate text-ink">{m.title}</span>
                <span className="m-sub block text-ink-2">{m.when}</span>
              </span>
            </li>
          ))}
        </ol>
      </Widget>
      {playing && (
        <Widget onClick={go(playing === apps.piano.title ? "piano" : "records")} className="!flex items-center gap-3">
          <Bars />
          <div className="min-w-0">
            <div className="eyebrow !text-[11px] text-ink-3">Now Playing</div>
            <div className="t-headline truncate text-ink">{playing}</div>
          </div>
        </Widget>
      )}
    </div>
  );
}

// ---------- the bar ----------

const TITLES = ["a", "app", "go", "window"] as const;
type MenuTitle = (typeof TITLES)[number];
type Title = MenuTitle | "cc" | "nc";
const PRESSED = "active:bg-black/[0.1] dark:active:bg-white/[0.16]";

export function MenuBar() {
  const front = useOS(frontApp);
  const playing = useOS((s) => s.playing);
  const windows = useOS((s) => s.windows);
  const trashFull = useOS((s) => s.trash.length > 0);
  const [menu, setMenu] = useState<Title | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, close, root);
  const time = useClock();
  const item = (m: Title) => ({
    "aria-expanded": menu === m,
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const el = e.currentTarget as HTMLElement;
      // (a touch keeps the pointer on the title; let it slide)
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      if (menu === m) return setMenu(null);
      setMenu(m);
      // press, slide, let go: over a row chooses it (the row hears it), anywhere else puts the menu away; let go
      // where it was pressed and the menu stays open for a click
      window.addEventListener("pointerup", (u) => !root.current?.contains(u.target as Node) && setMenu(null), { once: true });
    },
    onPointerEnter: () => menu && menu !== m && setMenu(m),
    // the same from the keyboard: the titles open on press for a pointer, so they need their own key handling
    onKeyDown: (e: React.KeyboardEvent) => {
      if (menu || (e.key !== "Enter" && e.key !== " " && e.key !== "ArrowDown")) return;
      e.preventDefault();
      setMenu(m);
    },
  });
  const side = useCallback((d: 1 | -1) => setMenu((m) => TITLES[(TITLES.indexOf(m as MenuTitle) + d + TITLES.length) % TITLES.length]), []);
  const btn = (m: Title) => `flex h-[22px] items-center rounded-[7px] px-[9px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${menu === m ? "bg-black/[0.1] dark:bg-white/[0.16]" : ""}`;

  const menus = useMemo<Record<MenuTitle, MenuAction[]>>(() => {
    const s = useOS.getState();
    const live = windows.find((w) => w.id === front);
    const goTo = (id: AppId): MenuAction => ({ label: apps[id].title, art: <AppIcon id={id} size={16} flat />, run: () => s.open(id) });
    return {
      a: [
        { label: "About Augustas", icon: Info, run: () => s.open("about") },
        "sep",
        { label: "System Settings…", icon: Settings, run: () => s.open("settings") },
        "sep",
        { label: "Sleep", icon: Moon, run: () => s.sleep(true) },
        { label: "Restart", icon: RotateCcw, run: s.restart },
        {
          label: "Shut Down",
          icon: Power,
          run: () => {
            sfx("shutdown");
            s.shutdown();
          },
        },
        "sep",
        { label: "Lock Screen", icon: "lock", run: s.lockScreen },
      ],
      app: front
        ? [
            ...copyLink(front, front === "records" ? () => asked.song : undefined),
            ...(urlFor(front) ? (["sep"] as MenuAction[]) : []),
            { label: `Hide ${apps[front].title}`, icon: Minus, run: () => s.toggleMin(front) },
            "sep",
            { label: `Quit ${apps[front].title}`, icon: X, run: () => s.close(front) },
          ]
        : [
            {
              label: "Change Wallpaper…",
              icon: WallpaperSym,
              run: () => {
                s.setSettingsPane("wallpaper");
                s.open("settings");
              },
            },
            { label: "Clean Up Desktop", icon: LayoutGrid, run: () => window.dispatchEvent(new Event("os-cleanup")) },
            "sep",
            { label: "Empty Trash", icon: Trash2, disabled: !trashFull, run: s.emptyTrash },
          ],
      go: [
        ...dockApps.map(goTo),
        "sep",
        ...deskSharedApps.map(goTo),
        "sep",
        {
          label: "View as List",
          icon: List,
          run: () => {
            window.location.href = "/work";
          },
        },
      ],
      window: [
        { label: "Minimise", icon: Minus, disabled: !live, run: () => front && s.toggleMin(front) },
        { label: live?.max ? "Zoom Back" : "Zoom", icon: Maximize2, disabled: !live, run: () => window.dispatchEvent(new CustomEvent("os-zoom", { detail: front })) },
        "sep",
        { label: "Show All Windows", icon: AppWindow, disabled: !windows.some((w) => !w.min), run: () => s.setOverlay("mission") },
        ...(windows.length ? (["sep"] as MenuAction[]) : []),
        ...windows.map((w): MenuAction => ({ label: apps[w.id].title, checked: w.id === front, run: () => s.open(w.id) })),
      ],
    };
  }, [front, windows, trashFull]);
  const title = (m: MenuTitle, face: ReactNode, label?: string) => (
    <div className="relative">
      <button type="button" aria-label={label} aria-haspopup="menu" className={btn(m)} {...item(m)}>
        {face}
      </button>
      <Pop open={menu === m}>
        <MenuList items={menus[m]} close={close} onSide={side} />
      </Pop>
    </div>
  );

  return (
    <motion.div ref={root} initial={{ y: -30 }} animate={{ y: 0 }} transition={{ ...M.arrive, delay: 0.1 }} className="relative z-[2000] flex h-[24px] items-center justify-between px-2.5 text-[13px] tracking-[-0.003em] text-ink">
      {/* the material is its own layer: a glass parent would cut the menus' blur off from the desktop */}
      <div aria-hidden data-glass="" className={`${glass("bar")} pointer-events-none absolute inset-0 rounded-none`} />
      <div className="relative flex items-center gap-px" role="menubar" aria-label="Menu bar">
        {title("a", <SystemMenuMark className="text-ink" />, "Augustas OS menu")}
        {title("app", <span className="font-bold">{front ? apps[front].title : "Finder"}</span>)}
        {title("go", "Go")}
        {title("window", "Window")}
      </div>
      <div className="relative flex items-center gap-px">
        <AnimatePresence>
          {playing && (
            <motion.button
              type="button"
              aria-label={`Playing: ${playing}`}
              onClick={() => useOS.getState().open(playing === apps.piano.title ? "piano" : "records")}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: M.out }}
              transition={M.fade}
              className={`mr-1 flex h-[22px] items-center gap-1.5 rounded-[7px] px-2 text-[13px] ${PRESSED}`}
            >
              <Bars /> {playing}
            </motion.button>
          )}
        </AnimatePresence>
        <button
          type="button"
          aria-label="Search"
          onClick={() => {
            close();
            useOS.getState().setPalette(true);
          }}
          className={`flex h-[22px] items-center rounded-[7px] px-[9px] ${PRESSED}`}
        >
          <Sym icon={Search} size={15} weight="medium" />
        </button>
        <div className="relative">
          <button type="button" aria-label="Control Center" aria-haspopup="dialog" className={btn("cc")} {...item("cc")}>
            <Sym icon={Settings2} size={16} weight="medium" />
          </button>
          <Pop open={menu === "cc"} align="right" width={300} panel>
            <ControlCenter close={close} />
          </Pop>
        </div>
        <div className="relative">
          <button type="button" aria-label={`${time}, Notification Center`} aria-haspopup="dialog" className={`${btn("nc")} tabular-nums`} {...item("nc")}>
            {time}
          </button>
          <Pop open={menu === "nc"} align="right" width={340} panel>
            <NotificationCenter close={close} />
          </Pop>
        </div>
      </div>
    </motion.div>
  );
}
