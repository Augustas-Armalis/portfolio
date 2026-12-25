// The paintings behind the worlds, in one place: the caption in flight, the head of the worlds list and the page
// /ciurlionis all read from here. (Plain data: the page is plain HTML and must not pull the 3D scene in.)

export const painter = {
  name: "Mikalojus Konstantinas Čiurlionis",
  short: "M. K. Čiurlionis",
  years: "1875–1911",
  // the museum in Kaunas that keeps most of his work
  museum: { name: "M. K. Čiurlionis National Museum of Art", href: "https://ciurlionis.lt/en/" },
};

export type Story = {
  // the world's id in the scene (worlds/voyage.ts)
  world: "friendship" | "sun" | "rex" | "fairy" | "paradise" | "gate" | "seafinale" | "sea" | "funeral" | "kings";
  // its own page: /ciurlionis/<slug>/
  slug: string;
  title: string;
  year: string;
  file: string;
  w: number;
  h: number;
  // what is in the painting, and what it became
  painted: string;
  flown: string;
};

const img = (id: string) => `/assets/ciurlionis/${id}.jpg`;

// in the order they are flown
export const stories: Story[] = [
  { world: "friendship", slug: "friendship", title: "Friendship", year: "1906–1907", file: img("friendship"), w: 1280, h: 1481, painted: "A crowned figure holds a sphere of light out on her open hand.", flown: "She stands in a cavern as tall as a mountain. The light in her hand is the way out." },
  { world: "sun", slug: "sonata-of-the-sun", title: "Sonata of the Sun. Allegro", year: "1907", file: img("sun-allegro"), w: 1280, h: 1452, painted: "The first part of a sonata made of paint: blue towers under a sky full of small suns.", flown: "The towers became an aqueduct on a golden plain. You fly through its arches, into the sun." },
  { world: "rex", slug: "rex", title: "Rex", year: "1909", file: img("rex"), w: 1280, h: 1437, painted: "A king built like a tower, a globe at his feet, sky upon sky stacked behind him.", flown: "He stands three kilometres tall. You circle him twice on the way up to the crown." },
  { world: "fairy", slug: "castle-fairy-tale", title: "Castle Fairy Tale", year: "1909", file: img("fairy-tale"), w: 1280, h: 947, painted: "A castle at the top of a road that winds round and round its mountain.", flown: "You climb past its towers, then follow the pale road out behind it." },
  { world: "paradise", slug: "paradise", title: "Paradise", year: "1909", file: img("paradise"), w: 1280, h: 943, painted: "Angels on a slope of flowers above a still bay.", flown: "You cross the meadow low, pass them on the steps and leave through a ring of columns." },
  { world: "gate", slug: "the-offering", title: "The Offering", year: "1909", file: img("offering"), w: 1280, h: 1149, painted: "An angel on a high terrace, between white smoke and black.", flown: "The terraces became a mountain pass, with one lit arch at its end." },
  { world: "seafinale", slug: "sonata-of-the-sea", title: "Sonata of the Sea. Finale", year: "1908", file: img("sea-finale"), w: 584, h: 727, painted: "One wave, taller than the picture, over a few small boats.", flown: "You fly under its curl and out through the end of it." },
  { world: "sea", slug: "tranquility", title: "Tranquility", year: "1904", file: img("tranquility"), w: 960, h: 553, painted: "An island at dusk that looks back at you, two lights for eyes.", flown: "Night falls as you cross. Boats rise out of the water with their lanterns lit." },
  { world: "funeral", slug: "funeral-symphony", title: "Funeral Symphony VI", year: "1903", file: img("funeral-vi"), w: 1280, h: 1491, painted: "A long procession winds up a mountain road in the blue of evening.", flown: "You follow the walkers to the cave at the end of the road." },
  { world: "kings", slug: "fairy-tale-of-the-kings", title: "Fairy Tale of the Kings", year: "1909", file: img("kings"), w: 1280, h: 1201, painted: "Two kings in a dark wood bend over a small, glowing country they hold in their hands.", flown: "The country in the light is the field you left from. You fly into it, and you're home." },
];

export const storyOf = (world: string) => stories.find((s) => s.world === world);
