'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from '@yusufceng1z/ding-react'
import { Check, Circle, CircleAlert, KeyRound, Monitor, Moon, Sun, UserRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'

import { setTheme, type Theme, useTheme } from '@/components/admin/admin-theme'
import { PasswordInput } from '@/components/admin/password-input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PASSWORD_RULES } from '@/lib/admin/password-rules'
import { type AppRole, ROLE_LABEL } from '@/lib/admin/roles'
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type UpdateProfileInput,
  updateProfileSchema,
} from '@/lib/admin/schemas'
import { changePasswordAction, updateProfileAction } from '@/lib/admin/settings-actions'
import { cn } from '@/lib/utils'

const THEMES: { value: Theme; label: string; hint: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Sáng', hint: 'Nền sáng, chữ tối', icon: Sun },
  { value: 'dark', label: 'Tối', hint: 'Nền tối, chữ sáng', icon: Moon },
  { value: 'system', label: 'Theo hệ thống', hint: 'Theo cài đặt thiết bị', icon: Monitor },
]

export function SettingsView({ user }: { user: { name: string; email: string; role: AppRole } }) {
  return (
    <div className='flex flex-1 flex-col gap-4 p-4 lg:p-6'>
      <div>
        <h2 className='text-[1.5rem] leading-8 font-semibold tracking-tight'>Cài đặt</h2>
        <p className='mt-1 text-muted-foreground'>Tài khoản của bạn và giao diện panel.</p>
      </div>

      <div className='grid gap-4'>
        <ProfileSection user={user} />
        <PasswordSection />
        <ThemeSection />
      </div>
    </div>
  )
}

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof UserRound
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className='overflow-hidden rounded-xl border bg-card'>
      <header className='flex items-start gap-3 border-b px-5 py-4'>
        <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-[#002d55]/10 text-[#002d55] dark:bg-primary/15 dark:text-primary [&_svg]:size-4'>
          <Icon />
        </span>
        <div className='min-w-0'>
          <h3 className='font-semibold'>{title}</h3>
          <p className='text-[0.8125rem] text-muted-foreground'>{description}</p>
        </div>
      </header>
      <div className='p-5'>{children}</div>
    </section>
  )
}

function ProfileSection({ user }: { user: { name: string; email: string; role: AppRole } }) {
  const router = useRouter()
  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    mode: 'onTouched',
    defaultValues: { name: user.name },
  })
  const { errors, isDirty } = form.formState
  const [pending, startTransition] = useTransition()

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const res = await updateProfileAction(values)
      if (!res.ok) {
        if (res.error) toast.error(res.error)
        for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
          form.setError(name as keyof UpdateProfileInput, { message })
        return
      }
      toast.success('Đã cập nhật họ tên')
      form.reset({ name: values.name })
      router.refresh()
    }),
  )

  return (
    <Section
      icon={UserRound}
      title='Hồ sơ'
      description='Tên hiển thị trên panel. Email không đổi tại đây.'
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className='grid max-w-xl gap-4'
      >
        <div className='grid gap-2'>
          <Label htmlFor='settings-email'>Email</Label>
          <div className='flex flex-wrap items-center gap-2'>
            <Input
              id='settings-email'
              value={user.email}
              readOnly
              disabled
              className='max-w-md'
            />
            <Badge variant='secondary'>{ROLE_LABEL[user.role]}</Badge>
          </div>
        </div>
        <div className='grid gap-2'>
          <Label
            htmlFor='settings-name'
            className={cn(errors.name && 'text-destructive')}
          >
            Họ tên
          </Label>
          <Input
            id='settings-name'
            autoComplete='name'
            aria-invalid={!!errors.name}
            className='max-w-md'
            {...form.register('name')}
          />
          {errors.name && (
            <p className='text-[0.8125rem] text-destructive'>{errors.name.message}</p>
          )}
        </div>
        <div>
          <Button
            type='submit'
            disabled={pending || !isDirty}
          >
            {pending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function PasswordSection() {
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', password: '', confirm: '' },
  })
  const { errors } = form.formState
  const password = form.watch('password')
  const [alert, setAlert] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setAlert(null)
      const res = await changePasswordAction(values)
      if (!res.ok) {
        if (res.error) setAlert(res.error)
        for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
          form.setError(name as keyof ChangePasswordInput, { message })
        return
      }
      toast.success('Đã đổi mật khẩu')
      form.reset({ currentPassword: '', password: '', confirm: '' })
      setAlert(null)
    }),
  )

  return (
    <Section
      icon={KeyRound}
      title='Mật khẩu'
      description='Đổi mật khẩu đăng nhập panel. Dùng mật khẩu mạnh.'
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className='grid max-w-xl gap-4'
      >
        {alert && (
          <Alert
            variant='destructive'
            className='border-destructive/40 bg-destructive/5'
          >
            <CircleAlert />
            <AlertTitle>Không đổi được</AlertTitle>
            <AlertDescription>{alert}</AlertDescription>
          </Alert>
        )}

        <div className='grid gap-2'>
          <Label
            htmlFor='settings-current-password'
            className={cn(errors.currentPassword && 'text-destructive')}
          >
            Mật khẩu hiện tại
          </Label>
          <PasswordInput
            id='settings-current-password'
            autoComplete='current-password'
            aria-invalid={!!errors.currentPassword}
            className='max-w-md'
            {...form.register('currentPassword')}
          />
          {errors.currentPassword && (
            <p className='text-[0.8125rem] text-destructive'>{errors.currentPassword.message}</p>
          )}
        </div>

        <div className='grid gap-2'>
          <Label
            htmlFor='settings-new-password'
            className={cn(errors.password && 'text-destructive')}
          >
            Mật khẩu mới
          </Label>
          <PasswordInput
            id='settings-new-password'
            autoComplete='new-password'
            aria-invalid={!!errors.password}
            aria-describedby='settings-password-rules'
            className='max-w-md'
            {...form.register('password', { deps: ['confirm'] })}
          />
          <ul
            id='settings-password-rules'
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
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : errors.password
                        ? 'text-destructive'
                        : 'text-muted-foreground',
                  )}
                >
                  {ok ? <Check className='size-3.5' /> : <Circle className='size-3.5' />}
                  {rule.label}
                </li>
              )
            })}
          </ul>
        </div>

        <div className='grid gap-2'>
          <Label
            htmlFor='settings-confirm-password'
            className={cn(errors.confirm && 'text-destructive')}
          >
            Nhập lại mật khẩu mới
          </Label>
          <PasswordInput
            id='settings-confirm-password'
            autoComplete='new-password'
            aria-invalid={!!errors.confirm}
            className='max-w-md'
            {...form.register('confirm')}
          />
          {errors.confirm && (
            <p className='text-[0.8125rem] text-destructive'>{errors.confirm.message}</p>
          )}
        </div>

        <div>
          <Button
            type='submit'
            disabled={pending}
          >
            {pending ? 'Đang đổi…' : 'Đổi mật khẩu'}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function ThemeSection() {
  const theme = useTheme()
  return (
    <Section
      icon={Monitor}
      title='Giao diện'
      description='Áp dụng ngay trên trình duyệt này. Không ảnh hưởng người khác.'
    >
      <div
        role='radiogroup'
        aria-label='Giao diện'
        className='grid gap-2 sm:grid-cols-3'
      >
        {THEMES.map(({ value, label, hint, icon: Icon }) => {
          const on = theme === value
          return (
            <button
              key={value}
              type='button'
              role='radio'
              aria-checked={on}
              onClick={() => setTheme(value)}
              className={cn(
                'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors',
                on ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'hover:bg-muted/50',
              )}
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4',
                  on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                )}
              >
                <Icon />
              </span>
              <span className='min-w-0'>
                <span className='block font-medium'>{label}</span>
                <span className='block text-[0.8125rem] text-muted-foreground'>{hint}</span>
              </span>
            </button>
          )
        })}
      </div>
    </Section>
  )
}
