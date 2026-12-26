import { wallpapers as photos } from "@/content";

// Every picture the OS can wear, in the order the picker shows them. First the site's own: six views of the painted
// worlds the plane flies through (after M. K. Čiurlionis), taken from the running 3D scene, each also as a
// loop of eleven seconds. Then the photographs (content.ts) and the shader that follows the music.
//
// The files of one of ours, in /wallpapers/worlds: <id>.webp and <id>-phone.webp are the first frame of the loop, so
// a loop can start over its still without anything moving; <id>.mp4 and <id>-phone.mp4 are the loop, silent; every
// picture has a small one of each shape for the picker in /wallpapers/thumbs.
export type Picture = {
  id: string;
  name: string;
  by: string;
  // whether white type reads over it as it is
  dark: boolean;
  still: string;
  phone: string;
  loop?: string;
  phoneLoop?: string;
  // the audio-reactive shader instead of a picture
  live?: boolean;
};

const world = (id: string, name: string): Picture => ({
  id,
  name,
  by: "After M. K. Čiurlionis",
  dark: true,
  still: `/wallpapers/worlds/${id}.webp`,
  phone: `/wallpapers/worlds/${id}-phone.webp`,
  loop: `/wallpapers/worlds/${id}.mp4`,
  phoneLoop: `/wallpapers/worlds/${id}-phone.mp4`,
});

export const worldPictures: Picture[] = [
  world("tranquility", "Tranquility"),
  world("friendship", "Friendship"),
  world("funeral-symphony", "Funeral Symphony"),
  world("castle", "Castle Fairy Tale"),
  world("kings", "Fairy Tale of the Kings"),
  world("sun", "Sonata of the Sun"),
];
export const photoPictures: Picture[] = photos.map((w) => {
  const live = w.src.startsWith("live:");
  const still = live ? "/wallpapers/art-bernd-dittrich.webp" : w.src;
  return { id: live ? "live" : w.src.replace(/^.*\/|\.\w+$/g, ""), name: w.name ?? w.by, by: live ? "Follows the music" : w.by, dark: w.dark, still, phone: w.phone ?? still, live };
});
export const pictures: Picture[] = [...worldPictures, ...photoPictures];

export const thumbOf = (p: Picture, mobile: boolean) => `/wallpapers/thumbs/${p.id}${mobile ? "-phone" : ""}.webp`;

// What a new visitor gets, on both: the lake at Braies, a mountain picture dark enough for white labels.
export const DEFAULT = photoPictures.find((p) => p.id === "braies")!;
export const pictureOf = (id: string | null): Picture => pictures.find((p) => p.id === id) ?? DEFAULT;
