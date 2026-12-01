'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CircleAlert, CircleCheck } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Controller, useForm } from 'react-hook-form'

import {
  AuthButton,
  AuthInput,
  AuthLabel,
  authLink,
  AuthPasswordInput,
  FieldMessage,
} from '@/components/admin/auth-ui'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { signInAction } from '@/lib/admin/auth-actions'
import { type LoginInput, loginSchema } from '@/lib/admin/schemas'
import { cn } from '@/lib/utils'

export function LoginForm({ passwordReset }: { passwordReset: boolean }) {
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched', // validate a field once the user leaves it, then on every change
    defaultValues: { email: '', password: '', remember: false },
  })
  const { errors } = form.formState
  const [alert, setAlert] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setAlert(null)
      const res = await signInAction(values) // redirects on success
      if (res.ok) return
      if (res.error) setAlert(res.error)
      for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
        form.setError(name as keyof LoginInput, { message })
    }),
  )

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className='flex flex-col gap-5'
    >
      <h1 className='mb-2 text-[1.75rem] leading-tight font-bold'>Đăng nhập</h1>

      {passwordReset && !alert && (
        <Alert className='border-emerald-200 bg-emerald-50 text-emerald-900'>
          <CircleCheck />
          <AlertTitle>Đã đặt lại mật khẩu</AlertTitle>
          <AlertDescription className='text-emerald-800'>
            Đăng nhập bằng mật khẩu mới.
          </AlertDescription>
        </Alert>
      )}
      {alert && (
        <Alert
          variant='destructive'
          className='border-destructive/40 bg-destructive/5'
        >
          <CircleAlert />
          <AlertTitle>Không thể đăng nhập</AlertTitle>
          <AlertDescription>{alert}</AlertDescription>
        </Alert>
      )}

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

      <div className='grid gap-2'>
        <AuthLabel
          htmlFor='password'
          className={cn(errors.password && 'text-destructive')}
        >
          Mật khẩu
        </AuthLabel>
        <AuthPasswordInput
          id='password'
          autoComplete='current-password'
          aria-invalid={!!errors.password}
          aria-describedby='password-error'
          {...form.register('password')}
        />
        {/* the alert already explains wrong credentials; field errors cover an empty password */}
        {!alert && (
          <FieldMessage
            id='password-error'
            message={errors.password?.message}
          />
        )}
      </div>

      <div className='flex items-center gap-2'>
        <Controller
          control={form.control}
          name='remember'
          render={({ field }) => (
            <Checkbox
              id='remember'
              checked={field.value}
              onCheckedChange={(v) => field.onChange(v === true)}
              className='data-[state=checked]:border-[#1f3864] data-[state=checked]:bg-[#1f3864]'
            />
          )}
        />
        <Label
          htmlFor='remember'
          className='text-[0.875rem] font-normal text-zinc-600'
        >
          Ghi nhớ đăng nhập trong 30 ngày
        </Label>
      </div>

      <AuthButton
        type='submit'
        disabled={pending}
        className='mt-1'
      >
        {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </AuthButton>

      <div className='grid gap-3'>
        <Link
          href='/admin/forgot-password'
          className={cn(authLink, 'w-fit')}
        >
          Bạn quên mật khẩu?
        </Link>
        <Link
          href='/'
          className='flex w-fit items-center gap-1.5 text-[0.875rem] text-zinc-500 hover:text-[#1f3864]'
        >
          <ArrowLeft className='size-3.5' />
          Quay lại trang chủ Bateco
        </Link>
      </div>
    </form>
  )
}
