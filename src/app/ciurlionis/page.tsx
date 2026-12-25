import type { Metadata } from "next";
import { painter, stories } from "@/ciurlionis";
import World from "./World";

const SITE = "https://augustasarmalis.com";
const TITLE = "Čiurlionio takais · Augustas Armalis";
const DESCRIPTION = "Ten paintings by the Lithuanian painter and composer M. K. Čiurlionis, rebuilt as worlds you fly a paper plane through in the browser. By Augustas Armalis.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/ciurlionis/" },
  keywords: ["Čiurlionis", "M. K. Čiurlionis", "Ciurlionis", "Čiurlionis 3D", "Čiurlionio paveikslai", "Lithuanian art", "WebGL", "three.js", "Augustas Armalis"],
  openGraph: { type: "article", url: "/ciurlionis/", title: TITLE, description: DESCRIPTION, images: [{ url: "/og-ciurlionis.jpg", width: 1200, height: 630, alt: "Čiurlionio takais, by Augustas Armalis: the painting Friendship beside the world made from it" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-ciurlionis.jpg"] },
};

// what a search engine is told: the flight is a work of his, made after these ten paintings, each with its painter
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CreativeWork",
  "@id": `${SITE}/ciurlionis/#work`,
  name: "Čiurlionio takais",
  url: `${SITE}/ciurlionis/`,
  description: DESCRIPTION,
  inLanguage: "en",
  creator: { "@id": `${SITE}/#person` },
  isPartOf: { "@id": `${SITE}/#website` },
  about: { "@type": "Person", name: painter.name, birthDate: "1875", deathDate: "1911", jobTitle: "Painter and composer", sameAs: "https://en.wikipedia.org/wiki/Mikalojus_Konstantinas_%C4%8Ciurlionis" },
  hasPart: stories.map((s) => ({ "@type": "CreativeWork", name: `${s.title}, a world to fly through`, url: `${SITE}/ciurlionis/${s.slug}/` })),
  isBasedOn: stories.map((s) => ({ "@type": "VisualArtwork", name: s.title, dateCreated: s.year.replace("–", "/"), image: `${SITE}${s.file}`, creator: { "@type": "Person", name: painter.name } })),
};

// Each painting hangs in front of the world that was made from it.
export default function Ciurlionis() {
  return (
    <main className="min-h-[100svh] bg-[#0c0f17] text-[#f2f1ec] [text-wrap:pretty]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="mx-auto max-w-[1360px] px-5 pb-[clamp(48px,9vh,110px)] pt-6 sm:px-10">
        <nav className="flex items-center justify-between text-[14px]">
          <a href="/" className="-m-2 p-2 underline-offset-4 hover:underline">Augustas Armalis</a>
          <a href="/?fly" className="-m-2 p-2 underline-offset-4 hover:underline">Fly it</a>
        </nav>
        <h1 className="mt-[clamp(56px,14vh,150px)] max-w-[13ch] text-[clamp(42px,7.4vw,112px)] font-medium leading-[0.95] tracking-[-0.05em]"><span lang="lt">Čiurlionio takais</span></h1>
        <p className="mt-[clamp(18px,3vh,32px)] text-[clamp(19px,1.7vw,26px)] leading-[1.25] tracking-[-0.02em]">
          Augustas Armalis
          <br />
          <span className="text-[#f2f1ec]/70">Design engineer and founder</span>
        </p>
        <div className="mt-[clamp(28px,5vh,56px)] grid gap-x-16 gap-y-5 text-[clamp(17px,1.35vw,20px)] leading-[1.5] text-[#f2f1ec]/80 md:grid-cols-2 lg:max-w-[1080px]">
          <p>
            {painter.name} ({painter.years}) was a Lithuanian painter and composer. Music came first for him, and it shows: he named his paintings sonatas, preludes and fugues. He was thirty-five when he died, and left around three hundred of them.
          </p>
          <p>
            Most are kept in Kaunas, the city I&rsquo;m from. I wanted to know what it would be like to go inside them, so I rebuilt ten as places and folded a paper plane to carry you through. It all runs in the browser.
          </p>
        </div>
      </header>

      <ol>
        {stories.map((s, i) => (
          <li key={s.world} className="border-t border-white/10">
            <World s={s} eager={i < 1} />
          </li>
        ))}
      </ol>

      <footer className="border-t border-white/10">
        <div className="mx-auto grid max-w-[1360px] gap-8 px-5 py-16 text-[15px] leading-relaxed text-[#f2f1ec]/75 sm:px-10 md:grid-cols-2">
          <p className="max-w-[52ch]">
            The paintings are in the public domain; the pictures of them come from Wikimedia Commons. To see the real ones, go to the{" "}
            <a href={painter.museum.href} className="text-[#f2f1ec] underline underline-offset-4">{painter.museum.name}</a> in Kaunas.
          </p>
          <p className="max-w-[52ch] md:justify-self-end">
            Designed and built by <a href="/" className="text-[#f2f1ec] underline underline-offset-4">Augustas Armalis</a> with React, three.js and hand-written shaders.
          </p>
        </div>
      </footer>
    </main>
  );
}
