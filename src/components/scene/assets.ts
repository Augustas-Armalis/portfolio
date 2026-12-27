import { DEFAULT } from "@/wallpapers";
import { clockHours, skyState } from "./sky";

// What the desk's scene downloads, and which copy of it. A phone gets the small ones (public/scene/s: half the width,
// about a tenth of the bytes): on a screen of its size nothing on the desk shows the difference, and on a phone's
// network they were most of the wait.
export const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-height: 500px)").matches;

const SMALL = new Set(["white_oak_veneer_diff", "white_oak_veneer_nor", "white_oak_veneer_rough", "sparse_grass_diff", "leather_white_diff_1k", "leather_white_nor_gl_1k", "leather_white_rough_1k", "braies-phone"]);
// These a computer takes small too: the ground under the grass and the grain of a cover, which no one sees up close.
const ALWAYS = new Set(["sparse_grass_diff", "leather_white_diff_1k", "leather_white_nor_gl_1k", "leather_white_rough_1k"]);
export function sized(url: string) {
  const name = url.split("/").pop()!.replace(".webp", "");
  return ALWAYS.has(name) || (isPhone() && SMALL.has(name)) ? `/scene/s/${name}.webp` : url;
}

// The sky the desk's metal and glass reflect. At night there is no file: it is our own (Room.tsx SkyEnvironment).
export type SkyFile = "day" | "sunset" | "night";
// (with a little hysteresis, so a sun sitting on a boundary does not flicker)
export const skyFileFor = (sunY: number, was: SkyFile): SkyFile => (sunY > (was === "day" ? 0.17 : 0.23) ? "day" : sunY > (was === "night" ? -0.02 : -0.08) ? "sunset" : "night");
export const skyFileNow = () => skyFileFor(skyState(clockHours()).sunDir.y, "day");
const HDR = { day: "kloofendal_48d_partly_cloudy_puresky", sunset: "belfast_sunset_puresky" };
// (a third of a megabyte, not one and a half: it is only ever seen as a soft shine on metal and glass)
export const skyUrl = (k: "day" | "sunset") => `/scene/s/${HDR[k]}.hdr`;

// The files are asked for as soon as the page knows its device, while the scene's own code is still on its way:
// they used to wait until that code had arrived, run and built the field.
const DESK_FILES = [
  "/scene/novel-cover.webp",
  "/scene/tex/white_oak_veneer_diff.webp",
  "/scene/tex/white_oak_veneer_nor.webp",
  "/scene/tex/white_oak_veneer_rough.webp",
  "/scene/tex/fabric_leather_02_diff.webp",
  "/scene/tex/fabric_leather_02_nor.webp",
  "/scene/tex/fabric_leather_02_rough.webp",
  "/scene/tex/knitted_fleece_nor.webp",
  "/scene/tex/sparse_grass_diff.webp",
  "/assets/polyhaven/leather_white_diff_1k.webp",
  "/assets/polyhaven/leather_white_nor_gl_1k.webp",
  "/assets/polyhaven/leather_white_rough_1k.webp",
];
let asked = false;
export function prefetchScene() {
  if (asked) return;
  asked = true;
  // (`crossorigin` as three asks for them, or the browser would fetch each a second time)
  const ask = (href: string, as: "image" | "fetch") => {
    const l = document.createElement("link");
    Object.assign(l, { rel: "preload", as, href, crossOrigin: "anonymous" });
    document.head.append(l);
  };
  const sky = skyFileNow();
  if (sky !== "night") ask(skyUrl(sky), "fetch");
  DESK_FILES.forEach((f) => ask(sized(f), "image"));
  // (the lock screen's picture, which a canvas draws: asked for the plain way)
  new Image().src = isPhone() ? sized(DEFAULT.phone) : DEFAULT.still;
}
