import type { Metadata } from 'next'
import { Be_Vietnam_Pro } from 'next/font/google'
import NextTopLoader from 'nextjs-toploader'

import { AdminTheme } from '@/components/admin/admin-theme'
import { TooltipProvider } from '@/components/ui/tooltip'

const font = Be_Vietnam_Pro({
  variable: '--font-admin',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
})

/** Bateco admin palette: navy text and sidebar, cyan actions (#0279c1 keeps white text at 4.6:1). */
const TOKENS = `
:root{--primary:#0279c1;--primary-foreground:#fff;--ring:#0279c1;--background:#f5f7fa;--foreground:#0f2a4a;--card-foreground:#0f2a4a;--popover-foreground:#0f2a4a;--muted-foreground:#5b6b82;--border:#e3e8ef;--input:#dfe5ee;
--sidebar:#002d55;--sidebar-foreground:#dbe6f2;--sidebar-accent:rgb(255 255 255/.08);--sidebar-accent-foreground:#fff;--sidebar-border:rgb(255 255 255/.1);--sidebar-primary:#c8efff;--sidebar-primary-foreground:#002d55;--sidebar-ring:#38bdf8}
html{font-size:16px}body{font-family:${font.style.fontFamily};background:var(--background)}
[data-charts]{--font-charts-rounded:${font.style.fontFamily}}
.dark [data-charts]{--surface-white:var(--card);--surface-base:var(--muted);--surface-soft:var(--muted);--surface-disable:var(--muted);--fg-loud:var(--foreground);--fg-normal:var(--muted-foreground);--fg-soft:var(--muted-foreground);--border-soft:var(--border);--border-sub:var(--border);--icon-normal:var(--muted-foreground)}
.dark{--primary:#38bdf8;--primary-foreground:#04263d;--ring:#38bdf8;--background:#0a1424;--foreground:#e6edf6;--card:#0f1d33;--card-foreground:#e6edf6;--popover:#0f1d33;--popover-foreground:#e6edf6;--muted:#16263f;--muted-foreground:#93a3b8;--border:rgb(255 255 255/.09);--input:rgb(255 255 255/.12);
--sidebar:#061a33;--sidebar-foreground:#c9d6e6;--sidebar-border:rgb(255 255 255/.07);--sidebar-primary:#38bdf8;--sidebar-primary-foreground:#04263d;--sidebar-ring:#38bdf8}`

// per-request: reads the session cookie (never prerender a signed-out snapshot)
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Quản trị hồ sơ',
  robots: { index: false, follow: false },
}

/** Admin is Vietnamese-only: shadcn tokens re-colored for Bateco (navy + cyan), Be Vietnam Pro. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={300}>
      {/* Figma 03b: same shadcn variables in dark mode, admin only.
          html{font-size:16px}: the site scales rem with the viewport (1vw) for the reader; the admin is
          a tool UI drawn at 16px (Figma), and this <style> leaves with the admin on navigation. */}
      <AdminTheme />
      <NextTopLoader
        color='#0279c1'
        height={2}
        showSpinner={false}
        crawl
        speed={200}
      />
      {/* on :root/body, not a wrapper: dialogs, menus and toasts portal to <body> */}
      <style>{TOKENS}</style>
      <div className={`${font.variable} min-h-dvh bg-background text-[0.875rem] text-foreground`}>
        {children}
      </div>
    </TooltipProvider>
  )
}
