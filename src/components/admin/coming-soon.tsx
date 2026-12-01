import { Construction } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'

/** Placeholder for admin sections not built yet, so the sidebar never leads to a 404. */
export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className='flex flex-1 flex-col gap-4 p-4 lg:p-6'>
      <h2 className='text-[1.5rem] leading-8 font-semibold tracking-tight'>{title}</h2>
      <div className='flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-10 text-center'>
        <span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
          <Construction className='size-5' />
        </span>
        <p className='text-[1rem] font-medium'>Đang xây dựng</p>
        <p className='max-w-sm text-balance text-muted-foreground'>{text}</p>
        <Button
          variant='outline'
          asChild
        >
          <Link href='/admin/profiles'>Về danh sách hồ sơ</Link>
        </Button>
      </div>
    </div>
  )
}
