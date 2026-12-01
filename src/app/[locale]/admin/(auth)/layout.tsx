import Image from 'next/image'
import { redirect } from 'next/navigation'

import { getAdmin } from '@/lib/server/session'

/** Login / forgot password: brand panel left (navy, white logo), form right on white. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getAdmin()) redirect('/admin/profiles')
  return (
    <div className='grid min-h-dvh bg-white text-[#1f3864] lg:grid-cols-2'>
      <aside className='relative hidden items-center justify-center bg-[#1f3864] px-16 lg:flex'>
        <Image
          src='/admin/logo-white.png'
          alt='Bateco'
          width={1603}
          height={453}
          priority
          className='h-auto w-full max-w-[36rem]'
        />
        <p className='absolute bottom-10 left-12 border-t-2 border-sky-400 pt-4 text-[0.8125rem] tracking-[0.08em] text-white/75 uppercase'>
          Hệ thống quản trị hồ sơ
        </p>
      </aside>
      <main className='flex items-center justify-center px-6 py-12'>
        <div className='w-full max-w-[24rem]'>
          <Image
            src='/logo.png'
            alt='Bateco'
            width={1603}
            height={453}
            priority
            className='mb-12 h-8 w-auto lg:hidden'
          />
          {children}
        </div>
      </main>
    </div>
  )
}
