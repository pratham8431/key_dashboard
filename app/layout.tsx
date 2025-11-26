import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "API Dashboard",
  description: "Monitor Apify keys and usage",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">{children}</body>
    </html>
  )
}

