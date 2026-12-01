import { PasswordInput } from '@/components/admin/password-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * Login / forgot password controls (brand navy #1f3864). One height for inputs and buttons,
 * so both screens line up.
 */
const HEIGHT = 'h-11'
const field = cn(
  HEIGHT,
  'rounded-md border-zinc-300 bg-white px-3 text-[0.9375rem] shadow-none focus-visible:border-[#1f3864] focus-visible:ring-[#1f3864]/15',
)

export function AuthInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <Input
      className={cn(field, className)}
      {...props}
    />
  )
}

export function AuthPasswordInput({
  className,
  ...props
}: React.ComponentProps<typeof PasswordInput>) {
  return (
    <PasswordInput
      className={cn(field, className)}
      {...props}
    />
  )
}

export function AuthButton({
  variant = 'primary',
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'variant' | 'size'> & {
  variant?: 'primary' | 'outline'
}) {
  return (
    <Button
      variant={variant === 'outline' ? 'outline' : 'default'}
      className={cn(
        HEIGHT,
        'w-full rounded-md text-[0.9375rem] font-semibold',
        variant === 'outline'
          ? 'border-zinc-300 bg-white text-[#1f3864] hover:bg-zinc-50'
          : 'bg-[#1f3864] text-white hover:bg-[#1f3864]/90 focus-visible:ring-[#1f3864]/30',
        className,
      )}
      {...props}
    />
  )
}

export function AuthLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  return (
    <Label
      className={cn('text-[0.875rem] font-semibold text-[#1f3864]', className)}
      {...props}
    />
  )
}

export const authLink = 'text-[0.875rem] text-[#1f3864] underline-offset-4 hover:underline'

/** Error under a field; pair `id` with the input's aria-describedby. */
export function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p
      id={id}
      className='text-[0.8125rem] text-destructive'
    >
      {message}
    </p>
  )
}
