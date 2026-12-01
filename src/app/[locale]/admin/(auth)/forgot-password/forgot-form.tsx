'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from '@yusufceng1z/ding-react'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { ArrowLeft, Check, Circle, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Controller, useForm } from 'react-hook-form'

import {
  AuthButton,
  AuthInput,
  AuthLabel,
  AuthPasswordInput,
  FieldMessage,
} from '@/components/admin/auth-ui'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { resetPasswordAction, sendResetCodeAction } from '@/lib/admin/auth-actions'
import { PASSWORD_RULES } from '@/lib/admin/password-rules'
import {
  type ResetInput,
  resetSchema,
  type SendCodeInput,
  sendCodeSchema,
} from '@/lib/admin/schemas'
import { cn } from '@/lib/utils'

const RESEND_AFTER = 45

/**
 * Figma 02a → 02b. Neon Auth's shared mailer delivers codes (links need custom SMTP),
 * so 02b asks for the 6-digit code and the new password instead of "open your inbox".
 * Both steps validate with the same zod schemas the Server Actions use.
 */
export function ForgotForm() {
  const [sent, setSent] = useState<{ email: string; sentAt: number } | null>(null)

  const back = (
    <Link
      href='/admin/login'
      className='flex w-fit items-center gap-1.5 text-[0.875rem] text-zinc-500 hover:text-[#1f3864]'
    >
      <ArrowLeft className='size-3.5' />
      Quay lại đăng nhập
    </Link>
  )

  return sent ? (
    <ResetStep
      email={sent.email}
      sentAt={sent.sentAt}
      onResent={(sentAt) => setSent({ ...sent, sentAt })}
      back={back}
    />
  ) : (
    <EmailStep
      onSent={(email, sentAt) => setSent({ email, sentAt })}
      back={back}
    />
  )
}

function EmailStep({
  onSent,
  back,
}: {
  onSent: (email: string, sentAt: number) => void
  back: React.ReactNode
}) {
  const form = useForm<SendCodeInput>({
    resolver: zodResolver(sendCodeSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  })
  const { errors } = form.formState
  const [pending, startTransition] = useTransition()

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const res = await sendResetCodeAction(values)
      if (res.ok) {
        toast.success('Đã gửi mã đặt lại mật khẩu', {
          description: 'Mã có hiệu lực trong vài phút.',
        })
        return onSent(res.email!, res.sentAt!)
      }
      for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
        form.setError(name as keyof SendCodeInput, { message })
    }),
  )

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className='flex flex-col gap-5'
    >
      <Header
        title='Quên mật khẩu'
        text='Nhập email công ty, chúng tôi sẽ gửi mã để đặt lại mật khẩu.'
      />
      <div className='grid gap-2'>
        <AuthLabel
          htmlFor='email'
          className={cn(errors.email && 'text-destructive')}
        >
          Địa chỉ email
        </AuthLabel>
        <AuthInput
          id='email'
          type='email'
          autoComplete='email'
          aria-invalid={!!errors.email}
          aria-describedby='email-error'
          {...form.register('email')}
        />
        <FieldMessage
          id='email-error'
          message={errors.email?.message}
        />
      </div>
      <AuthButton
        type='submit'
        disabled={pending}
      >
        {pending ? 'Đang gửi…' : 'Gửi mã đặt lại'}
      </AuthButton>
      {back}
    </form>
  )
}

function ResetStep({
  email,
  sentAt,
  onResent,
  back,
}: {
  email: string
  sentAt: number
  onResent: (sentAt: number) => void
  back: React.ReactNode
}) {
  const router = useRouter()
  const form = useForm<ResetInput>({
    resolver: zodResolver(resetSchema),
    mode: 'onTouched',
    defaultValues: { email, otp: '', password: '', confirm: '' },
  })
  const { errors } = form.formState
  const password = form.watch('password')
  const [pending, startTransition] = useTransition()
  const [resending, startResend] = useTransition()

  const [now, setNow] = useState(() => Date.now())
  const wait = Math.max(0, RESEND_AFTER - Math.floor((now - sentAt) / 1000))
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const res = await resetPasswordAction(values)
      if (res.ok) return router.replace('/admin/login?reset=1')
      for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
        form.setError(name as keyof ResetInput, { message })
    }),
  )

  const resend = () =>
    startResend(async () => {
      const res = await sendResetCodeAction({ email })
      if (res.ok) {
        toast.success('Đã gửi lại mã')
        onResent(res.sentAt!)
      }
    })

  return (
    <div className='flex flex-col gap-5'>
      <Header
        title='Kiểm tra email của bạn'
        text={`Đã gửi mã 6 số tới ${email}. Kiểm tra cả thư mục Spam.`}
      />
      <form
        onSubmit={onSubmit}
        noValidate
        className='flex flex-col gap-4'
      >
        <div className='grid gap-2'>
          <AuthLabel
            id='otp-label'
            className={cn(errors.otp && 'text-destructive')}
          >
            Mã xác nhận
          </AuthLabel>
          <Controller
            control={form.control}
            name='otp'
            render={({ field }) => (
              <InputOTP
                maxLength={6}
                pattern={REGEXP_ONLY_DIGITS}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                aria-labelledby='otp-label'
                aria-invalid={!!errors.otp}
                aria-describedby='otp-error'
                containerClassName='w-full'
              >
                <InputOTPGroup className='w-full gap-2 has-aria-invalid:ring-0'>
                  {Array.from({ length: 6 }, (_, i) => (
                    <InputOTPSlot
                      key={i}
                      index={i}
                      aria-invalid={!!errors.otp}
                      // separate boxes, same 44px height as the inputs and buttons
                      className='h-11 w-auto flex-1 rounded-md border border-zinc-300 bg-white text-[1.125rem] first:rounded-md last:rounded-md data-[active=true]:border-[#1f3864] data-[active=true]:ring-[#1f3864]/15'
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            )}
          />
          <FieldMessage
            id='otp-error'
            message={errors.otp?.message}
          />
        </div>

        <div className='grid gap-2'>
          <AuthLabel
            htmlFor='password'
            className={cn(errors.password && 'text-destructive')}
          >
            Mật khẩu mới
          </AuthLabel>
          <AuthPasswordInput
            id='password'
            autoComplete='new-password'
            aria-invalid={!!errors.password}
            aria-describedby='password-rules'
            {...form.register('password', { deps: ['confirm'] })}
          />
          <ul
            id='password-rules'
            className='grid gap-1 text-[0.8125rem]'
          >
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(password)
              return (
                <li
                  key={rule.id}
                  className={cn(
                    'flex items-center gap-1.5',
                    ok
                      ? 'text-emerald-700'
                      : errors.password
                        ? 'text-destructive'
                        : 'text-zinc-500',
                  )}
                >
                  {ok ? <Check className='size-3.5' /> : <Circle className='size-3.5' />}
                  {rule.label}
                  <span className='sr-only'>{ok ? '(đạt)' : '(chưa đạt)'}</span>
                </li>
              )
            })}
          </ul>
        </div>

        <div className='grid gap-2'>
          <AuthLabel
            htmlFor='confirm'
            className={cn(errors.confirm && 'text-destructive')}
          >
            Xác nhận mật khẩu
          </AuthLabel>
          <AuthPasswordInput
            id='confirm'
            autoComplete='new-password'
            aria-invalid={!!errors.confirm}
            aria-describedby='confirm-error'
            {...form.register('confirm')}
          />
          <FieldMessage
            id='confirm-error'
            message={errors.confirm?.message}
          />
        </div>

        <AuthButton
          type='submit'
          disabled={pending}
        >
          {pending ? 'Đang lưu…' : 'Đặt lại mật khẩu'}
        </AuthButton>
      </form>
      <AuthButton
        type='button'
        variant='outline'
        disabled={wait > 0 || resending}
        onClick={resend}
      >
        <RefreshCw />
        {wait > 0 ? `Gửi lại mã (00:${String(wait).padStart(2, '0')})` : 'Gửi lại mã'}
      </AuthButton>
      {back}
    </div>
  )
}

function Header({ title, text }: { title: string; text: string }) {
  return (
    <div className='mb-2 grid gap-2'>
      <h1 className='text-[1.75rem] leading-tight font-bold'>{title}</h1>
      <p className='text-zinc-600'>{text}</p>
    </div>
  )
}
