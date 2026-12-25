// Where a window comes from and goes back to.
//
// A window opens out of the thing that was pressed to open it (a desktop icon, a folder's row, a button, a Dock
// icon) and closes back into it while it is still on screen; failing that, its Dock icon; failing that, nowhere (it
// fades where it stands). Nothing that opens a window has to say where it is: the last press is remembered here.

import type { AppId } from "@/content";

export type Box = { x: number; y: number; w: number; h: number };

let last: { el: Element; t: number } | null = null;
// app windows, and the Quick Look window
type Opener = AppId | "look";
const homes = new Map<Opener, Element>();
const dock = new Map<AppId, () => Box | null>();

// the picture inside the pressed thing (an icon in a row), or the thing itself. A menu or a search result is gone
// by the time the window opens, so those have no place of their own.
function pressed(t: EventTarget | null): Element | null {
  const el = (t as Element | null)?.closest?.("button,a,[role=button],[data-origin]");
  if (!el || el.closest("[role=menu],[role=menubar],[role=listbox],[data-lights]")) return null;
  return el.querySelector("[data-origin],.icon-wrap,.icon-file,img") ?? el;
}

/** Listen for presses for as long as the desktop is up. */
export function trackPresses() {
  const on = (e: Event) => {
    const el = pressed(e.target);
    last = el ? { el, t: performance.now() } : null;
  };
  // the click too: a button pressed from the keyboard has no pointer
  window.addEventListener("pointerdown", on, true);
  window.addEventListener("click", on, true);
  return () => {
    window.removeEventListener("pointerdown", on, true);
    window.removeEventListener("click", on, true);
  };
}

const boxOf = (el: Element): Box | null => {
  if (!el.isConnected) return null;
  const r = el.getBoundingClientRect();
  const seen = r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight;
  return seen ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
};

/** Called by a window as it opens: remembers what opened it, and says where that is. */
export function openedFrom(id: Opener): Box | null {
  const el = last && performance.now() - last.t < 700 ? last.el : null;
  if (el) homes.set(id, el);
  else homes.delete(id);
  return (el && boxOf(el)) ?? (id === "look" ? null : dockBox(id));
}
/** Where a closing window goes: back to what opened it, else its Dock icon. */
export function homeOf(id: Opener): Box | null {
  const el = homes.get(id);
  return (el && boxOf(el)) ?? (id === "look" ? null : dockBox(id));
}

/** The Dock says where each of its icons rests (their places at rest, whatever the magnification is doing). */
export function registerDock(id: AppId, at: () => Box | null) {
  dock.set(id, at);
  return () => {
    if (dock.get(id) === at) dock.delete(id);
  };
}
export const dockBox = (id: AppId): Box | null => dock.get(id)?.() ?? null;
