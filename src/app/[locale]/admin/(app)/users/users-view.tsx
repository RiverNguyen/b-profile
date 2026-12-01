'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from '@yusufceng1z/ding-react'
import { Check, Circle, CircleAlert, Plus, Users } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { PasswordInput } from '@/components/admin/password-input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createMemberAction,
  type Member,
  setMemberRoleAction,
} from '@/lib/admin/member-actions'
import { PASSWORD_RULES } from '@/lib/admin/password-rules'
import { type AppRole, canSetMemberRole, ROLE_LABEL } from '@/lib/admin/roles'
import { type CreateMemberInput, createMemberSchema } from '@/lib/admin/schemas'
import { cn } from '@/lib/utils'

function initials(name: string, email: string) {
  return (
    (name || email)
      .split(/\s+/)
      .slice(-2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?'
  )
}

export function UsersView({
  members,
  currentUserId,
}: {
  members: Member[]
  currentUserId: string
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className='flex flex-1 flex-col gap-4 p-4 lg:p-6'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div>
          <h2 className='text-[1.5rem] leading-8 font-semibold tracking-tight'>Thành viên</h2>
          <p className='mt-1 text-muted-foreground'>
            {members.length} tài khoản · chỉ Quản trị thêm người hoặc đổi vai trò.
          </p>
        </div>
        <Button
          size='lg'
          onClick={() => setOpen(true)}
        >
          <Plus />
          Thêm thành viên
        </Button>
      </div>

      <MembersTable
        members={members}
        currentUserId={currentUserId}
      />

      <CreateMemberDialog
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  )
}

function RoleBadge({ role }: { role: AppRole }) {
  return (
    <Badge
      variant={role === 'admin' ? 'default' : 'secondary'}
      className='font-medium'
    >
      {ROLE_LABEL[role]}
    </Badge>
  )
}

function MembersTable({
  members,
  currentUserId,
}: {
  members: Member[]
  currentUserId: string
}) {
  const router = useRouter()
  const [pendingId, setPendingId] = useState<string | null>(null)

  const onRoleChange = (userId: string, role: AppRole) => {
    setPendingId(userId)
    void (async () => {
      const res = await setMemberRoleAction({ userId, role })
      setPendingId(null)
      if (!res.ok) return void toast.error(res.error ?? 'Không đổi được vai trò.')
      toast.success('Đã cập nhật vai trò')
      router.refresh()
    })()
  }

  if (members.length === 0) {
    return (
      <div className='flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-10 text-center'>
        <span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
          <Users className='size-5' />
        </span>
        <p className='text-[1rem] font-medium'>Chưa có thành viên nào</p>
        <p className='max-w-sm text-balance text-muted-foreground'>
          Thêm quản trị viên hoặc biên tập để cùng quản lý hồ sơ.
        </p>
      </div>
    )
  }

  return (
    <div className='overflow-hidden rounded-xl border bg-card'>
      <Table>
        <TableHeader>
          <TableRow className='hover:bg-transparent'>
            <TableHead className='h-11 pl-4'>Thành viên</TableHead>
            <TableHead className='h-11'>Email</TableHead>
            <TableHead className='h-11 w-48 pr-4'>Vai trò</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((m) => {
            const canEdit = canSetMemberRole(currentUserId, m.id)
            const isYou = m.id === currentUserId
            return (
              <TableRow key={m.id}>
                <TableCell className='pl-4'>
                  <div className='flex items-center gap-3'>
                    <Avatar className='size-9 rounded-lg'>
                      <AvatarFallback className='rounded-lg bg-[#002d55]/10 text-[0.75rem] font-semibold text-[#002d55] dark:bg-primary/15 dark:text-primary'>
                        {initials(m.name, m.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className='min-w-0'>
                      <div className='flex items-center gap-2'>
                        <span className='truncate font-medium'>{m.name}</span>
                        {isYou && (
                          <Badge
                            variant='outline'
                            className='h-5 shrink-0 px-1.5 text-[0.6875rem] font-normal'
                          >
                            Bạn
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className='text-muted-foreground'>{m.email}</TableCell>
                <TableCell className='pr-4'>
                  {canEdit ? (
                    <Select
                      value={m.role}
                      disabled={pendingId === m.id}
                      onValueChange={(v) => onRoleChange(m.id, v as AppRole)}
                    >
                      <SelectTrigger
                        size='sm'
                        className='w-40'
                        aria-label={`Vai trò của ${m.name}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='admin'>{ROLE_LABEL.admin}</SelectItem>
                        <SelectItem value='editor'>{ROLE_LABEL.editor}</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <RoleBadge role={m.role} />
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function CreateMemberDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const form = useForm<CreateMemberInput>({
    resolver: zodResolver(createMemberSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirm: '',
      role: 'editor',
    },
  })
  const { errors, isDirty } = form.formState
  const password = form.watch('password')
  const [alert, setAlert] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const reset = () => {
    form.reset({ name: '', email: '', password: '', confirm: '', role: 'editor' })
    setAlert(null)
  }

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setAlert(null)
      const res = await createMemberAction(values)
      if (!res.ok) {
        if (res.error) setAlert(res.error)
        for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
          form.setError(name as keyof CreateMemberInput, { message })
        return
      }
      toast.success('Đã thêm thành viên')
      reset()
      onOpenChange(false)
      router.refresh()
    }),
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && pending) return
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className='gap-0 sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Thêm thành viên</DialogTitle>
          <DialogDescription>
            Tạo tài khoản panel. Đăng ký công khai vẫn tắt — chỉ admin thêm được người.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className='grid gap-4 py-4'
        >
          {alert && (
            <Alert
              variant='destructive'
              className='border-destructive/40 bg-destructive/5'
            >
              <CircleAlert />
              <AlertTitle>Không thêm được</AlertTitle>
              <AlertDescription>{alert}</AlertDescription>
            </Alert>
          )}

          <div className='grid gap-2'>
            <Label
              htmlFor='member-name'
              className={cn(errors.name && 'text-destructive')}
            >
              Họ tên
            </Label>
            <Input
              id='member-name'
              autoComplete='name'
              aria-invalid={!!errors.name}
              {...form.register('name')}
            />
            {errors.name && (
              <p className='text-[0.8125rem] text-destructive'>{errors.name.message}</p>
            )}
          </div>

          <div className='grid gap-2'>
            <Label
              htmlFor='member-email'
              className={cn(errors.email && 'text-destructive')}
            >
              Email
            </Label>
            <Input
              id='member-email'
              type='email'
              autoComplete='email'
              aria-invalid={!!errors.email}
              {...form.register('email')}
            />
            {errors.email && (
              <p className='text-[0.8125rem] text-destructive'>{errors.email.message}</p>
            )}
          </div>

          <div className='grid gap-2'>
            <Label
              htmlFor='member-password'
              className={cn(errors.password && 'text-destructive')}
            >
              Mật khẩu
            </Label>
            <PasswordInput
              id='member-password'
              autoComplete='new-password'
              aria-invalid={!!errors.password}
              aria-describedby='member-password-rules'
              {...form.register('password', { deps: ['confirm'] })}
            />
            <ul
              id='member-password-rules'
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
              htmlFor='member-confirm'
              className={cn(errors.confirm && 'text-destructive')}
            >
              Nhập lại mật khẩu
            </Label>
            <PasswordInput
              id='member-confirm'
              autoComplete='new-password'
              aria-invalid={!!errors.confirm}
              {...form.register('confirm')}
            />
            {errors.confirm && (
              <p className='text-[0.8125rem] text-destructive'>{errors.confirm.message}</p>
            )}
          </div>

          <div className='grid gap-2'>
            <Label className={cn(errors.role && 'text-destructive')}>Vai trò</Label>
            <Controller
              control={form.control}
              name='role'
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger aria-invalid={!!errors.role}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='editor'>{ROLE_LABEL.editor}</SelectItem>
                    <SelectItem value='admin'>{ROLE_LABEL.admin}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {errors.role && (
              <p className='text-[0.8125rem] text-destructive'>{errors.role.message}</p>
            )}
          </div>

          <DialogFooter className='pt-2'>
            <Button
              type='button'
              variant='outline'
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button
              type='submit'
              disabled={pending || !isDirty}
            >
              {pending ? 'Đang tạo…' : 'Thêm thành viên'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
