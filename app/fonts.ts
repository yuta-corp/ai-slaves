import { Bricolage_Grotesque, DM_Sans, Geist_Mono } from "next/font/google"

// The faces of the platform: Bricolage Grotesque for display, DM Sans for
// reading and Geist Mono for code and data. Loaded once, at the root, so the
// whole workspace shares one voice. The landing keeps its own faces.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
})
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" })
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export const fontClasses = `${bricolage.variable} ${dmSans.variable} ${mono.variable}`
