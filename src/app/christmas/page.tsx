import type { Metadata } from "next";
import Experience from "@/components/Experience";

const TITLE = "Čiurlionio takais: happy holidays from Augustas Armalis";
const DESCRIPTION = "Sit back and enjoy the journey. A paper plane flies through the paintings of M. K. Čiurlionis, with music.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/christmas/" },
  openGraph: { type: "website", url: "/christmas/", title: TITLE, description: DESCRIPTION, images: [{ url: "/og-christmas.jpg", width: 1200, height: 630, alt: "A paper plane on a small wooden chair in a field, snow falling" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-christmas.jpg"] },
};

// The holiday card: the same field, a chair in place of the desk, and the paper plane on its seat.
export default function Page() {
  return <Experience christmas />;
}
