'use client'

import {
  ChartColumn,
  EllipsisVertical,
  FileText,
  Folder,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { setTheme, type Theme, useTheme } from '@/components/admin/admin-theme'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { signOutAction } from '@/lib/admin/auth-actions'
import { formatBytes, STORAGE_QUOTA_BYTES } from '@/lib/admin/profile'
import { type AppRole, canManageMembers, ROLE_LABEL } from '@/lib/admin/roles'

type Props = {
  user: { name: string; email: string; role: AppRole }
  profileCount: number
  storageBytes: number
}

const NAV = [
  { label: 'Tổng quan', href: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Hồ sơ', href: '/admin/profiles', icon: FileText, count: true },
  { label: 'Thư viện file', href: '/admin/files', icon: Folder },
  { label: 'Thống kê', href: '/admin/stats', icon: ChartColumn },
] as const

const groupLabel = 'text-[0.6875rem] font-semibold tracking-[0.12em] text-white/45 uppercase'
// active item: light cyan pill with navy text (hover keeps the subtle white tint)
const navButton =
  'h-9 rounded-lg text-white/85 data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground'

export function AppSidebar({ user, profileCount, storageBytes }: Props) {
  const pathname = usePathname()
  const theme = useTheme()
  const showUsers = canManageMembers(user.role)
  const initials =
    (user.name || user.email)
      .split(/\s+/)
      .slice(-2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'A'

  return (
    <Sidebar collapsible='icon'>
      <SidebarHeader className='border-b border-sidebar-border px-3 py-4'>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size='lg'
              asChild
              className='h-auto py-1 hover:bg-transparent active:bg-transparent'
            >
              <Link
                href='/admin'
                aria-label='Bateco — Quản trị hồ sơ'
              >
                {/* collapsed (icon) sidebar: the full wordmark does not fit in 32px */}
                <span className='hidden size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[1rem] font-bold text-white group-data-[collapsible=icon]:flex'>
                  B
                </span>
                {/* the sidebar is navy in both themes, so always the white wordmark */}
                <Image
                  src='/logo-white.png'
                  alt=''
                  width={1603}
                  height={453}
                  priority
                  className='h-9 w-auto group-data-[collapsible=icon]:hidden'
                />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className='gap-0 pt-2'>
        <SidebarGroup>
          <SidebarGroupLabel className={groupLabel}>Quản lý</SidebarGroupLabel>
          <SidebarMenu>
            {NAV.map((item) => {
              const active =
                'exact' in item ? /\/admin\/?$/.test(pathname) : pathname.includes(item.href)
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={active}
                    className={navButton}
                  >
                    <Link href={item.href}>
                      <item.icon />
                      {item.label}
                    </Link>
                  </SidebarMenuButton>
                  {'count' in item && (
                    <SidebarMenuBadge className='peer-data-active/menu-button:text-sidebar-primary-foreground peer-data-[size=default]/menu-button:top-2'>
                      {profileCount}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel className={groupLabel}>Hệ thống</SidebarGroupLabel>
          <SidebarMenu>
            {showUsers && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={pathname.includes('/admin/users')}
                  className={navButton}
                >
                  <Link href='/admin/users'>
                    <Users />
                    Thành viên
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.includes('/admin/settings')}
                className={navButton}
              >
                <Link href='/admin/settings'>
                  <Settings />
                  Cài đặt
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className='grid gap-2.5 rounded-xl border border-sidebar-border bg-white/5 p-3 text-white group-data-[collapsible=icon]:hidden'>
          <div className='flex items-center gap-2 font-medium'>
            <HardDrive className='size-4 shrink-0 text-white/60' />
            Dung lượng
          </div>
          <Progress
            value={Math.min(100, (storageBytes / STORAGE_QUOTA_BYTES) * 100)}
            className='h-1.5 bg-white/15 *:data-[slot=progress-indicator]:bg-[#38bdf8]'
          />
          <div className='flex justify-between gap-2 text-[0.75rem] whitespace-nowrap text-white/60 tabular-nums'>
            <span>
              <span className='font-medium text-white'>{formatBytes(storageBytes)}</span> /{' '}
              {formatBytes(STORAGE_QUOTA_BYTES)}
            </span>
            <span>Còn {formatBytes(Math.max(0, STORAGE_QUOTA_BYTES - storageBytes))}</span>
          </div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size='lg'
                  className='data-[state=open]:bg-sidebar-accent'
                >
                  <Avatar className='size-8 rounded-lg'>
                    <AvatarFallback className='rounded-lg bg-white/10 text-[0.75rem] font-medium text-white'>
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className='grid flex-1 text-left leading-tight'>
                    <span className='flex items-center gap-1.5 truncate font-medium'>
                      <span className='truncate'>{user.name || user.email}</span>
                      <Badge
                        variant='secondary'
                        className='h-4 shrink-0 border-0 bg-white/15 px-1.5 text-[0.625rem] text-white'
                      >
                        {ROLE_LABEL[user.role]}
                      </Badge>
                    </span>
                    <span className='truncate text-[0.75rem] text-white/60'>{user.email}</span>
                  </span>
                  <EllipsisVertical className='ml-auto size-4' />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side='top'
                align='start'
                className='w-(--radix-dropdown-menu-trigger-width) min-w-56'
              >
                <DropdownMenuLabel className='font-normal text-muted-foreground'>
                  {user.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className='text-[0.75rem] text-muted-foreground'>
                  Giao diện
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={theme}
                  onValueChange={(t) => setTheme(t as Theme)}
                >
                  <DropdownMenuRadioItem value='light'>Sáng</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value='dark'>Tối</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value='system'>Theo hệ thống</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <form action={signOutAction}>
                  <DropdownMenuItem asChild>
                    <button
                      type='submit'
                      className='w-full'
                    >
                      <LogOut />
                      Đăng xuất
                    </button>
                  </DropdownMenuItem>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
