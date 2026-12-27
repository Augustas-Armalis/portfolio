import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// (only what is named here is fetched ahead: the letters of latin-ext, the Č of Čiurlionis, come when they are first set)
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const SITE = "https://augustasarmalis.com";
const TITLE = "Augustas Armalis";
const DESCRIPTION =
  "Design engineer from Kaunas and founder of Webstern. Fly a paper plane through ten Čiurlionis paintings in 3D, or open the desktop for his work, music and novel.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: `${TITLE}: design engineer and founder`, template: `%s · ${TITLE}` },
  description: DESCRIPTION,
  applicationName: "Augustas OS",
  authors: [{ name: TITLE, url: SITE }],
  creator: TITLE,
  publisher: TITLE,
  category: "portfolio",
  keywords: [
    "Augustas Armalis",
    "Augustas Armalis portfolio",
    "Augustas Armalis design engineer",
    "design engineer",
    "design engineer Lithuania",
    "product designer",
    "UI designer",
    "creative developer",
    "WebGL portfolio",
    "three.js portfolio",
    "founder",
    "Čiurlionis",
    "Čiurlionis 3D",
    "Webstern",
    "webstern.co",
    "Webstern studio",
    "Contles",
    "Lunor",
    "Filzy",
    "Capto",
    "AFilm",
    "Kaunas",
    "Lithuania",
    "portfolio",
  ],
  other: { author: TITLE, owner: TITLE, copyright: `© ${new Date().getFullYear()} ${TITLE}` },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: TITLE,
    title: `${TITLE}: design engineer and founder`,
    description: DESCRIPTION,
    locale: "en_US",
    images: [{ url: "/og-castle.jpg", width: 1200, height: 630, alt: `${TITLE}, design engineer and founder: a paper plane flying at the castle from a Čiurlionis painting` }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@augustasdesign",
    creator: "@augustasdesign",
    title: `${TITLE}: design engineer and founder`,
    description: DESCRIPTION,
    images: ["/og-castle.jpg"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e4e6ea" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0c0e" },
  ],
};

const PERSON_ID = `${SITE}/#person`;
const SITE_ID = `${SITE}/#website`;
// who owns and wrote the site, in the forms search engines and assistants read: the person, the site he owns and
// publishes, and the page that is about him
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": PERSON_ID,
      name: TITLE,
      givenName: "Augustas",
      familyName: "Armalis",
      url: SITE,
      image: `${SITE}/img/augustas.jpg`,
      jobTitle: "Founder & lead design engineer",
      description: "Design engineer from Kaunas, Lithuania, and founder of Webstern, a web design agency for digital products and Shopify apps. Built Lunor, Filzy, AFilm, Capto and Contles; writes music and a novel.",
      nationality: { "@type": "Country", name: "Lithuania" },
      homeLocation: { "@type": "Place", name: "Kaunas, Lithuania" },
      knowsAbout: ["Web design", "Product design", "Design engineering", "Full-stack development", "Entrepreneurship", "Design systems", "Brand identity", "Front-end development", "WebGL and three.js", "Music production", "Writing"],
      knowsLanguage: ["lt", "en", "fr"],
      award: ["1st place, ISM Entrepreneurship Club, 2026"],
      sameAs: [
        "https://webstern.co",
        "https://x.com/augustasdesign",
        "https://www.instagram.com/augustas_armalis",
        "https://www.linkedin.com/in/armaugustas",
        "https://open.spotify.com/artist/1caZzY2xlQW23Xe1DWtw6H",
        "https://www.youtube.com/@hollowkidsongs",
      ],
      worksFor: { "@type": "Organization", name: "Webstern", url: "https://webstern.co", foundingDate: "2024-12", founder: { "@id": PERSON_ID } },
    },
    {
      "@type": "WebSite",
      "@id": SITE_ID,
      url: SITE,
      name: TITLE,
      alternateName: "Augustas OS",
      description: DESCRIPTION,
      inLanguage: "en",
      author: { "@id": PERSON_ID },
      creator: { "@id": PERSON_ID },
      publisher: { "@id": PERSON_ID },
      copyrightHolder: { "@id": PERSON_ID },
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE}/#profile`,
      url: SITE,
      name: `${TITLE}: design engineer and founder`,
      isPartOf: { "@id": SITE_ID },
      mainEntity: { "@id": PERSON_ID },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {children}
        {/* what a crawler, a reader without WebGL or an assistant sees: the plain facts about the owner */}
        <noscript>
          <main style={{ maxWidth: 640, margin: "0 auto", padding: "48px 24px", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }}>
            <h1>{TITLE}</h1>
            <p>{DESCRIPTION}</p>
            <p>
              <a href="/ciurlionis/">Ten Čiurlionis paintings you can fly through</a> · <a href="/work/">All work</a>
            </p>
            <p>
              This site is a small operating system inside a 3D field: a desk with a display, a piano, headphones, a camera, a novel and a sketchbook.
              It needs JavaScript and WebGL to run. Contact and links: <a href="https://x.com/augustasdesign">X</a>, <a href="https://www.linkedin.com/in/armaugustas">LinkedIn</a>,{" "}
              <a href="https://webstern.co">Webstern</a>, <a href="https://www.instagram.com/augustas_armalis">Instagram</a>.
            </p>
          </main>
        </noscript>
      </body>
    </html>
  );
}
