import { Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { UiModeProvider } from "@/components/ui-mode-context"
import { SocketStatusProvider } from "@/components/socket-status-context"
import { Chrome } from "@/components/layout/Chrome"
import { Toaster } from "@/components/ui/sonner"
import type { Metadata } from "next"

const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: "Uwu Games",
  description: "Song Guess và Liar Bar cùng bạn bè.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`dark ${fontSans.variable} ${fontMono.variable} font-sans antialiased`}
    >
      <body>
        <ThemeProvider>
          <UiModeProvider>
            <SocketStatusProvider>
              <Chrome>{children}</Chrome>
            </SocketStatusProvider>
            <Toaster richColors />
          </UiModeProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
