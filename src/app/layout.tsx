import type { ReactNode } from 'react'
import '@fontsource-variable/sora'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './paper.css'

export const metadata = { title: 'Rakitin', description: 'Catatan statistik dan peta project GitHub' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body>{children}</body></html>
}
