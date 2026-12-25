import type { Metadata } from "next";
import { painter, stories } from "@/ciurlionis";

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
          <li key={s.world} className="relative isolate flex min-h-[min(100svh,980px)] flex-col justify-end overflow-hidden border-t border-white/10 max-md:min-h-0">
            <img
              src={`/ciurlionis/${s.world}.webp`}
              srcSet={`/ciurlionis/${s.world}-960.webp 960w, /ciurlionis/${s.world}.webp 1920w`}
              sizes="(max-width: 767px) 160vw, 100vw"
              width={1920}
              height={1080}
              alt={`${s.title} as a world: ${s.flown}`}
              loading={i < 1 ? "eager" : "lazy"}
              decoding="async"
              className="inset-0 -z-10 h-full w-full object-cover max-md:aspect-[4/3] md:absolute"
            />
            <div aria-hidden className="absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgb(8_10_16/0.72)_0%,rgb(8_10_16/0.46)_32%,transparent_62%)] md:block" />
            <div className="mx-auto w-full max-w-[1360px] px-5 pb-12 max-md:-mt-16 sm:px-10 md:pb-[clamp(36px,7vh,80px)]">
              <img
                src={s.file}
                width={s.w}
                height={s.h}
                alt={`${s.title}, ${s.year}, by ${painter.short}. ${s.painted}`}
                loading={i < 1 ? "eager" : "lazy"}
                decoding="async"
                className="h-auto max-h-[46svh] w-auto max-w-[min(68vw,340px)] shadow-[0_2px_4px_rgb(0_0_0/0.35),0_24px_60px_-12px_rgb(0_0_0/0.65)]"
              />
              <h2 className="mt-6 text-[clamp(24px,2.4vw,36px)] font-medium leading-[1.08] tracking-[-0.035em]">{s.title}</h2>
              <p className="mt-1 text-[14px] text-[#f2f1ec]/70">{s.year}</p>
              <p className="mt-3 max-w-[44ch] text-[clamp(16px,1.15vw,18px)] leading-[1.5] text-[#f2f1ec]/90">
                {s.painted} {s.flown}
              </p>
              <a href={`/?fly=${s.world}`} className="mt-5 inline-flex h-11 items-center rounded-full bg-[#f2f1ec] px-5 text-[15px] font-medium text-[#0c0f17] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98]">
                Fly here
              </a>
            </div>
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
