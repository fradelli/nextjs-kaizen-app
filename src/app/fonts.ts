import { IBM_Plex_Sans, Figtree } from "next/font/google";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-ibm-plex-sans",
});

const figtree = Figtree({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-figtree",
});

/** Font variables shared by the root layout and the global error document. */
export const fontVariables = `${ibmPlexSans.variable} ${figtree.variable}`;
