// The keyboard belongs to the window in front. An app that listens for keys asks here first.

import { createContext, useCallback, useContext } from "react";
import type { AppId } from "@/content";
import { frontApp, isUp, useOS } from "@/store";

/** Which app's window this is drawn in; null outside a window (the phone, where the app on screen always has the keys). */
export const WindowApp = createContext<AppId | null>(null);

/** Whether this app has the keyboard: its window is in front and nothing is open over the desktop. */
export function useHasKeys() {
  const id = useContext(WindowApp);
  return useCallback(() => {
    const s = useOS.getState();
    if (!isUp(s) || s.palette || s.overlay || s.sleeping) return false;
    return id === null || frontApp(s) === id;
  }, [id]);
}
