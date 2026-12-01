'use client'

import { ChartColumn, FileText, Folder, LayoutDashboard, Upload } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useUpload } from '@/components/admin/upload/upload-provider'

const TABS = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard, exact: true },
  { href: '/admin/profiles', label: 'Hồ sơ', icon: FileText },
  null, // upload button in the middle (Figma 10)
  { href: '/admin/files', label: 'Thư viện', icon: Folder },
  { href: '/admin/stats', label: 'Thống kê', icon: ChartColumn },
] as const

/** Phone-only bottom navigation; the sidebar stays reachable from the header menu. */
export function MobileTabBar() {
  const pathname = usePathname()
  const { open } = useUpload()
  return (
    <nav
      aria-label='Điều hướng chính'
      className='fixed inset-x-0 bottom-0 z-40 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden'
    >
      {TABS.map((tab) =>
        tab ? (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={
              ('exact' in tab ? /\/admin\/?$/.test(pathname) : pathname.includes(tab.href))
                ? 'page'
                : undefined
            }
            className='flex flex-col items-center justify-center gap-1 text-[0.6875rem] text-muted-foreground aria-[current=page]:text-primary'
          >
            <tab.icon className='size-5' />
            {tab.label}
          </Link>
        ) : (
          <span
            key='upload'
            className='flex items-center justify-center'
          >
            <button
              type='button'
              onClick={open}
              aria-label='Tải PDF lên'
              className='flex size-12 -translate-y-2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95'
            >
              <Upload className='size-5' />
            </button>
          </span>
        ),
      )}
    </nav>
  )
}
