"use client";

// The files on the desktop: a grid that fills from the right-hand edge, like a Mac's. Click, shift-click and
// rubber-band select; drag moves a see-through copy of the selection while the files stay put, and letting go sends
// them gliding to their new cells. Space is Quick Look, Return opens.

import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { AppWindow, Eye, LayoutGrid, Wallpaper as WallpaperSym } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { type DeskItem } from "@/content";
import { frontApp, isUp, useOS, usePicture } from "@/store";
import { copyLink, useContextMenu, type MenuAction } from "./Menu";
import { dockBox } from "./origin";
import { DeskArt, Resume, useDeskItems } from "./shell";
import { FILE_MIME, M, QuickLook, reducedMotion, type LookItem } from "./ui";
import { pointerGesture } from "./windowFrame";
import { DOCK_SPACE } from "./windowMotion";

const CELL_W = 108;
// tall enough for the artwork and a two-line name, with air before the next icon
const CELL_H = 116;
const EDGE = 10;
// c counts columns in from the right-hand edge, r rows down
type Cell = { c: number; r: number };
const keyOf = (p: Cell) => `${p.c}:${p.r}`;

// The nearest free cell going down, then on to the next column in.
function freeCell(want: Cell, taken: Set<string>, max: Cell): Cell {
  let cell = { c: Math.min(max.c, Math.max(0, want.c)), r: Math.min(max.r, Math.max(0, want.r)) };
  for (let i = 0; taken.has(keyOf(cell)) && i < 400; i++) cell = cell.r < max.r ? { c: cell.c, r: cell.r + 1 } : { c: cell.c < max.c ? cell.c + 1 : 0, r: 0 };
  taken.add(keyOf(cell));
  return cell;
}

export function DesktopIcons({ area }: { area: RefObject<HTMLDivElement | null> }) {
  const trash = useOS((s) => s.trash);
  const deleted = useOS((s) => s.deleted);
  const dark = usePicture().dark;
  const all = useDeskItems();
  const items = useMemo(() => all.filter((it) => !trash.includes(it.id) && !deleted.includes(it.id)), [all, trash, deleted]);
  const layer = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const width = () => layer.current?.clientWidth ?? window.innerWidth;
  // the last column and row that fit
  const grid = (): Cell => ({
    c: Math.max(0, Math.floor((width() - EDGE * 2) / CELL_W) - 1),
    r: Math.max(0, Math.floor(((area.current?.clientHeight ?? window.innerHeight - 24) - DOCK_SPACE - EDGE) / CELL_H) - 1),
  });
  // in order, down the right-hand column and then the next one in
  const tidy = () => {
    const taken = new Set<string>();
    const max = grid();
    return Object.fromEntries(items.map((it) => [it.id, freeCell({ c: 0, r: 0 }, taken, max)]));
  };
  const [pos, setPos] = useState<Record<string, Cell>>(tidy);
  const cellOf = (id: string) => pos[id] ?? { c: 0, r: 0 };
  // where the last drop left the icons, so each can glide on from there
  const drop = useRef<{ ids: string[]; x: number; y: number } | null>(null);
  const [drops, setDrops] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [look, setLook] = useState<LookItem | null>(null);
  const [ghost, setGhost] = useState<string[] | null>(null);
  const [binned, setBinned] = useState(false);
  const dx = useMotionValue(0);
  const dy = useMotionValue(0);
  const ctx = useContextMenu();

  // Keep every icon on the desktop: when it gets shorter or narrower, or a file comes back out of the Trash to a
  // cell that has been taken, the ones without a place of their own move to the nearest free cell.
  useLayoutEffect(() => {
    const fit = () =>
      setPos((p) => {
        const max = grid();
        const taken = new Set<string>();
        const next: Record<string, Cell> = {};
        const lost: string[] = [];
        for (const { id } of items) {
          const c = p[id];
          if (c && c.c <= max.c && c.r <= max.r && !taken.has(keyOf(c))) {
            taken.add(keyOf(c));
            next[id] = c;
          } else lost.push(id);
        }
        if (!lost.length) return p;
        for (const id of lost) next[id] = freeCell(p[id] ?? { c: 0, r: 0 }, taken, max);
        return { ...p, ...next };
      });
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const cleanUp = useRef(() => {});
  cleanUp.current = () => setPos(tidy());
  useEffect(() => {
    const f = () => cleanUp.current();
    window.addEventListener("os-cleanup", f);
    return () => window.removeEventListener("os-cleanup", f);
  }, []);

  const run = (it: DeskItem) => {
    const s = useOS.getState();
    if ("app" in it.open) s.open(it.open.app);
    else if ("url" in it.open) s.openUrl(it.open.url);
    else if (it.open.look === "resume") setLook({ title: it.name, node: <Resume /> });
    else setLook({ title: it.name, src: it.open.src });
  };

  // the keyboard is the desktop's only when no window has it
  const keys = useRef((_: KeyboardEvent) => {});
  keys.current = (e) => {
    const s = useOS.getState();
    const t = (e.target as HTMLElement)?.tagName;
    if (look || sel.length !== 1 || t === "INPUT" || t === "TEXTAREA" || !isUp(s) || s.palette || s.overlay || frontApp(s) || s.lookZ) return;
    const it = items.find((x) => x.id === sel[0]);
    if (!it || (e.key !== " " && e.key !== "Enter") || (e.key === " " && "app" in it.open)) return;
    e.preventDefault();
    run(it);
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  // a file dropped from an app lands in the cell under the pointer, or the nearest free one
  const onDrop = (e: React.DragEvent) => {
    const raw = e.dataTransfer.getData(FILE_MIME);
    if (!raw) return;
    e.preventDefault();
    let f: { name: string; src: string };
    try {
      f = JSON.parse(raw);
    } catch {
      return;
    }
    const box = layer.current!.getBoundingClientRect();
    const want = { c: Math.floor((box.width - EDGE - (e.clientX - box.left)) / CELL_W), r: Math.floor((e.clientY - box.top - EDGE) / CELL_H) };
    const id = useOS.getState().addFile(f);
    setPos((p) => ({ ...p, [id]: freeCell(want, new Set(items.map((x) => keyOf(p[x.id] ?? { c: 0, r: 0 }))), grid()) }));
    setSel([id]);
  };

  // rubber-band selection on the empty desktop
  const onLayerDown = (e: React.PointerEvent) => {
    if (e.target !== e.currentTarget) return;
    useOS.getState().setDesk();
    if (e.button !== 0) return;
    const keep = e.shiftKey || e.metaKey ? sel : [];
    setSel(keep);
    const box = layer.current!.getBoundingClientRect();
    const sx = e.clientX - box.left;
    const sy = e.clientY - box.top;
    const W = width();
    const rects = items.map((it) => ({ id: it.id, left: W - EDGE - (cellOf(it.id).c + 1) * CELL_W, top: EDGE + cellOf(it.id).r * CELL_H }));
    let was = keep.join();
    pointerGesture(
      e,
      "default",
      (mx, my) => {
        const b = band.current;
        if (!b) return;
        const l = Math.min(sx, sx + mx);
        const t = Math.min(sy, sy + my);
        const w = Math.abs(mx);
        const h = Math.abs(my);
        b.style.display = "block";
        b.style.transform = `translate(${l}px, ${t}px)`;
        b.style.width = `${w}px`;
        b.style.height = `${h}px`;
        // an icon is in when the band touches its artwork or its label
        const hit = rects.filter((r) => r.left + 14 < l + w && r.left + CELL_W - 14 > l && r.top < t + h && r.top + CELL_H - 8 > t).map((r) => r.id);
        const next = [...new Set([...keep, ...hit])];
        if (next.join() === was) return;
        was = next.join();
        setSel(next);
      },
      () => {
        if (band.current) band.current.style.display = "none";
      },
      2,
    );
  };

  // drag the selection as one group; it takes the cells nearest to where it lands
  const onIconDown = (it: DeskItem, e: React.PointerEvent) => {
    useOS.getState().setDesk();
    if (e.button !== 0) return;
    const on = sel.includes(it.id);
    if (e.shiftKey || e.metaKey) return setSel(on ? sel.filter((x) => x !== it.id) : [...sel, it.id]);
    const group = on ? sel : [it.id];
    if (!on) setSel(group);
    const trashEl = document.querySelector<HTMLElement>(".dock-btn[data-trash]");
    let over = false;
    let shown = false;
    const { clientX, clientY } = e;
    pointerGesture(
      e,
      "default",
      (mx, my) => {
        dx.set(mx);
        dy.set(my);
        if (!shown) {
          shown = true;
          setBinned(false);
          setGhost(group);
        }
        // over the Trash: it lifts to take the drop
        const r = dockBox("trash");
        const px = clientX + mx;
        const py = clientY + my;
        const hot = !!r && px > r.x - 6 && px < r.x + r.w + 6 && py > r.y - 10;
        if (hot !== over) trashEl?.toggleAttribute("data-hot", (over = hot));
      },
      (mx, my) => {
        if (over) {
          trashEl?.removeAttribute("data-hot");
          setBinned(true);
          setGhost(null);
          useOS.getState().trashed(group);
          return setSel([]);
        }
        drop.current = { ids: group, x: mx, y: my };
        setGhost(null);
        setDrops((n) => n + 1);
        setPos((p) => {
          const at = (id: string) => p[id] ?? { c: 0, r: 0 };
          const taken = new Set(items.filter((x) => !group.includes(x.id)).map((x) => keyOf(at(x.id))));
          const max = grid();
          const next = { ...p };
          for (const id of group) next[id] = freeCell({ c: Math.round(at(id).c - mx / CELL_W), r: Math.round(at(id).r + my / CELL_H) }, taken, max);
          return next;
        });
      },
      4,
    );
  };
  // a click on one of several selected files leaves only that one selected
  const onIconClick = (it: DeskItem, e: React.MouseEvent) => {
    if (!e.shiftKey && !e.metaKey && sel.length > 1 && !drop.current) setSel([it.id]);
  };

  const clean: MenuAction = { label: "Clean Up", icon: LayoutGrid, run: () => cleanUp.current() };
  const paper: MenuAction = {
    label: "Change Wallpaper…",
    icon: WallpaperSym,
    run: () => {
      useOS.getState().setSettingsPane("wallpaper");
      useOS.getState().open("settings");
    },
  };
  return (
    <div
      ref={layer}
      data-desk=""
      onPointerDown={onLayerDown}
      onContextMenu={(e) => e.target === e.currentTarget && ctx.open(e, [paper, clean])}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(FILE_MIME)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={onDrop}
      className="absolute inset-0"
    >
      {items.map((it) => (
        <DeskIcon
          key={it.id}
          it={it}
          cell={cellOf(it.id)}
          on={sel.includes(it.id)}
          dark={dark}
          lifted={!!ghost?.includes(it.id)}
          drop={drop}
          drops={drops}
          onDown={(e) => onIconDown(it, e)}
          onClick={(e) => onIconClick(it, e)}
          onOpen={() => run(it)}
          onReach={() => setSel([it.id])}
          onMenu={(e) => {
            useOS.getState().setDesk();
            if (!sel.includes(it.id)) setSel([it.id]);
            const first: MenuAction = "app" in it.open ? { label: "Open", icon: AppWindow, run: () => run(it) } : { label: "Quick Look", icon: Eye, hint: "Space", run: () => run(it) };
            ctx.open(e, [first, ...("app" in it.open ? copyLink(it.open.app) : []), "sep", clean]);
          }}
        />
      ))}
      <div ref={band} aria-hidden className="pointer-events-none absolute left-0 top-0 hidden rounded-[2px] border border-[#0A84FF]/80 bg-[#0A84FF]/[0.14]" />
      {ctx.node}
      {/* the copy in hand: over everything, the Dock too */}
      {createPortal(
        <AnimatePresence custom={binned}>
          {ghost && (
            <motion.div
              key="ghost"
              aria-hidden
              custom={binned}
              variants={{ gone: (inTrash: boolean) => ({ opacity: 0, transition: { duration: inTrash ? 0.16 : 0 } }) }}
              exit="gone"
              className="pointer-events-none fixed inset-x-0 bottom-0 top-[24px] z-[2600]"
              style={{ x: dx, y: dy }}
            >
              {items
                .filter((it) => ghost.includes(it.id))
                .map((it) => (
                  <div key={it.id} className="absolute opacity-80" style={{ right: EDGE + cellOf(it.id).c * CELL_W, top: EDGE + cellOf(it.id).r * CELL_H, width: CELL_W }}>
                    <Face it={it} on={false} dark={dark} />
                  </div>
                ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <QuickLook items={look ? [look] : []} index={look ? 0 : null} onClose={() => setLook(null)} />
    </div>
  );
}

function Face({ it, on, dark }: { it: DeskItem; on: boolean; dark: boolean }) {
  return (
    <span className="flex w-full flex-col items-center gap-[3px] pt-1">
      <span data-origin="" className={`flex h-[72px] w-[72px] items-center justify-center rounded-[8px] ${on ? "bg-black/[0.22] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]" : ""}`}>
        <DeskArt item={it} />
      </span>
      <span
        className={`line-clamp-2 max-w-[104px] rounded-[6px] px-[5px] py-px text-center text-[12px] font-medium leading-[15px] [text-wrap:balance] ${
          on ? "bg-[#0A84FF] text-white" : dark ? "text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.85),0_0_7px_rgb(0_0_0/0.5)]" : "text-[#1a1b1e] [text-shadow:0_0_3px_rgb(255_255_255/0.95)] dark:text-white dark:[text-shadow:0_1px_2px_rgb(0_0_0/0.85),0_0_7px_rgb(0_0_0/0.5)]"
        }`}
      >
        {it.name}
      </span>
    </span>
  );
}

type IconProps = {
  it: DeskItem;
  cell: Cell;
  on: boolean;
  dark: boolean;
  lifted: boolean;
  drop: RefObject<{ ids: string[]; x: number; y: number } | null>;
  drops: number;
  onDown: (e: React.PointerEvent) => void;
  onClick: (e: React.MouseEvent) => void;
  onOpen: () => void;
  onReach: () => void;
  onMenu: (e: React.MouseEvent) => void;
};
const DeskIcon = memo(function DeskIcon({ it, cell, on, dark, lifted, drop, drops, onDown, onClick, onOpen, onReach, onMenu }: IconProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const was = useRef(cell);
  // a new cell: glide there from wherever it is now (or from where the drag let go of it)
  useLayoutEffect(() => {
    const d = drop.current?.ids.includes(it.id) ? drop.current : null;
    const mx = (cell.c - was.current.c) * CELL_W + (d?.x ?? 0);
    const my = (was.current.r - cell.r) * CELL_H + (d?.y ?? 0);
    was.current = cell;
    if ((!mx && !my) || reducedMotion()) return;
    x.jump(x.get() + mx);
    y.jump(y.get() + my);
    animate(x, 0, M.ui);
    animate(y, 0, M.ui);
  }, [cell, drops, drop, it.id, x, y]);
  useEffect(() => {
    // every icon has read it by now
    drop.current = null;
  }, [drops, drop]);
  return (
    <motion.button
      type="button"
      onPointerDown={onDown}
      onClick={onClick}
      onDoubleClick={onOpen}
      onContextMenu={onMenu}
      // reached with Tab, it is selected: the selection is its focus mark
      onFocus={(e) => e.target.matches(":focus-visible") && !on && onReach()}
      style={{ right: EDGE + cell.c * CELL_W, top: EDGE + cell.r * CELL_H, x, y, opacity: lifted ? 0.4 : 1, outline: "none" }}
      className="absolute w-[108px] outline-none"
    >
      <Face it={it} on={on} dark={dark} />
    </motion.button>
  );
});
