import { Bricolage_Grotesque, DM_Sans } from "next/font/google"

// The display and reading faces of the agent chat: a warm editorial pairing,
// loaded only with the chat surface and exposed as CSS variables.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
})
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" })

export const chatFonts = `${bricolage.variable} ${dmSans.variable}`
