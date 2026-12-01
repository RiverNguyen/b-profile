import { LoginForm } from '@/app/[locale]/admin/(auth)/login/login-form'

export const metadata = { title: 'Đăng nhập' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>
}) {
  const { reset } = await searchParams
  return <LoginForm passwordReset={reset === '1'} />
}
