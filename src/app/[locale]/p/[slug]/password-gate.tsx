'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Lock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'

import { PasswordInput } from '@/components/admin/password-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { unlockProfileAction } from '@/lib/viewer-actions'
import { type UnlockInput, unlockSchema } from '@/lib/viewer-schema'

/** Minimal gate in the reader's look (the design marks this screen as still to be designed). */
export function PasswordGate({ id, title }: { id: string; title: string }) {
  const t = useTranslations('Flipbook')
  const router = useRouter()
  const form = useForm<UnlockInput>({
    resolver: zodResolver(unlockSchema),
    mode: 'onTouched',
    defaultValues: { id, password: '' },
  })
  const { errors } = form.formState
  const [pending, startTransition] = useTransition()
  const [serverError, setServerError] = useState<'wrong' | 'locked' | null>(null)
  const [retryAfterSec, setRetryAfterSec] = useState<number | null>(null)

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setServerError(null)
      setRetryAfterSec(null)
      const res = await unlockProfileAction(values)
      if (res.ok) {
        router.refresh()
        return
      }
      for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
        form.setError(name as keyof UnlockInput, { message })
      if (res.error === 'wrong' || res.error === 'locked') {
        setServerError(res.error)
        if (res.retryAfterSec) setRetryAfterSec(res.retryAfterSec)
        form.setFocus('password')
      }
    }),
  )

  return (
    <main className='flex min-h-dvh items-center justify-center bg-reader-canvas p-4 font-(family-name:--font-reader) text-reader-ink'>
      <form
        onSubmit={onSubmit}
        noValidate
        className='flex w-full max-w-sm flex-col gap-5 rounded-2xl bg-white p-8 shadow-[0_1.25rem_2.5rem_-1rem_rgba(31,56,100,0.3)] ring-1 ring-reader-ink/6'
      >
        <input
          type='hidden'
          {...form.register('id')}
        />
        <span className='flex size-11 items-center justify-center self-center rounded-full bg-reader-accent/10 text-reader-accent'>
          <Lock className='size-5' />
        </span>
        <div className='text-center'>
          <h1 className='text-[1.25rem] font-semibold'>{title}</h1>
          <p className='mt-1 text-reader-muted'>{t('lockedBody')}</p>
        </div>
        <div className='grid gap-2'>
          <Label
            htmlFor='profile-password'
            className={cn((errors.password || serverError) && 'text-destructive')}
          >
            {t('passwordLabel')}
          </Label>
          <PasswordInput
            id='profile-password'
            autoComplete='current-password'
            aria-invalid={!!errors.password || !!serverError}
            autoFocus
            disabled={pending}
            {...form.register('password')}
          />
          {errors.password?.message && (
            <p className='text-[0.8125rem] text-destructive'>{errors.password.message}</p>
          )}
          {!errors.password && serverError === 'wrong' && (
            <p className='text-[0.8125rem] text-destructive'>{t('wrongPassword')}</p>
          )}
          {serverError === 'locked' && (
            <p className='text-[0.8125rem] text-destructive'>
              {retryAfterSec
                ? t('tooManyAttempts', { minutes: Math.max(1, Math.ceil(retryAfterSec / 60)) })
                : t('tooManyAttemptsShort')}
            </p>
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
