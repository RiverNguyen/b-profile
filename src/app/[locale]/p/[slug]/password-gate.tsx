'use client'

import { Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useActionState } from 'react'

import { PasswordInput } from '@/components/admin/password-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { type UnlockState, unlockProfileAction } from '@/lib/viewer-actions'

/** Minimal gate in the reader's look (the design marks this screen as still to be designed). */
export function PasswordGate({ id, title }: { id: string; title: string }) {
  const t = useTranslations('Flipbook')
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlockProfileAction, null)

  return (
    <main className='flex min-h-dvh items-center justify-center bg-reader-canvas p-4 font-(family-name:--font-reader) text-reader-ink'>
      <form
        action={action}
        className='flex w-full max-w-sm flex-col gap-5 rounded-2xl bg-white p-8 shadow-[0_1.25rem_2.5rem_-1rem_rgba(31,56,100,0.3)] ring-1 ring-reader-ink/6'
      >
        <input
          type='hidden'
          name='id'
          value={id}
        />
        <span className='flex size-11 items-center justify-center self-center rounded-full bg-reader-accent/10 text-reader-accent'>
          <Lock className='size-5' />
        </span>
        <div className='text-center'>
          <h1 className='text-[1.25rem] font-semibold'>{title}</h1>
          <p className='mt-1 text-reader-muted'>{t('lockedBody')}</p>
        </div>
        <div className='grid gap-2'>
          <Label htmlFor='profile-password'>{t('passwordLabel')}</Label>
          <PasswordInput
            id='profile-password'
            name='password'
            autoComplete='current-password'
            aria-invalid={!!state?.error}
            autoFocus
            required
          />
          {state?.error && (
            <p className='text-[0.8125rem] text-destructive'>{t('wrongPassword')}</p>
          )}
        </div>
        <Button
          type='submit'
          disabled={pending}
          className='h-10 rounded-full bg-reader-accent hover:bg-reader-accent/90'
        >
          {t('unlock')}
        </Button>
      </form>
    </main>
  )
}
