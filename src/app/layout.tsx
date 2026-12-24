import type { Metadata } from "next"
import { Geist } from "next/font/google"
import Script from "next/script"
import { headers } from "next/headers"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
})

const title = "Kids Xtra: turn chores into Missions your kids actually do"
const description =
  "A parent-controlled chore and rewards app for kids 6-10. Kids earn Credits and XP, you approve everything. No real money. First month free, card required."

export const metadata: Metadata = {
  metadataBase: new URL("https://www.kidsxtra.cc"),
  title,
  description,
  openGraph: { title, description, siteName: "Kids Xtra", type: "website" },
  twitter: { card: "summary_large_image", title, description },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kids Xtra",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const headersList = await headers()
  const nonce = headersList.get("x-nonce") ?? undefined

  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <Toaster richColors position="top-right" />
        <Script src="/sw-register.js" strategy="afterInteractive" nonce={nonce} />
      </body>
    </html>
  )
}
