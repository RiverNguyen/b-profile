import { mutate } from 'swr'

/** SWR fetcher for the admin JSON routes. */
export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok)
    throw new Error(res.status === 401 ? 'Phiên đăng nhập đã hết hạn.' : 'Không tải được dữ liệu.')
  return res.json() as Promise<T>
}

/** A server value after JSON: dates become strings. */
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T

/** After a write: refetch every admin list/stat SWR holds (profiles, files, overview, stats). */
export const revalidateAdmin = () =>
  mutate((key) => typeof key === 'string' && key.startsWith('/api/admin/'))
