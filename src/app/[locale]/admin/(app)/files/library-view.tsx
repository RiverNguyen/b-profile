'use client'

import { toast } from '@yusufceng1z/ding-react'
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Download,
  Ellipsis,
  Eye,
  FileText,
  Filter,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Files,
  FilePlus2,
  ImageIcon,
  LayoutGrid,
  Link2,
  List,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryStates } from 'nuqs'
import { useRef, useState, useTransition } from 'react'
import useSWR from 'swr'

import {
  inspectPdf,
  uploadPages,
  PdfPasswordError,
  uploadCover,
  uploadObject,
} from '@/components/admin/upload/inspect-pdf'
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
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { fetcher } from '@/lib/admin/fetcher'
import {
  createFolderAction,
  deleteFolderAction,
  moveAssetsAction,
  purgeAssetsAction,
  renameAssetAction,
  renameFolderAction,
  restoreAssetsAction,
  trashAssetsAction,
} from '@/lib/admin/library-actions'
import {
  formatBytes,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  STORAGE_QUOTA_BYTES,
} from '@/lib/admin/profile'
import { createProfileAction } from '@/lib/admin/profile-actions'
import {
  libraryHref,
  libraryParams,
  libraryUrl,
  type LibraryParams,
  type LibSort,
} from '@/lib/admin/search-params'
import type { AssetRow, LibraryData } from '@/lib/server/library-list'
import { cn } from '@/lib/utils'

export type { AssetRow }

type Query = LibraryParams

const TYPE_LABEL = { all: 'Tất cả', pdf: 'PDF', image: 'Hình ảnh' }
const SORT_LABEL: Record<LibSort, string> = {
  new: 'Mới nhất',
  old: 'Cũ nhất',
  name: 'Tên A–Z',
  size: 'Dung lượng',
}
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

const meta = (a: AssetRow) =>
  a.kind === 'pdf'
    ? `${a.pageCount ? `${a.pageCount} trang · ` : ''}${formatBytes(a.size)}`
    : `${a.width && a.height ? `${a.width}×${a.height} · ` : ''}${formatBytes(a.size)}`
const ext = (name: string) => name.match(/\.([a-z0-9]+)$/i)?.[1]?.toUpperCase() ?? ''

/** a plain click updates the URL in place; ctrl/cmd/shift-click still opens the link */
const isPlainClick = (e: React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
type Nav = { href: string; onClick: (e: React.MouseEvent) => void }

/**
 * Figma 07 · Thư viện file. Folder, filters, layout and the open file live in the URL (nuqs,
 * shallow); the files come from /api/admin/files (SWR), seeded by the server render.
 */
export function LibraryView() {
  const [query, setQuery] = useQueryStates(libraryParams, { history: 'push', scroll: false })
  const { data, error, isLoading, mutate } = useSWR<LibraryData>(libraryUrl(query), fetcher, {
    keepPreviousData: true,
  })
  const { rows = [], folders = [], counts = { all: 0, trash: 0 } } = data ?? {}
  const usage = data?.usage ?? {
    total: { bytes: 0, count: 0 },
    pdf: { bytes: 0, count: 0 },
    image: { bytes: 0, count: 0 },
    pages: { bytes: 0, count: 0 },
  }
  const router = useRouter()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pending, startTransition] = useTransition()
  const [moving, setMoving] = useState<string[] | null>(null)
  // one dialog for "Thư mục mới" and "Đổi tên"
  const [folderDialog, setFolderDialog] = useState<null | { id?: string; name: string }>(null)
  const [deletingFolder, setDeletingFolder] = useState(false)
  const [uploading, setUploading] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const inTrash = query.folder === 'trash'
  const folderId = query.folder !== 'all' && !inTrash ? query.folder : null
  const folderName = inTrash
    ? 'Thùng rác'
    : (folders.find((f) => f.id === folderId)?.name ?? 'Tất cả tệp')
  const detail = rows.find((r) => r.id === query.asset) ?? null

  const href = (p: Partial<Query>) => libraryHref({ ...query, ...p })
  const go = (p: Partial<Query>) => void setQuery(p)
  const nav = (p: Partial<Query>): Nav => ({
    href: href(p),
    onClick: (e) => {
      if (!isPlainClick(e)) return
      e.preventDefault()
      go(p)
    },
  })
  // after a write: this list, plus the server parts (sidebar storage)
  const refresh = () => {
    void mutate()
    router.refresh()
  }

  const run = (work: () => Promise<unknown>, success: string) =>
    startTransition(async () => {
      try {
        await work()
        toast.success(success)
        setSelected(new Set())
        refresh()
      } catch {
        toast.error('Không thực hiện được. Thử lại sau.')
      }
    })
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const trash = (list: string[]) => run(() => trashAssetsAction(list), 'Đã chuyển vào thùng rác')
  const restore = (list: string[]) => run(() => restoreAssetsAction(list), 'Đã khôi phục')
  const purge = (list: string[]) =>
    startTransition(async () => {
      const res = await purgeAssetsAction(list)
      if (res.blocked.length)
        toast.error(`Không xóa được ${res.blocked.length} tệp đang dùng trong hồ sơ`)
      if (res.deleted) toast.success(`Đã xóa vĩnh viễn ${res.deleted} tệp`)
      setSelected(new Set())
      refresh()
    })
  const copyLink = async (a: AssetRow) => {
    await navigator.clipboard.writeText(`${window.location.origin}/api/files/${a.id}`)
    toast.success('Đã sao chép link tệp (chỉ quản trị viên mở được)')
  }

  const uploadFiles = async (list: FileList | File[]) => {
    const picked = [...list]
    setUploading((n) => n + picked.length)
    for (const file of picked) {
      try {
        if (file.type === 'application/pdf') {
          if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name}: PDF vượt quá 200 MB.`)
          const info = await inspectPdf(file)
          const pdf = await uploadObject(file, 'pdf', undefined, undefined, {
            name: file.name,
            pages: info.pageCount,
            folder: folderId ?? undefined,
          })
          await uploadPages(pdf.key, info)
        } else if (IMAGE_TYPES.includes(file.type)) {
          if (file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name}: ảnh vượt quá 10 MB.`)
          const bmp = await createImageBitmap(file).catch(() => null)
          await uploadObject(file, 'image', undefined, undefined, {
            name: file.name,
            w: bmp?.width,
            h: bmp?.height,
            folder: folderId ?? undefined,
          })
          bmp?.close()
        } else throw new Error(`${file.name}: chỉ nhận PDF, JPG, PNG, WebP.`)
      } catch (error) {
        toast.error(
          error instanceof PdfPasswordError
            ? `${file.name}: PDF có mật khẩu, gỡ mật khẩu rồi tải lại.`
            : (error as Error).message,
        )
      } finally {
        setUploading((n) => n - 1)
      }
    }
    refresh()
  }

  const usedBytes = usage.total.bytes

  return (
    <div className='flex flex-1 flex-col gap-4 p-4 lg:p-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div>
          <h2 className='text-[1.5rem] leading-8 font-semibold tracking-tight'>Thư viện file</h2>
          <p className='mt-1 text-muted-foreground'>
            PDF và hình ảnh dùng cho các hồ sơ. Kéo thả để tải lên hoặc di chuyển.
          </p>
        </div>
        <div className='flex gap-2'>
          <Button
            variant='outline'
            size='lg'
            onClick={() => setFolderDialog({ name: '' })}
          >
            <FolderPlus />
            Thư mục mới
          </Button>
          <Button
            size='lg'
            onClick={() => inputRef.current?.click()}
          >
            <Upload />
            Tải lên
          </Button>
          <input
            ref={inputRef}
            type='file'
            multiple
            hidden
            accept='application/pdf,image/jpeg,image/png,image/webp'
            onChange={(e) => {
              if (e.target.files) void uploadFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      </div>

      <Card className='flex-row flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4 shadow-xs'>
        <div>
          <p className='font-medium'>Dung lượng</p>
          <p className='text-muted-foreground'>
            {formatBytes(usedBytes)} / {formatBytes(STORAGE_QUOTA_BYTES)}
          </p>
        </div>
        <div className='grid min-w-60 flex-1 gap-2'>
          <div className='flex h-2 overflow-hidden rounded-full bg-primary/10'>
            <span
              className='bg-primary'
              style={{ width: `${(usage.pdf.bytes / STORAGE_QUOTA_BYTES) * 100}%` }}
            />
            <span
              className='bg-emerald-500'
              style={{ width: `${(usage.image.bytes / STORAGE_QUOTA_BYTES) * 100}%` }}
            />
            <span
              className='bg-violet-500'
              style={{ width: `${(usage.pages.bytes / STORAGE_QUOTA_BYTES) * 100}%` }}
            />
          </div>
          <div className='flex flex-wrap gap-x-4 text-[0.75rem] text-muted-foreground'>
            <Legend
              color='bg-primary'
              text={`PDF · ${formatBytes(usage.pdf.bytes)}`}
            />
            <Legend
              color='bg-emerald-500'
              text={`Ảnh · ${formatBytes(usage.image.bytes)}`}
            />
            <Legend
              color='bg-violet-500'
              text={`Ảnh trang · ${formatBytes(usage.pages.bytes)}`}
            />
            <Legend
              color='bg-primary/10'
              text={`Còn trống · ${formatBytes(Math.max(0, STORAGE_QUOTA_BYTES - usedBytes))}`}
            />
          </div>
        </div>
      </Card>

      <div className='grid items-start gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] xl:has-[aside]:grid-cols-[14rem_minmax(0,1fr)_20rem]'>
        <nav
          aria-label='Thư mục'
          className='grid gap-1'
        >
          <p className='px-2 pb-1 text-[0.75rem] font-medium text-muted-foreground'>Thư mục</p>
          <FolderLink
            nav={nav({ folder: 'all', asset: null })}
            active={query.folder === 'all'}
            icon={Files}
            label='Tất cả tệp'
            count={counts.all}
          />
          {folders.map((f) => (
            <FolderLink
              key={f.id}
              nav={nav({ folder: f.id, asset: null })}
              active={query.folder === f.id}
              icon={query.folder === f.id ? FolderOpen : Folder}
              label={f.name}
              count={f.count}
            />
          ))}
          <span className='my-2 border-t' />
          <FolderLink
            nav={nav({ folder: 'trash', asset: null })}
            active={inTrash}
            icon={Trash2}
            label='Thùng rác'
            count={counts.trash}
          />
          <button
            type='button'
            onClick={() => setFolderDialog({ name: '' })}
            className='flex h-8 items-center gap-2 rounded-md px-2 text-muted-foreground hover:bg-muted hover:text-foreground'
          >
            <FolderPlus className='size-4' />
            Thư mục mới
          </button>
        </nav>

        <section
          aria-busy={isLoading}
          className={cn(
            'grid min-w-0 gap-4',
            isLoading && 'pointer-events-none opacity-60 transition-opacity',
          )}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (!inTrash && e.dataTransfer.files.length) void uploadFiles(e.dataTransfer.files)
          }}
        >
          {error && (
            <p className='rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive'>
              {error.message} Đang hiển thị danh sách cũ.
            </p>
          )}
          <div className='flex items-center gap-2'>
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <a {...nav({ folder: 'all', asset: null })}>Thư viện</a>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {query.folder !== 'all' && (
                  <>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{folderName}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            {folderId && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant='ghost'
                    size='icon'
                    className='-ml-1 size-7'
                    aria-label={`Thao tác cho thư mục ${folderName}`}
                  >
                    <Ellipsis />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='start'>
                  <DropdownMenuItem
                    onSelect={() => setFolderDialog({ id: folderId, name: folderName })}
                  >
                    <Pencil />
                    Đổi tên thư mục
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant='destructive'
                    onSelect={() => setDeletingFolder(true)}
                  >
                    <Trash2 />
                    Xóa thư mục
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className='flex flex-wrap gap-2'>
            <form
              role='search'
              className='relative min-w-48 flex-1'
              onSubmit={(e) => {
                e.preventDefault()
                go({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim(), asset: null })
              }}
            >
              <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                key={query.q}
                name='q'
                type='search'
                defaultValue={query.q}
                placeholder='Tìm trong thư mục…'
                aria-label='Tìm trong thư mục'
                className='h-9 pl-9'
              />
            </form>
            <Choice
              icon={Filter}
              label={`Loại: ${TYPE_LABEL[query.type]}`}
              value={query.type}
              options={TYPE_LABEL}
              onChange={(v) => go({ type: v as Query['type'], asset: null })}
            />
            <Choice
              icon={ArrowUpDown}
              label={SORT_LABEL[query.sort]}
              value={query.sort}
              options={SORT_LABEL}
              onChange={(v) => go({ sort: v as LibSort })}
            />
            <ToggleGroup
              type='single'
              variant='outline'
              size='lg'
              value={query.view}
              onValueChange={(v) => v && go({ view: v as Query['view'] })}
              aria-label='Kiểu hiển thị'
            >
              <ToggleGroupItem
                value='grid'
                aria-label='Lưới'
              >
                <LayoutGrid />
              </ToggleGroupItem>
              <ToggleGroupItem
                value='list'
                aria-label='Danh sách'
              >
                <List />
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {selected.size > 0 && (
            <div className='flex h-11 flex-wrap items-center gap-1 rounded-lg bg-muted/70 pr-1.5 pl-3'>
              <Checkbox
                aria-label='Bỏ chọn'
                checked={rows.every((r) => selected.has(r.id)) ? true : 'indeterminate'}
                onCheckedChange={() => setSelected(new Set())}
              />
              <span className='mr-auto ml-2 font-medium'>Đã chọn {selected.size} tệp</span>
              {inTrash ? (
                <>
                  <Button
                    variant='ghost'
                    disabled={pending}
                    onClick={() => restore([...selected])}
                  >
                    <RotateCcw />
                    Khôi phục
                  </Button>
                  <Button
                    variant='ghost'
                    className='text-destructive'
                    disabled={pending}
                    onClick={() => purge([...selected])}
                  >
                    <Trash2 />
                    Xóa vĩnh viễn
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant='ghost'
                    disabled={pending}
                    onClick={() => setMoving([...selected])}
                  >
                    <FolderInput />
                    Di chuyển
                  </Button>
                  {selected.size === 1 && (
                    <Button
                      variant='ghost'
                      asChild
                    >
                      <a href={`/api/files/${[...selected][0]}?download`}>
                        <Download />
                        Tải về
                      </a>
                    </Button>
                  )}
                  <Button
                    variant='ghost'
                    disabled={pending}
                    onClick={() => trash([...selected])}
                  >
                    <Trash2 />
                    Xóa
                  </Button>
                </>
              )}
            </div>
          )}

          {query.view === 'grid' ? (
            <div className='grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-4'>
              {rows.map((a) => (
                <article
                  key={a.id}
                  data-selected={selected.has(a.id) || query.asset === a.id || undefined}
                  className='group relative overflow-hidden rounded-lg border bg-card shadow-xs data-selected:ring-2 data-selected:ring-primary'
                >
                  <Checkbox
                    aria-label={`Chọn ${a.name}`}
                    checked={selected.has(a.id)}
                    onCheckedChange={(v) => toggle(a.id, v === true)}
                    className='absolute top-3 left-3 z-10 bg-background'
                  />
                  <Badge
                    variant='secondary'
                    className='absolute top-3 right-3 z-10 bg-background/90'
                  >
                    {ext(a.name) || a.kind.toUpperCase()}
                  </Badge>
                  <a
                    {...nav({ asset: a.id })}
                    className='flex aspect-[4/3] items-center justify-center bg-muted p-4'
                  >
                    <Thumb asset={a} />
                  </a>
                  <div className='flex items-start gap-1 p-3'>
                    <a
                      {...nav({ asset: a.id })}
                      className='min-w-0 flex-1'
                    >
                      <p className='truncate font-medium'>{a.name}</p>
                      <p className='truncate text-[0.75rem] text-muted-foreground'>{meta(a)}</p>
                    </a>
                    <AssetMenu
                      asset={a}
                      inTrash={inTrash}
                      onRename={() => go({ asset: a.id })}
                      onMove={() => setMoving([a.id])}
                      onCopy={() => copyLink(a)}
                      onTrash={() => trash([a.id])}
                      onRestore={() => restore([a.id])}
                      onPurge={() => purge([a.id])}
                    />
                  </div>
                </article>
              ))}
              {!inTrash && (
                <button
                  type='button'
                  onClick={() => inputRef.current?.click()}
                  className='flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center text-muted-foreground hover:bg-muted/50'
                >
                  {uploading > 0 ? (
                    <LoaderCircle className='size-5 animate-spin' />
                  ) : (
                    <CloudUpload className='size-5' />
                  )}
                  <span className='font-medium text-foreground'>
                    {uploading > 0 ? `Đang tải ${uploading} tệp…` : 'Thả tệp vào đây'}
                  </span>
                  <span className='text-[0.75rem]'>PDF ≤ 200 MB · ảnh ≤ 10 MB</span>
                </button>
              )}
            </div>
          ) : (
            <div className='divide-y rounded-lg border'>
              {rows.map((a) => (
                <div
                  key={a.id}
                  data-selected={query.asset === a.id || undefined}
                  className='flex items-center gap-3 px-3 py-2 data-selected:bg-muted/60'
                >
                  <Checkbox
                    aria-label={`Chọn ${a.name}`}
                    checked={selected.has(a.id)}
                    onCheckedChange={(v) => toggle(a.id, v === true)}
                  />
                  <span className='flex h-10 w-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted'>
                    <Thumb asset={a} />
                  </span>
                  <a
                    {...nav({ asset: a.id })}
                    className='min-w-0 flex-1'
                  >
                    <p className='truncate font-medium'>{a.name}</p>
                    <p className='truncate text-[0.75rem] text-muted-foreground'>
                      {meta(a)} · {dateTime.format(new Date(a.createdAt))}
                    </p>
                  </a>
                  <AssetMenu
                    asset={a}
                    inTrash={inTrash}
                    onRename={() => go({ asset: a.id })}
                    onMove={() => setMoving([a.id])}
                    onCopy={() => copyLink(a)}
                    onTrash={() => trash([a.id])}
                    onRestore={() => restore([a.id])}
                    onPurge={() => purge([a.id])}
                  />
                </div>
              ))}
            </div>
          )}

          {rows.length === 0 && (
            <p className='py-10 text-center text-muted-foreground'>
              {inTrash
                ? 'Thùng rác trống.'
                : query.q
                  ? `Không có tệp nào khớp “${query.q}”.`
                  : 'Thư mục này chưa có tệp.'}
            </p>
          )}
          <p className='text-muted-foreground'>
            {rows.length} tệp trong “{folderName}” ·{' '}
            {formatBytes(rows.reduce((n, a) => n + a.size, 0))}
          </p>
        </section>

        {detail && (
          <Details
            key={detail.id}
            asset={detail}
            folderName={folders.find((f) => f.id === detail.folderId)?.name ?? 'Không có thư mục'}
            close={nav({ asset: null })}
            onMove={() => setMoving([detail.id])}
            onTrash={() => trash([detail.id])}
            onDone={refresh}
          />
        )}
      </div>

      <MoveDialog
        ids={moving}
        folders={folders}
        onClose={() => setMoving(null)}
        onMove={(target) => {
          const list = moving ?? []
          setMoving(null)
          run(() => moveAssetsAction(list, target), 'Đã di chuyển')
        }}
      />
      <FolderDialog
        key={folderDialog?.id ?? 'new'}
        value={folderDialog}
        onClose={() => setFolderDialog(null)}
        onSubmit={(name) =>
          startTransition(async () => {
            const editing = folderDialog?.id
            try {
              if (editing) await renameFolderAction(editing, name)
              const id = editing ?? (await createFolderAction(name))
              setFolderDialog(null)
              toast.success(editing ? 'Đã đổi tên thư mục' : 'Đã tạo thư mục')
              if (editing) refresh()
              else go({ folder: id, asset: null })
            } catch {
              toast.error('Không lưu được thư mục.')
            }
          })
        }
      />
      <AlertDialog
        open={deletingFolder}
        onOpenChange={setDeletingFolder}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa thư mục “{folderName}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Các tệp trong thư mục vẫn được giữ và chuyển về “Tất cả tệp”.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <Button
              variant='destructive'
              onClick={() => {
                setDeletingFolder(false)
                if (folderId)
                  run(async () => {
                    await deleteFolderAction(folderId)
                    go({ folder: 'all', asset: null })
                  }, 'Đã xóa thư mục')
              }}
            >
              <Trash2 />
              Xóa thư mục
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <span className='flex items-center gap-1.5'>
      <span className={`size-2 rounded-[2px] ${color}`} />
      {text}
    </span>
  )
}

function FolderLink({
  nav,
  active,
  icon: Icon,
  label,
  count,
}: {
  nav: Nav
  active: boolean
  icon: React.ElementType
  label: string
  count: number
}) {
  return (
    <a
      {...nav}
      aria-current={active ? 'page' : undefined}
      className='flex h-8 items-center gap-2 rounded-md px-2 hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium'
    >
      <Icon className='size-4 shrink-0' />
      <span className='min-w-0 flex-1 truncate'>{label}</span>
      <span className='text-[0.75rem] text-muted-foreground tabular-nums'>{count}</span>
    </a>
  )
}

function Choice({
  icon: Icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: React.ElementType
  label: string
  value: string
  options: Record<string, string>
  onChange: (v: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='outline'
          size='lg'
        >
          <Icon />
          {label}
          <ChevronDown className='text-muted-foreground' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={onChange}
        >
          {Object.entries(options).map(([k, v]) => (
            <DropdownMenuRadioItem
              key={k}
              value={k}
            >
              {v}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Thumb({ asset }: { asset: AssetRow }) {
  if (asset.thumb)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- private admin asset
      <img
        src={asset.thumb}
        alt=''
        loading='lazy'
        className='max-h-full max-w-full rounded-sm object-contain shadow-sm'
      />
    )
  const Icon = asset.kind === 'pdf' ? FileText : ImageIcon
  return <Icon className='size-7 text-muted-foreground' />
}

function AssetMenu({
  asset,
  inTrash,
  onRename,
  onMove,
  onCopy,
  onTrash,
  onRestore,
  onPurge,
}: {
  asset: AssetRow
  inTrash: boolean
  onRename: () => void
  onMove: () => void
  onCopy: () => void
  onTrash: () => void
  onRestore: () => void
  onPurge: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='size-8 shrink-0'
          aria-label={`Thao tác cho ${asset.name}`}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        className='w-52'
      >
        {inTrash ? (
          <>
            <DropdownMenuItem onSelect={onRestore}>
              <RotateCcw />
              Khôi phục
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant='destructive'
              onSelect={onPurge}
            >
              <Trash2 />
              Xóa vĩnh viễn
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild>
              <a
                href={`/api/files/${asset.id}`}
                target='_blank'
                rel='noreferrer'
              >
                <Eye />
                Mở xem trước
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onRename}>
              <Pencil />
              Đổi tên
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onMove}>
              <FolderInput />
              Di chuyển tới…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onCopy}>
              <Link2 />
              Sao chép link tệp
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`/api/files/${asset.id}?download`}>
                <Download />
                Tải về
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant='destructive'
              onSelect={onTrash}
            >
              <Trash2 />
              Xóa
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Details({
  asset,
  folderName,
  close,
  onMove,
  onTrash,
  onDone,
}: {
  asset: AssetRow
  folderName: string
  close: Nav
  onMove: () => void
  onTrash: () => void
  onDone: () => void
}) {
  const router = useRouter()
  const extension = asset.name.match(/\.[a-z0-9]+$/i)?.[0] ?? ''
  const [base, setBase] = useState(asset.name.slice(0, asset.name.length - extension.length))
  const [busy, setBusy] = useState(false)

  const rename = async () => {
    if (!base.trim() || base + extension === asset.name) return
    try {
      await renameAssetAction(asset.id, base)
      toast.success('Đã đổi tên')
      onDone()
    } catch {
      toast.error('Không đổi được tên.')
    }
  }

  // reads the stored PDF back to render its first page as the cover, then makes a draft
  const makeProfile = async () => {
    setBusy(true)
    try {
      const blob = await (await fetch(`/api/files/${asset.id}`)).blob()
      const info = await inspectPdf(new File([blob], asset.name, { type: 'application/pdf' }))
      const cover = info.cover && (await uploadCover(info.cover, asset.name))
      // a PDF from before page images existed gets them now (same keys, so overwriting is harmless)
      await uploadPages(asset.key, info)
      const profile = await createProfileAction({
        title: info.title || asset.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' '),
        pdfKey: asset.key,
        pdfName: asset.name,
        pdfSize: asset.size,
        pageCount: info.pageCount,
        coverKey: cover?.key ?? null,
      })
      toast.success('Đã tạo hồ sơ nháp')
      router.push(`/admin/profiles/${profile.id}`)
    } catch (error) {
      toast.error(error instanceof PdfPasswordError ? 'PDF có mật khẩu.' : 'Không tạo được hồ sơ.')
      setBusy(false)
    }
  }

  return (
    <aside className='grid gap-4 rounded-xl border bg-card p-5 shadow-lg max-xl:lg:col-span-2'>
      <div className='flex items-start gap-2'>
        <div className='min-w-0 flex-1'>
          <h3 className='text-[1rem] font-semibold'>Chi tiết tệp</h3>
          <p className='truncate text-muted-foreground'>{asset.name}</p>
        </div>
        <Button
          variant='ghost'
          size='icon'
          asChild
          aria-label='Đóng'
        >
          <a {...close}>
            <X />
          </a>
        </Button>
      </div>
      <div className='flex aspect-[4/3] items-center justify-center rounded-lg bg-muted p-4'>
        <Thumb asset={asset} />
      </div>
      <dl className='grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2'>
        <dt className='text-muted-foreground'>Loại</dt>
        <dd>
          {ext(asset.name) || asset.kind.toUpperCase()}
          {asset.pageCount ? ` · ${asset.pageCount} trang` : ''}
          {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
        </dd>
        <dt className='text-muted-foreground'>Dung lượng</dt>
        <dd>{formatBytes(asset.size)}</dd>
        <dt className='text-muted-foreground'>Thư mục</dt>
        <dd>{folderName}</dd>
        <dt className='text-muted-foreground'>Tải lên</dt>
        <dd>{dateTime.format(new Date(asset.createdAt))}</dd>
        {asset.uploadedByName && (
          <>
            <dt className='text-muted-foreground'>Bởi</dt>
            <dd>{asset.uploadedByName}</dd>
          </>
        )}
        <dt className='text-muted-foreground'>Dùng trong</dt>
        <dd className='grid gap-1'>
          {asset.usedIn.length === 0 && <span className='text-muted-foreground'>Chưa dùng</span>}
          {asset.usedIn.map((p) => (
            <Link
              key={p.id}
              href={`/admin/profiles/${p.id}`}
              className='text-primary hover:underline'
            >
              {p.title}
            </Link>
          ))}
        </dd>
      </dl>
      {!asset.deleted && (
        <>
          <div className='grid gap-2 border-t pt-4'>
            <Label htmlFor='asset-name'>Tên tệp</Label>
            <div className='flex h-9 items-center rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50'>
              <input
                id='asset-name'
                value={base}
                onChange={(e) => setBase(e.target.value)}
                onBlur={rename}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                className='h-full min-w-0 flex-1 bg-transparent px-3 outline-none'
              />
              <span className='pr-3 text-muted-foreground'>{extension}</span>
            </div>
            <p className='text-[0.8125rem] text-muted-foreground'>
              Đổi tên không ảnh hưởng link hồ sơ.
            </p>
          </div>
          <div className='grid grid-cols-2 gap-2'>
            <Button
              variant='outline'
              size='lg'
              onClick={onMove}
            >
              <FolderInput />
              Di chuyển
            </Button>
            <Button
              variant='outline'
              size='lg'
              asChild
            >
              <a href={`/api/files/${asset.id}?download`}>
                <Download />
                Tải về
              </a>
            </Button>
          </div>
          {asset.kind === 'pdf' && (
            <Button
              size='lg'
              disabled={busy}
              onClick={makeProfile}
            >
              {busy ? <LoaderCircle className='animate-spin' /> : <FilePlus2 />}
              Tạo hồ sơ từ PDF này
            </Button>
          )}
          <Button
            variant='ghost'
            size='lg'
            onClick={onTrash}
          >
            <Trash2 />
            Chuyển vào thùng rác
          </Button>
        </>
      )}
    </aside>
  )
}

function MoveDialog({
  ids,
  folders,
  onClose,
  onMove,
}: {
  ids: string[] | null
  folders: { id: string; name: string }[]
  onClose: () => void
  onMove: (folderId: string | null) => void
}) {
  return (
    <Dialog
      open={!!ids}
      onOpenChange={(o) => !o && onClose()}
    >
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>Di chuyển {ids?.length ?? 0} tệp</DialogTitle>
          <DialogDescription>Chọn thư mục đích.</DialogDescription>
        </DialogHeader>
        <div className='grid max-h-72 gap-1 overflow-y-auto'>
          <button
            type='button'
            onClick={() => onMove(null)}
            className='flex h-9 items-center gap-2 rounded-md px-2 text-left hover:bg-muted'
          >
            <Files className='size-4' />
            Không có thư mục
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              type='button'
              onClick={() => onMove(f.id)}
              className='flex h-9 items-center gap-2 rounded-md px-2 text-left hover:bg-muted'
            >
              <Folder className='size-4' />
              <span className='flex-1 truncate'>{f.name}</span>
              <ChevronRight className='size-4 text-muted-foreground' />
            </button>
          ))}
          {folders.length === 0 && (
            <p className='px-2 py-3 text-muted-foreground'>
              Chưa có thư mục. Tạo bằng nút “Thư mục mới”.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function FolderDialog({
  value,
  onClose,
  onSubmit,
}: {
  value: null | { id?: string; name: string }
  onClose: () => void
  onSubmit: (name: string) => void
}) {
  const [name, setName] = useState(value?.name ?? '')
  const editing = !!value?.id
  return (
    <Dialog
      open={!!value}
      onOpenChange={(o) => !o && onClose()}
    >
      <DialogContent className='sm:max-w-sm'>
        <form
          className='grid gap-4'
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) onSubmit(name.trim())
          }}
        >
          <DialogHeader>
            <DialogTitle>{editing ? 'Đổi tên thư mục' : 'Thư mục mới'}</DialogTitle>
          </DialogHeader>
          <div className='grid gap-2'>
            <Label htmlFor='folder-name'>Tên thư mục</Label>
            <Input
              id='folder-name'
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              placeholder='Ví dụ: Catalogue'
              className='h-9'
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type='submit'
              size='lg'
              disabled={!name.trim() || name.trim() === value?.name}
            >
              {editing ? 'Lưu tên' : 'Tạo thư mục'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
