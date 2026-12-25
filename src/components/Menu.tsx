"use client";

// Menus, one implementation for the menu bar, the desktop, the Dock and right-clicks inside apps. They work the way
// the Mac's do: press a title, slide to an item and let go; or click it open and click an item; or walk it with the
// arrow keys. What was chosen blinks once and the menu goes.

import { Check, Link } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { AppId } from "@/content";
import { urlFor } from "@/links";
import { Sym, type SymIcon } from "./symbols";
import { M, glass, reducedMotion } from "./ui";

// `done`: what the row says for a moment once it has been chosen, for an action whose result is nowhere on screen
export type MenuAction = { label: string; run: () => void; done?: string; hint?: string; icon?: SymIcon; art?: ReactNode; checked?: boolean; disabled?: boolean } | "sep";

/** "Copy Link", for an app (or a song) that has an address of its own; nothing for one that has not. */
export function copyLink(app: AppId, song?: () => string | null): MenuAction[] {
  const run = () => void navigator.clipboard?.writeText(urlFor(app, song?.())!).catch(() => {});
  return urlFor(app) ? [{ label: "Copy Link", icon: Link, done: "Copied", run }] : [];
}

/** Close when something outside is pressed. It listens on the way down, so nothing underneath can keep it from hearing. */
export function useDismiss(open: boolean, close: () => void, inside: RefObject<HTMLElement | null>) {
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !inside.current?.contains(e.target as Node) && fn.current();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape closes the menu and nothing behind it
      e.stopPropagation();
      fn.current();
    };
    const blur = () => fn.current();
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", esc, true);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pointerdown", off, true);
      window.removeEventListener("keydown", esc, true);
      window.removeEventListener("blur", blur);
    };
  }, [open, inside]);
}

/** The rows. Letting go over a row chooses it, so a menu opened by a press can be used in one stroke. */
export function MenuList({ items, close, onSide }: { items: MenuAction[]; close: () => void; onSide?: (dir: 1 | -1) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(-1);
  const [blink, setBlink] = useState(false);
  const [said, setSaid] = useState(false);
  const cur = useRef(at);
  cur.current = at;
  const done = useRef(false);
  const choose = useCallback(
    (i: number) => {
      const it = items[i];
      if (done.current || !it || it === "sep" || it.disabled) return;
      done.current = true;
      if (it.done) {
        setAt(i);
        setSaid(true);
        it.run();
        window.setTimeout(close, 750);
        return;
      }
      // one blink, as short as it can be and still be seen
      setAt(i);
      setBlink(true);
      window.setTimeout(() => {
        close();
        it.run();
      }, reducedMotion() ? 0 : 70);
    },
    [items, close],
  );
  useEffect(() => {
    const walk = (d: 1 | -1) => {
      let i = cur.current;
      for (let n = 0; n < items.length; n++) {
        i = i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length;
        const it = items[i];
        if (it !== "sep" && !it.disabled) return setAt(i);
      }
    };
    const key = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === "ArrowDown") walk(1);
      else if (k === "ArrowUp") walk(-1);
      else if ((k === "ArrowLeft" || k === "ArrowRight") && onSide) onSide(k === "ArrowRight" ? 1 : -1);
      else if (k === "Enter" || k === " ") choose(cur.current);
      else if (k.length === 1 && !e.metaKey && !e.ctrlKey) {
        // a letter goes to the next row that starts with it
        const n = items.length;
        for (let s = 1; s <= n; s++) {
          const i = (Math.max(-1, cur.current) + s) % n;
          const it = items[i];
          if (it !== "sep" && !it.disabled && it.label.toLowerCase().startsWith(k.toLowerCase())) {
            setAt(i);
            break;
          }
        }
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [items, choose, onSide]);
  // the keyboard and a screen reader are on the marked row; when the menu goes they are back where they were
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const el = ref.current;
    return () => {
      if (!document.activeElement || document.activeElement === document.body || el?.contains(document.activeElement)) was?.focus?.({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    (ref.current?.children[at] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }, [at]);
  const anyIcon = items.some((x) => x !== "sep" && (x.icon || x.art || x.checked !== undefined));
  return (
    <div ref={ref} role="menu" tabIndex={-1} className="outline-none" onPointerLeave={() => !done.current && setAt(-1)}>
      {items.map((it, i) =>
        it === "sep" ? (
          <div key={i} role="separator" className="mx-[8px] my-[5px] h-px bg-black/[0.1] dark:bg-white/[0.12]" />
        ) : (
          <button
            type="button"
            key={i}
            role={it.checked === undefined ? "menuitem" : "menuitemradio"}
            aria-checked={it.checked}
            aria-disabled={it.disabled || undefined}
            tabIndex={-1}
            onPointerMove={() => !done.current && cur.current !== i && setAt(it.disabled ? -1 : i)}
            onPointerUp={(e) => e.button !== 2 && choose(i)}
            onClick={() => choose(i)}
            className={`flex h-[24px] w-full items-center gap-[7px] rounded-[7px] px-[8px] text-left text-[13px] leading-none tracking-[-0.003em] outline-none ${it.disabled ? "text-ink opacity-35" : at === i && !blink ? "bg-[#0A84FF] text-white" : "text-ink"}`}
          >
            {anyIcon && <span className="flex h-4 w-4 shrink-0 items-center justify-center">{it.checked !== undefined ? it.checked ? <Sym icon={Check} size={13} weight="bold" /> : null : (it.art ?? (it.icon && <Sym icon={said && at === i ? Check : it.icon} size={15} weight={said && at === i ? "bold" : undefined} />))}</span>}
            <span className="min-w-0 flex-1 truncate" aria-live={it.done ? "polite" : undefined}>
              {said && at === i ? it.done : it.label}
            </span>
            {it.hint && <span className="tracking-[0.04em] opacity-45">{it.hint}</span>}
          </button>
        ),
      )}
    </div>
  );
}

// ---------- right-click ----------
// Drawn on <body>, so nothing it is opened from can clip it or carry it along. It is measured before it is seen and
// opens back from whichever edge of the screen it would have crossed.
export function useContextMenu() {
  const [m, setM] = useState<{ x: number; y: number; items: MenuAction[]; anchor?: DOMRect; n: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setM(null), []);
  useDismiss(m !== null, close, ref);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!m || !el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = m.anchor ? m.anchor.left + m.anchor.width / 2 - w / 2 : m.x + w > window.innerWidth - 8 ? m.x - w : m.x;
    const top = m.anchor ? m.anchor.top - h - 10 : m.y + h > window.innerHeight - 8 ? m.y - h : m.y;
    el.style.left = `${Math.max(8, Math.min(left, window.innerWidth - w - 8))}px`;
    el.style.top = `${Math.max(28, top)}px`;
  }, [m]);
  // `anchor`: the box of the thing the menu belongs to (a Dock icon): the menu then stands centred above it
  const open = useCallback((e: { preventDefault: () => void; stopPropagation: () => void; clientX: number; clientY: number; timeStamp: number }, items: MenuAction[], anchor?: DOMRect) => {
    e.preventDefault();
    e.stopPropagation();
    setM({ x: e.clientX, y: e.clientY, items, anchor, n: e.timeStamp });
  }, []);
  const node =
    typeof document === "undefined"
      ? null
      : createPortal(
          <AnimatePresence>
            {m && (
              <motion.div
                key={m.n}
                ref={ref}
                initial={{ opacity: 1 }}
                exit={{ opacity: 0, transition: M.out }}
                onContextMenu={(e) => e.preventDefault()}
                data-glass=""
                className={`${glass("pop")} fixed z-[5000] min-w-[180px] max-w-[300px] rounded-[8px] p-[5px]`}
              >
                <MenuList items={m.items} close={close} />
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        );
  return { open, close, node, isOpen: m !== null };
}
