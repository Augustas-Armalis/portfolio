// Every app, project and song has an address of its own: augustasarmalis.com/contles/ opens the desktop on Contles.
// Each one is a real page (app/[...path]/page.tsx) with its own title, text and share image, so it can be sent to
// someone and found by a search engine; the address bar follows the app in front (components/useAddress.ts).

import { novel, projects, tracks, type AppId, type Track } from "@/content";

export type AppLink = {
  // the address, without its slashes
  path: string;
  app: AppId;
  song?: Track;
  title: string;
  // the line under the title, on the page and on its share image
  line: string;
  image?: string;
};

// the address differs from the app's id where the id is an old or internal name
const PATHS: Partial<Record<AppId, string>> = {
  projects: "projects",
  larpo: "webstern",
  contles: "contles",
  lunor: "lunor",
  filzy: "filzy",
  capto: "capto",
  filzymovie: "afilm",
  cortex: "cortex",
  rug: "rug",
  slidepad: "slidepad",
  openwhip: "open-whip",
  records: "music",
  piano: "piano",
  novel: "novel",
  gallery: "gallery",
  notes: "notes",
  taste: "taste",
  games: "games",
  doom: "doom",
  blocks: "minecruft",
  terminal: "terminal",
  about: "about",
  contact: "contact",
};

const WORDS: Partial<Record<AppId, { title: string; line: string; image?: string }>> = {
  projects: { title: "Projects", line: "Webstern, Lunor, Filzy, AFilm, Capto, Contles and the small tools I make for fun." },
  records: { title: "Music", line: "Songs and piano pieces I write, play and record." },
  piano: { title: "Piano", line: "A piano you can play with your keyboard." },
  novel: { title: novel.title, line: `${novel.english}, a novel I wrote while growing up. In Lithuanian, illustrated by ${novel.illustrator}.`, image: novel.coverFull },
  gallery: { title: "Gallery", line: "Photos and a film I shot on the road." },
  notes: { title: "Notes", line: "What I'm working on now, and what I think about design." },
  taste: { title: "Taste", line: "What I like in design." },
  games: { title: "Games", line: "Two games that run right on the desktop." },
  doom: { title: "DOOM", line: "The 1993 game, playable on my desktop." },
  blocks: { title: "Minecruft", line: "A small block-building game in the browser." },
  terminal: { title: "Terminal", line: "Type a command and find out about me." },
  about: { title: "About Augustas", line: "Design engineer, entrepreneur and founder of Webstern, from Kaunas, Lithuania." },
  contact: { title: "Get in touch", line: "Email, X, Instagram, or book a call." },
};

export const links: AppLink[] = [
  ...(Object.entries(PATHS) as [AppId, string][]).map(([app, path]): AppLink => {
    const p = projects[app];
    if (p) return { path, app, title: p.name, line: p.what ?? "", image: p.image };
    return { path, app, ...WORDS[app]! };
  }),
  ...tracks.map((song): AppLink => ({ path: `music/${song.id}`, app: "records", song, title: song.title, line: `${song.note}.`, image: song.cover })),
];

// addresses that were sent out once and now lead somewhere else: Shots was the design work, now on the Webstern page
export const MOVED: Record<string, string> = { shots: "webstern" };
export const linkOf = (path: string) => links.find((l) => l.path === (MOVED[path] ?? path)) ?? null;
export const linkFor = (app: AppId, song?: string | null) =>
  (song ? links.find((l) => l.app === app && l.song?.id === song) : null) ?? links.find((l) => l.app === app && !l.song) ?? null;
export const shareImage = (l: AppLink) => `/og/${l.path.replace("/", "-")}.jpg`;

// `song`: the one Records is on, for the address bar. `open`: one an address named, for Records to come up on, once.
export const asked: { song: string | null; open: string | null } = { song: null, open: null };

// the address in full, to send to someone: null for an app that has none (Settings, Trash)
export const urlFor = (app: AppId, song?: string | null) => {
  const l = linkFor(app, song);
  return l && `https://augustasarmalis.com/${l.path}/`;
};
