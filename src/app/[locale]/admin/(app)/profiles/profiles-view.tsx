'use client'

import { toast } from '@yusufceng1z/ding-react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Check,
  CircleCheck,
  CirclePlus,
  Columns3,
  Copy,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  FileText,
  LayoutGrid,
  List,
  Loader,
  LockKeyhole,
  Pencil,
  Plus,
  QrCode,
  Search,
  SearchX,
  Trash2,
  Upload,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryStates } from 'nuqs'
import { useEffect, useState, useTransition } from 'react'
import useSWR from 'swr'

import { useUpload } from '@/components/admin/upload/upload-provider'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { fetcher } from '@/lib/admin/fetcher'
import {
  assetUrl,
  displayUrl,
  publicPath,
  publicUrl,
  STATUS_LABEL,
  type Status,
} from '@/lib/admin/profile'
import { deleteProfilesAction, setStatusAction } from '@/lib/admin/profile-actions'
import {
  defaultDir,
  type Dir,
  PAGE_SIZES,
  profilesHref,
  profilesParams,
  profilesUrl,
  type Sort,
  type Tab,
} from '@/lib/admin/search-params'
import type { ProfileRow, ProfilesList } from '@/lib/server/profiles-list'
import { cn } from '@/lib/utils'

export type { ProfileRow }

type Query = {
  tab: Tab
  q: string
  page: number
  size: (typeof PAGE_SIZES)[number]
  sort: Sort
  dir: Dir
  st: Status[]
  view: 'list' | 'grid'
}

const TAB_LABEL: Record<Tab, string> = {
  all: 'Tất cả',
  published: 'Đã xuất bản',
  draft: 'Bản nháp',
  hidden: 'Ẩn',
}

const COLUMNS = {
  status: 'Trạng thái',
  views: 'Lượt xem',
  pages: 'Trang',
  updated: 'Cập nhật',
  share: 'Chia sẻ',
}
type Column = keyof typeof COLUMNS
const COLUMNS_KEY = 'admin.profiles.columns'

const dateFmt = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const numFmt = new Intl.NumberFormat('vi-VN')

/** a plain click updates the URL in place; ctrl/cmd/shift-click still opens the link */
const isPlainClick = (e: React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

/**
 * Figma 04 · Hồ sơ. Filters, sort and paging live in the URL (nuqs, shallow); the page of rows
 * comes from /api/admin/profiles (SWR), seeded by the server render.
 */
export function ProfilesView() {
  const [params, setParams] = useQueryStates(profilesParams, { history: 'push', scroll: false })
  const { data, error, isLoading, mutate } = useSWR<ProfilesList>(profilesUrl(params), fetcher, {
    keepPreviousData: true,
  })
  const router = useRouter()
  const { open: openUpload } = useUpload()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pending, startTransition] = useTransition()
  const [deleting, setDeleting] = useState<ProfileRow[] | null>(null)
  const [hidden, setHidden] = useState<Column[]>([])

  // "Cột" visibility: a per-browser convenience, read after mount
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? '[]')
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off hydration from storage
      if (Array.isArray(saved)) setHidden(saved.filter((c): c is Column => c in COLUMNS))
    } catch {
      // storage unavailable: show every column
    }
  }, [])
  const toggleColumn = (c: Column) =>
    setHidden((h) => {
      const next = h.includes(c) ? h.filter((x) => x !== c) : [...h, c]
      try {
        localStorage.setItem(COLUMNS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  const show = (c: Column) => !hidden.includes(c)

  const { tab, q, size, sort, st, view } = params
  const dir = params.dir ?? defaultDir(sort)
  const { rows = [], counts, pages = 1, total = 0, page = 1 } = data ?? {}
  const query: Query = { tab, q, page, size, sort, dir, st, view }
  // defaults drop out of the URL (nuqs clearOnDefault); dir only when it differs from the sort's
  const toParams = (p: Partial<Query>) => {
    const next = { ...query, ...p }
    return { ...next, dir: next.dir === defaultDir(next.sort) ? null : next.dir }
  }
  const href = (p: Partial<Query>) => profilesHref(toParams(p))
  const go = (p: Partial<Query>) => void setParams(toParams(p))
  const nav = (p: Partial<Query>) => ({
    href: href(p),
    onClick: (e: React.MouseEvent) => {
      if (!isPlainClick(e)) return
      e.preventDefault()
      go(p)
    },
  })

  const run = (work: () => Promise<unknown>, success: string) =>
    startTransition(async () => {
      try {
        await work()
        toast.success(success)
        setSelected(new Set())
        await mutate()
        router.refresh() // sidebar count
      } catch {
        toast.error('Không thực hiện được. Thử lại sau.')
      }
    })
  const setStatus = (ids: string[], status: Status) =>
    run(
      () => setStatusAction(ids, status),
      status === 'HIDDEN'
        ? 'Đã ẩn hồ sơ'
        : status === 'PUBLISHED'
          ? 'Đã xuất bản hồ sơ'
          : 'Đã cập nhật',
    )
  const copyLink = async (slug: string) => {
    await navigator.clipboard.writeText(publicUrl(slug))
    toast.success('Đã sao chép link')
  }
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const someOnPage = rows.some((r) => selected.has(r.id))
  const pageCheck = allOnPage ? true : someOnPage ? 'indeterminate' : false
  const checkAll = (v: boolean | 'indeterminate') => rows.forEach((r) => toggle(r.id, v === true))
  const filtered = !!q || st.length > 0

  if (!counts) {
    return (
      <Page onUpload={openUpload}>
        <p className='p-10 text-center text-muted-foreground'>{error?.message ?? 'Đang tải…'}</p>
      </Page>
    )
  }

  // 08b: nothing at all yet
  if (counts.all === 0 && !q) {
    return (
      <Page onUpload={openUpload}>
        <div className='flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-10 text-center'>
          <span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
            <FileText className='size-5' />
          </span>
          <p className='text-[1rem] font-medium'>Chưa có hồ sơ nào</p>
          <p className='max-w-sm text-balance text-muted-foreground'>
            Tải PDF hồ sơ năng lực, catalogue hay brochure lên — E Profile sẽ biến nó thành sách lật
            có link và mã QR để chia sẻ.
          </p>
          <div className='mt-2 flex gap-2'>
            <Button onClick={openUpload}>
              <Upload />
              Tải PDF lên
            </Button>
            <Button
              variant='outline'
              asChild
            >
              <Link
                href='/flipbook'
                target='_blank'
              >
                <Eye />
                Xem hồ sơ mẫu
              </Link>
            </Button>
          </div>
        </div>
      </Page>
    )
  }

  const menu = (r: ProfileRow) => (
    <RowMenu
      row={r}
      onCopy={() => copyLink(r.slug)}
      onStatus={(s) => setStatus([r.id], s)}
      onDelete={() => setDeleting([r])}
    />
  )

  return (
    <Page onUpload={openUpload}>
      <div className='flex flex-wrap items-center gap-2'>
        <nav
          aria-label='Lọc theo trạng thái'
          className='inline-flex h-9 items-center rounded-lg bg-muted p-[3px]'
        >
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <a
              key={t}
              {...nav({ tab: t, page: 1 })}
              aria-current={t === tab ? 'page' : undefined}
              className='inline-flex h-full items-center rounded-md px-2.5 font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-sm'
            >
              {TAB_LABEL[t]} · {counts[t]}
            </a>
          ))}
        </nav>
        <span className='flex-1' />
        <form
          role='search'
          onSubmit={(e) => {
            e.preventDefault()
            const value = new FormData(e.currentTarget).get('q')
            go({ q: String(value ?? '').trim(), page: 1 })
          }}
          className='relative w-full sm:w-65'
        >
          <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            key={q} // reset the field when "Xóa bộ lọc" clears q
            name='q'
            type='search'
            defaultValue={q}
            placeholder='Lọc theo tên, slug…'
            aria-label='Lọc theo tên, slug'
            className='h-8 pl-9'
          />
        </form>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant='outline'
              className='border-dashed'
            >
              <CirclePlus />
              Trạng thái
              {st.length > 0 && (
                <Badge
                  variant='secondary'
                  className='rounded-sm px-1 font-normal'
                >
                  {st.length}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align='end'
            className='w-48'
          >
            {(['PUBLISHED', 'DRAFT', 'HIDDEN'] as Status[]).map((s) => (
              <DropdownMenuCheckboxItem
                key={s}
                checked={st.includes(s)}
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={(on) =>
                  go({ st: on ? [...st, s] : st.filter((x) => x !== s), page: 1 })
                }
              >
                <StatusIcon status={s} />
                {STATUS_LABEL[s]}
              </DropdownMenuCheckboxItem>
            ))}
            {st.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className='justify-center'
                  onSelect={() => go({ st: [], page: 1 })}
                >
                  Bỏ lọc
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {view === 'list' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline'>
                <Columns3 />
                Cột
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align='end'
              className='w-44'
            >
              <DropdownMenuLabel>Hiện cột</DropdownMenuLabel>
              {(Object.keys(COLUMNS) as Column[]).map((c) => (
                <DropdownMenuCheckboxItem
                  key={c}
                  checked={show(c)}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={() => toggleColumn(c)}
                >
                  {COLUMNS[c]}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <ToggleGroup
          type='single'
          variant='outline'
          value={view}
          onValueChange={(v) => v && go({ view: v as Query['view'], page: 1 })}
          aria-label='Kiểu hiển thị'
        >
          <ToggleGroupItem
            value='list'
            aria-label='Bảng'
          >
            <List />
          </ToggleGroupItem>
          <ToggleGroupItem
            value='grid'
            aria-label='Lưới'
          >
            <LayoutGrid />
          </ToggleGroupItem>
        </ToggleGroup>
        <Button onClick={openUpload}>
          <Plus />
          Tạo hồ sơ
        </Button>
      </div>

      {selected.size > 0 && (
        <div className='flex h-11 flex-wrap items-center gap-2 rounded-lg bg-muted/70 pr-1.5 pl-3'>
          <Checkbox
            aria-label='Bỏ chọn tất cả'
            checked={pageCheck}
            onCheckedChange={() => setSelected(new Set())}
          />
          <span className='mr-auto ml-1 font-medium'>Đã chọn {selected.size} hồ sơ</span>
          <Button
            variant='outline'
            disabled={pending}
            onClick={() => setStatus([...selected], 'PUBLISHED')}
          >
            <CircleCheck />
            Xuất bản
          </Button>
          <Button
            variant='outline'
            disabled={pending}
            onClick={() => setStatus([...selected], 'HIDDEN')}
          >
            <EyeOff />
            Ẩn
          </Button>
          <Button
            variant='destructive'
            disabled={pending}
            onClick={() => setDeleting(rows.filter((r) => selected.has(r.id)))}
          >
            <Trash2 />
            Xóa
          </Button>
        </div>
      )}

      {error && (
        <p className='rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive'>
          {error.message} Đang hiển thị danh sách cũ.
        </p>
      )}

      <div
        aria-busy={isLoading}
        className={cn(isLoading && 'pointer-events-none opacity-60 transition-opacity')}
      >
        {rows.length === 0 ? (
          // 08c: filter/search found nothing
          <div className='flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center'>
            <span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
              <SearchX className='size-5' />
            </span>
            <p className='text-[1rem] font-medium'>Không tìm thấy hồ sơ phù hợp</p>
            <p className='text-muted-foreground'>
              {q ? `Không có hồ sơ nào khớp “${q}”` : 'Chưa có hồ sơ nào ở trạng thái này'}
              {tab !== 'all' && q && ` trong mục ${TAB_LABEL[tab]}`}.
            </p>
            {(filtered || tab !== 'all') && (
              <Button
                variant='outline'
                asChild
              >
                <a {...nav({ tab: 'all', q: '', st: [], page: 1 })}>Xóa bộ lọc</a>
              </Button>
            )}
          </div>
        ) : view === 'grid' ? (
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3 min-[1536px]:grid-cols-4'>
            {rows.map((r) => (
              <article
                key={r.id}
                data-selected={selected.has(r.id) || undefined}
                className='group relative overflow-hidden rounded-xl border bg-card shadow-xs transition-shadow hover:shadow-md data-selected:ring-2 data-selected:ring-primary'
              >
                <Checkbox
                  aria-label={`Chọn ${r.title}`}
                  checked={selected.has(r.id)}
                  onCheckedChange={(v) => toggle(r.id, v === true)}
                  className='absolute top-3 left-3 z-10 bg-background'
                />
                <Link
                  href={`/admin/profiles/${r.id}`}
                  className='relative flex aspect-[4/3] items-center justify-center bg-muted p-6'
                >
                  {r.hasCover ? (
                    <Image
                      src={assetUrl(r.id, 'cover', r.updatedAt)}
                      alt=''
                      width={300}
                      height={400}
                      unoptimized
                      className='h-full w-auto max-w-full rounded-sm object-contain shadow-md'
                    />
                  ) : (
                    <FileText className='size-8 text-muted-foreground' />
                  )}
                </Link>
                <div className='grid gap-2 p-4'>
                  <div className='flex items-start gap-2'>
                    <Link
                      href={`/admin/profiles/${r.id}`}
                      className='min-w-0 flex-1 truncate text-[0.9375rem] font-medium hover:underline'
                    >
                      {r.title}
                    </Link>
                    <span className='-mt-1 -mr-2'>{menu(r)}</span>
                  </div>
                  <p className='text-[0.8125rem] text-muted-foreground'>
                    {r.pageCount} trang ·{' '}
                    {r.viewCount ? `${numFmt.format(r.viewCount)} lượt xem` : 'chưa có lượt xem'} ·{' '}
                    {dateFmt.format(new Date(r.updatedAt))}
                  </p>
                  <div className='flex flex-wrap gap-1.5'>
                    <StatusBadge status={r.status} />
                    {r.hasPassword && <PasswordBadge />}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <>
            {/* Figma 10: phones get compact rows instead of the table */}
            <ul className='divide-y rounded-lg border md:hidden'>
              {rows.map((r) => (
                <li
                  key={r.id}
                  className='flex items-center gap-3 p-3'
                >
                  <Thumb row={r} />
                  <Link
                    href={`/admin/profiles/${r.id}`}
                    className='min-w-0 flex-1'
                  >
                    <p className='truncate font-medium'>{r.title}</p>
                    <p className='mt-1 flex items-center gap-2 text-[0.75rem] text-muted-foreground'>
                      <StatusBadge status={r.status} />
                      <span className='truncate'>
                        {r.viewCount ? `${numFmt.format(r.viewCount)} lượt` : 'chưa có lượt'} ·{' '}
                        {dateFmt.format(new Date(r.updatedAt)).slice(0, 5)}
                      </span>
                    </p>
                  </Link>
                  {menu(r)}
                </li>
              ))}
            </ul>
            <div className='hidden overflow-hidden rounded-lg border md:block'>
              <Table className='table-fixed'>
                <TableHeader className='bg-muted/60'>
                  <TableRow>
                    <TableHead className='w-10 pl-2'>
                      <Checkbox
                        aria-label='Chọn tất cả trên trang'
                        checked={pageCheck}
                        onCheckedChange={checkAll}
                      />
                    </TableHead>
                    <SortHead
                      label='Hồ sơ'
                      column='title'
                      {...{ sort, dir, nav }}
                    />
                    {show('status') && <TableHead className='w-37.5'>Trạng thái</TableHead>}
                    {show('views') && (
                      <SortHead
                        label='Lượt xem'
                        column='views'
                        className='w-27.5'
                        align='right'
                        {...{ sort, dir, nav }}
                      />
                    )}
                    {show('pages') && <TableHead className='w-18'>Trang</TableHead>}
                    {show('updated') && (
                      <SortHead
                        label='Cập nhật'
                        column='updated'
                        className='w-37.5'
                        {...{ sort, dir, nav }}
                      />
                    )}
                    {show('share') && <TableHead className='w-24'>Chia sẻ</TableHead>}
                    <TableHead className='w-13'>
                      <span className='sr-only'>Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.id}
                      data-state={selected.has(r.id) ? 'selected' : undefined}
                      className='h-15'
                    >
                      <TableCell className='pl-2'>
                        <Checkbox
                          aria-label={`Chọn ${r.title}`}
                          checked={selected.has(r.id)}
                          onCheckedChange={(v) => toggle(r.id, v === true)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className='flex items-center gap-3'>
                          <Thumb row={r} />
                          <div className='min-w-0 flex-1'>
                            <Link
                              href={`/admin/profiles/${r.id}`}
                              className='block truncate font-medium hover:underline'
                            >
                              {r.title}
                            </Link>
                            <p className='truncate text-[0.75rem] text-muted-foreground'>
                              {displayUrl(r.slug)}
                            </p>
                          </div>
                          {r.hasPassword && <PasswordBadge />}
                        </div>
                      </TableCell>
                      {show('status') && (
                        <TableCell>
                          <StatusBadge status={r.status} />
                        </TableCell>
                      )}
                      {show('views') && (
                        <TableCell className='text-right tabular-nums'>
                          {r.status === 'DRAFT' && r.viewCount === 0
                            ? '—'
                            : numFmt.format(r.viewCount)}
                        </TableCell>
                      )}
                      {show('pages') && (
                        <TableCell className='text-muted-foreground tabular-nums'>
                          {r.pageCount}
                        </TableCell>
                      )}
                      {show('updated') && (
                        <TableCell>
                          <p className='tabular-nums'>{dateFmt.format(new Date(r.updatedAt))}</p>
                          {r.updatedByName && (
                            <p className='truncate text-[0.75rem] text-muted-foreground'>
                              bởi {r.updatedByName}
                            </p>
                          )}
                        </TableCell>
                      )}
                      {show('share') && (
                        <TableCell>
                          <div className='flex gap-2'>
                            <IconAction
                              label='Sao chép link'
                              onClick={() => copyLink(r.slug)}
                            >
                              <Copy />
                            </IconAction>
                            <IconAction
                              label='Mã QR'
                              href={`/admin/profiles/${r.id}#share`}
                            >
                              <QrCode />
                            </IconAction>
                          </div>
                        </TableCell>
                      )}
                      <TableCell>{menu(r)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {rows.length > 0 && (
        <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-3'>
          <p className='text-muted-foreground'>
            {selected.size > 0
              ? `Đã chọn ${selected.size} / ${total} hàng.`
              : `Hiển thị ${(page - 1) * size + 1}–${(page - 1) * size + rows.length} trên ${total} hồ sơ.`}
          </p>
          <div className='flex flex-wrap items-center gap-6'>
            <div className='flex items-center gap-2'>
              <span className='font-medium'>Số hàng mỗi trang</span>
              <Select
                value={String(size)}
                onValueChange={(v) => go({ size: Number(v) as Query['size'], page: 1 })}
              >
                <SelectTrigger
                  className='w-15'
                  aria-label='Số hàng mỗi trang'
                >
                  {/* explicit text: the value shows before hydration too */}
                  <SelectValue>{size}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((s) => (
                    <SelectItem
                      key={s}
                      value={String(s)}
                    >
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span className='font-medium tabular-nums'>
              Trang {page} / {pages}
            </span>
            <div className='flex gap-2'>
              <PageLink
                label='Trang đầu'
                {...nav({ page: 1 })}
                disabled={page === 1}
              >
                <ChevronsLeft />
              </PageLink>
              <PageLink
                label='Trang trước'
                {...nav({ page: page - 1 })}
                disabled={page === 1}
              >
                <ChevronLeft />
              </PageLink>
              <PageLink
                label='Trang sau'
                {...nav({ page: page + 1 })}
                disabled={page === pages}
              >
                <ChevronRight />
              </PageLink>
              <PageLink
                label='Trang cuối'
                {...nav({ page: pages })}
                disabled={page === pages}
              >
                <ChevronsRight />
              </PageLink>
            </div>
          </div>
        </div>
      )}

      <DeleteDialog
        rows={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={(withFiles) => {
          const ids = deleting?.map((r) => r.id) ?? []
          setDeleting(null)
          run(
            () => deleteProfilesAction(ids, withFiles),
            ids.length > 1 ? `Đã xóa ${ids.length} hồ sơ` : 'Đã xóa hồ sơ',
          )
        }}
      />
    </Page>
  )
}

function Page({ children, onUpload }: { children: React.ReactNode; onUpload: () => void }) {
  return (
    <div className='flex flex-1 flex-col gap-4 p-4 lg:p-6'>
      <div className='flex items-center justify-between gap-4'>
        <div>
          <h2 className='text-[1.5rem] leading-8 font-semibold tracking-tight'>Hồ sơ</h2>
          <p className='mt-1 text-muted-foreground'>Quản lý các hồ sơ sách lật của Bateco.</p>
        </div>
        <Button
          variant='outline'
          size='lg'
          onClick={onUpload}
        >
          <Upload />
          Tải PDF lên
        </Button>
      </div>
      {children}
    </div>
  )
}

function Thumb({ row }: { row: ProfileRow }) {
  return (
    <span className='relative flex h-10 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[0.1875rem] border bg-muted'>
      {row.hasCover ? (
        <Image
          src={assetUrl(row.id, 'cover', row.updatedAt)}
          alt=''
          fill
          sizes='28px'
          unoptimized
          className='object-cover object-top'
        />
      ) : (
        <FileText className='size-3.5 text-muted-foreground' />
      )}
    </span>
  )
}

function StatusIcon({ status }: { status: Status }) {
  if (status === 'PUBLISHED') return <CircleCheck className='text-emerald-600' />
  if (status === 'HIDDEN') return <EyeOff className='text-amber-600' />
  return <Loader className='text-muted-foreground' />
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge
      variant='outline'
      className='h-5.5 gap-1 px-2 font-medium'
    >
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
    </Badge>
  )
}

function PasswordBadge() {
  return (
    <Badge
      variant='secondary'
      className='shrink-0 gap-1'
    >
      <LockKeyhole />
      Mật khẩu
    </Badge>
  )
}

function SortHead({
  label,
  column,
  align,
  className,
  sort,
  dir,
  nav,
}: {
  label: string
  column: Sort
  align?: 'right'
  className?: string
  sort: Sort
  dir: Dir
  nav: (p: Partial<Query>) => { href: string; onClick: (e: React.MouseEvent) => void }
}) {
  const active = sort === column
  const next: Dir = active ? (dir === 'asc' ? 'desc' : 'asc') : column === 'title' ? 'asc' : 'desc'
  const Icon = !active ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead
      className={cn(align === 'right' && 'text-right', className)}
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <Button
        variant='ghost'
        asChild
        className={cn('-ml-2 h-8 px-2', align === 'right' && '-mr-2 ml-0')}
      >
        <a {...nav({ sort: column, dir: next, page: 1 })}>
          {label}
          <Icon className='size-3.5' />
        </a>
      </Button>
    </TableHead>
  )
}

function IconAction({
  label,
  children,
  href,
  onClick,
}: {
  label: string
  children: React.ReactNode
  href?: string
  onClick?: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='size-8 text-muted-foreground hover:text-foreground'
          aria-label={label}
          onClick={onClick}
          asChild={!!href}
        >
          {href ? <Link href={href}>{children}</Link> : children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function RowMenu({
  row,
  onCopy,
  onStatus,
  onDelete,
}: {
  row: ProfileRow
  onCopy: () => void
  onStatus: (s: Status) => void
  onDelete: () => void
}) {
  const router = useRouter()
  const view = () => window.open(publicPath(row.slug), '_blank', 'noopener')
  const edit = () => router.push(`/admin/profiles/${row.id}`)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='size-8 data-[state=open]:bg-muted'
          aria-label={`Thao tác cho ${row.title}`}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        className='w-55'
        // shortcuts shown in the menu (Figma 04) work while it is open
        onKeyDown={(e) => {
          const mod = e.metaKey || e.ctrlKey
          const key = e.key.toLowerCase()
          const action =
            mod && key === 'o'
              ? view
              : mod && key === 'e'
                ? edit
                : key === 'backspace' || key === 'delete'
                  ? onDelete
                  : null
          if (!action) return
          e.preventDefault()
          action()
        }}
      >
        <DropdownMenuLabel>Thao tác</DropdownMenuLabel>
        <DropdownMenuItem onSelect={view}>
          <Eye />
          Xem hồ sơ
          <DropdownMenuShortcut>⌘O</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={edit}>
          <Pencil />
          Chỉnh sửa
          <DropdownMenuShortcut>⌘E</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCopy}>
          <Copy />
          Sao chép link
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/admin/profiles/${row.id}#share`}>
            <QrCode />
            Mã QR
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`${assetUrl(row.id, 'pdf')}?download`}>
            <Download />
            Tải PDF gốc
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {row.status === 'PUBLISHED' ? (
          <DropdownMenuItem onSelect={() => onStatus('HIDDEN')}>
            <EyeOff />
            Ẩn hồ sơ
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onStatus('PUBLISHED')}>
            {row.status === 'HIDDEN' ? <Eye /> : <CircleCheck />}
            {row.status === 'HIDDEN' ? 'Hiện lại hồ sơ' : 'Xuất bản'}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href={`/admin/stats?profile=${row.id}`}>
            <ChartColumn />
            Thống kê
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant='destructive'
          onSelect={onDelete}
        >
          <Trash2 />
          Xóa
          <DropdownMenuShortcut>⌫</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function PageLink({
  label,
  href,
  onClick,
  disabled,
  children,
}: {
  label: string
  href: string
  onClick: (e: React.MouseEvent) => void
  disabled: boolean
  children: React.ReactNode
}) {
  return (
    <Button
      variant='outline'
      size='icon'
      className='size-8'
      disabled={disabled}
      asChild={!disabled}
      aria-label={label}
    >
      {disabled ? (
        children
      ) : (
        <a
          href={href}
          onClick={onClick}
        >
          {children}
        </a>
      )}
    </Button>
  )
}

const CONFIRM_WORD = 'XÓA'

function DeleteDialog({
  rows,
  onClose,
  onConfirm,
}: {
  rows: ProfileRow[] | null
  onClose: () => void
  onConfirm: (deleteFiles: boolean) => void
}) {
  const [typed, setTyped] = useState('')
  const [withFiles, setWithFiles] = useState(false)
  const one = rows?.length === 1 ? rows[0] : null
  const reset = () => {
    setTyped('')
    setWithFiles(false)
  }

  return (
    <AlertDialog
      open={!!rows}
      onOpenChange={(o) => {
        if (!o) {
          onClose()
          reset()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {one ? `Xóa hồ sơ “${one.title}”?` : `Xóa ${rows?.length ?? 0} hồ sơ?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {one
              ? `Liên kết ${displayUrl(one.slug)} và mã QR`
              : 'Liên kết và mã QR của các hồ sơ này'}{' '}
            đã in sẽ ngừng hoạt động ngay. Thao tác này không hoàn tác được.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className='flex items-center gap-2'>
          <Checkbox
            id='delete-files'
            checked={withFiles}
            onCheckedChange={(v) => setWithFiles(v === true)}
          />
          <Label
            htmlFor='delete-files'
            className='font-normal'
          >
            Xóa luôn tệp PDF gốc khỏi Thư viện file
          </Label>
        </div>
        <div className='grid gap-2'>
          <p
            id='delete-confirm-label'
            className='flex flex-wrap items-center gap-1.5 font-medium'
          >
            Nhập
            <CopyWord word={CONFIRM_WORD} />
            để xác nhận
          </p>
          <Input
            id='delete-confirm'
            aria-labelledby='delete-confirm-label'
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete='off'
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <Button
            variant='destructive'
            disabled={typed.trim().toUpperCase() !== CONFIRM_WORD}
            onClick={() => {
              onConfirm(withFiles)
              reset()
            }}
          >
            <Trash2 />
            {one ? 'Xóa hồ sơ' : 'Xóa các hồ sơ'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** The word to type, as a small chip that copies itself (Cloudflare-style delete confirm). */
function CopyWord({ word }: { word: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type='button'
      onClick={async () => {
        await navigator.clipboard.writeText(word)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      aria-label={`Sao chép “${word}”`}
      className='inline-flex h-6 items-center gap-1 rounded-md border border-dashed bg-muted/50 px-1.5 font-mono text-[0.8125rem] font-semibold text-foreground transition-colors hover:bg-muted'
    >
      {word}
      {copied ? (
        <Check className='size-3.5 text-emerald-600' />
      ) : (
        <Copy className='size-3.5 text-muted-foreground' />
      )}
    </button>
  )
}
