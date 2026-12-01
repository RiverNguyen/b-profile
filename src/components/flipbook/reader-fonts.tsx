import { Be_Vietnam_Pro, Geist_Mono } from 'next/font/google'

const sans = Be_Vietnam_Pro({
  variable: '--font-reader',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
})
const mono = Geist_Mono({
  variable: '--font-reader-mono',
  subsets: ['latin'],
  weight: ['500'],
})

/** Reader fonts on :root/body too: the TOC sheet, menus, tooltips and toasts portal outside the page. */
export function ReaderFonts({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${sans.variable} ${mono.variable}`}>
      <style>{`:root{--font-reader:${sans.style.fontFamily};--font-reader-mono:${mono.style.fontFamily}}body{font-family:var(--font-reader)}`}</style>
      {children}
    </div>
  )
}
