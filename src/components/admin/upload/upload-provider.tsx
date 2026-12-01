'use client'

import {
  Check,
  CircleAlert,
  CircleCheck,
  CloudUpload,
  ExternalLink,
  FileText,
  LoaderCircle,
  RotateCw,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

import {
  inspectPdf,
  PdfPasswordError,
  uploadCover,
  uploadObject,
  uploadPages,
} from '@/components/admin/upload/inspect-pdf'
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
import { Progress } from '@/components/ui/progress'
import { revalidateAdmin } from '@/lib/admin/fetcher'
import { formatBytes, MAX_PDF_BYTES } from '@/lib/admin/profile'
import { createProfileAction } from '@/lib/admin/profile-actions'
import { cn } from '@/lib/utils'

type Step = 'queued' | 'reading' | 'uploading' | 'creating' | 'done' | 'error'
type Item = {
  id: string
  file: File
  step: Step
  progress: number
  pageCount?: number
  error?: string
  profile?: { id: string; title: string }
}

const UploadContext = createContext<{ open: () => void } | null>(null)

export function useUpload() {
  const ctx = useContext(UploadContext)
  if (!ctx) throw new Error('useUpload must be used inside <UploadProvider>')
  return ctx
}

const fileTitle = (name: string) =>
  name
    .replace(/\.pdf$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()

export function UploadProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const running = useRef(false)
  const aborts = useRef(new Map<string, AbortController>())
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const patch = (id: string, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)))

  const process = useCallback(
    async (item: Item) => {
      const abort = new AbortController()
      aborts.current.set(item.id, abort)
      try {
        patch(item.id, { step: 'reading', progress: 0, error: undefined })
        // reading = rendering every page once (the reader's page images)
        const info = await inspectPdf(item.file, (done, total) =>
          patch(item.id, { pageCount: total, progress: done / total }),
        )
        patch(item.id, { pageCount: info.pageCount, step: 'uploading', progress: 0 })

        const pdf = await uploadObject(
          item.file,
          'pdf',
          (f) => patch(item.id, { progress: f }),
          abort.signal,
          { name: item.file.name, pages: info.pageCount },
        )
        const cover = info.cover && (await uploadCover(info.cover, item.file.name, abort.signal))
        await uploadPages(pdf.key, info, undefined, abort.signal)

        patch(item.id, { step: 'creating', progress: 1 })
        const profile = await createProfileAction({
          title: info.title || fileTitle(item.file.name),
          pdfKey: pdf.key,
          pdfName: item.file.name,
          pdfSize: pdf.size,
          pageCount: info.pageCount,
          coverKey: cover?.key ?? null,
        })
        patch(item.id, { step: 'done', profile })
        void revalidateAdmin()
        router.refresh() // sidebar count
      } catch (error) {
        if ((error as Error).name === 'AbortError') return
        patch(item.id, {
          step: 'error',
          error:
            error instanceof PdfPasswordError
              ? 'Không đọc được: PDF được bảo vệ bằng mật khẩu. Gỡ mật khẩu rồi tải lại.'
              : (error as Error).message || 'Không xử lý được tệp này.',
        })
      } finally {
        aborts.current.delete(item.id)
      }
    },
    [router],
  )

  // one file at a time: each PDF is read fully into memory twice (pdf.js + upload body)
  useEffect(() => {
    const next = items.find((it) => it.step === 'queued')
    if (!next || running.current) return
    running.current = true
    void process(next).finally(() => {
      running.current = false
      setItems((l) => [...l]) // wake the effect for the next queued file
    })
  }, [items, process])

  const add = (list: FileList | File[]) => {
    const next = [...list].map<Item>((file) => {
      const id = crypto.randomUUID()
      if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name))
        return { id, file, step: 'error', progress: 0, error: 'Chỉ nhận tệp PDF.' }
      if (file.size > MAX_PDF_BYTES)
        return { id, file, step: 'error', progress: 0, error: 'PDF vượt quá 200 MB.' }
      return { id, file, step: 'queued', progress: 0 }
    })
    setItems((l) => [...l, ...next])
  }

  const remove = (id: string) => {
    aborts.current.get(id)?.abort()
    setItems((l) => l.filter((it) => it.id !== id))
  }

  const finished = items.filter((it) => it.step === 'done').length
  const failed = items.filter((it) => it.step === 'error').length
  const pending = items.filter((it) => PENDING.includes(it.step)).length
  // the background dock: whenever the dialog is closed and the list isn't empty
  const docked = !open && items.length > 0

  // closing the tab or reloading kills the upload (moving between admin pages doesn't)
  useEffect(() => {
    if (!pending) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending])

  // lift the bottom-right toasts above the dock so the two never overlap
  useEffect(() => {
    if (!docked) return
    document.documentElement.dataset.uploadDock = ''
    return () => void delete document.documentElement.dataset.uploadDock
  }, [docked])

  return (
    <UploadContext.Provider value={{ open: () => setOpen(true) }}>
      {children}
      <Dialog
        open={open}
        onOpenChange={setOpen}
      >
        <DialogContent className='gap-4 sm:max-w-160'>
          <DialogHeader>
            <DialogTitle>Tải PDF lên</DialogTitle>
            <DialogDescription>
              Kéo thả PDF hồ sơ vào đây. Mỗi PDF sẽ tạo một hồ sơ ở trạng thái Bản nháp.
            </DialogDescription>
          </DialogHeader>

          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              add(e.dataTransfer.files)
            }}
            className={cn(
              'flex flex-col items-center gap-3 rounded-lg border border-dashed border-primary/60 bg-primary/4 px-6 py-7 text-center transition-colors',
              dragging && 'border-primary bg-primary/10',
            )}
          >
            <span className='flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary'>
              <CloudUpload className='size-5' />
            </span>
            <p className='font-medium'>Thả tệp vào đây để tải lên</p>
            <div className='flex items-center gap-2 text-muted-foreground'>
              hoặc
              <Button
                variant='outline'
                onClick={() => inputRef.current?.click()}
              >
                Chọn tệp từ máy
              </Button>
            </div>
            <p className='text-[0.75rem] text-muted-foreground'>PDF tối đa 200 MB</p>
            <input
              ref={inputRef}
              type='file'
              accept='application/pdf,.pdf'
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) add(e.target.files)
                e.target.value = ''
              }}
            />
          </div>

          {items.length > 0 && (
            <ul className='flex max-h-[40dvh] flex-col gap-2 overflow-y-auto'>
              {items.map((it) => (
                <UploadRow
                  key={it.id}
                  item={it}
                  onRemove={() => remove(it.id)}
                  onRetry={() => patch(it.id, { step: 'queued', error: undefined })}
                  onOpen={() => setOpen(false)}
                />
              ))}
            </ul>
          )}

          <DialogFooter className='items-center sm:justify-between'>
            <p className='text-muted-foreground'>
              {items.length > 0 &&
                `${finished}/${items.length} tệp hoàn tất${failed ? ` · ${failed} lỗi` : ''}`}
            </p>
            <div className='flex gap-2'>
              <Button
                variant='outline'
                size='lg'
                onClick={() => setOpen(false)}
              >
                Ẩn xuống nền
              </Button>
              <Button
                size='lg'
                onClick={() => {
                  setItems((l) => l.filter((it) => it.step !== 'done'))
                  setOpen(false)
                }}
              >
                Xong
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {docked && (
        <UploadDock
          items={items}
          pending={pending}
          finished={finished}
          failed={failed}
          onOpen={() => setOpen(true)}
          onClear={() => setItems((l) => l.filter((it) => PENDING.includes(it.step)))}
        />
      )}
    </UploadContext.Provider>
  )
}

const PENDING: Step[] = ['queued', 'reading', 'uploading', 'creating']

/** "Ẩn xuống nền": a small card in the corner that keeps showing the upload, click to reopen. */
function UploadDock({
  items,
  pending,
  finished,
  failed,
  onOpen,
  onClear,
}: {
  items: Item[]
  pending: number
  finished: number
  failed: number
  onOpen: () => void
  onClear: () => void
}) {
  const current = items.find((it) => it.step !== 'queued' && PENDING.includes(it.step))
  const step = STEPS.find((s) => s.step === current?.step)
  const measured = current?.step === 'reading' || current?.step === 'uploading'
  const done = finished + failed
  const title = pending
    ? `Đang tải ${Math.min(done + 1, items.length)}/${items.length} tệp`
    : failed && !finished
      ? `${failed} tệp bị lỗi`
      : failed
        ? `Xong ${finished}/${items.length} tệp · ${failed} lỗi`
        : `Đã tải xong ${finished} tệp`
  return (
    <div
      role='status'
      aria-live='polite'
      className='fixed right-3 bottom-24 left-3 z-40 animate-in duration-300 fade-in slide-in-from-bottom-4 md:right-5 md:bottom-5 md:left-auto md:w-88'
    >
      <div className='overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-[0_16px_40px_-12px_rgb(15_42_74/0.3)]'>
        <div className='flex items-center gap-3 p-3 pr-2'>
          <button
            type='button'
            onClick={onOpen}
            className='flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring'
            aria-label='Mở cửa sổ tải lên'
          >
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4.5',
                pending
                  ? 'bg-primary/10 text-primary'
                  : failed
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-emerald-500/12 text-emerald-600',
              )}
            >
              {pending ? (
                <LoaderCircle className='animate-spin' />
              ) : failed ? (
                <CircleAlert />
              ) : (
                <CircleCheck />
              )}
            </span>
            <span className='grid min-w-0 flex-1 gap-0.5'>
              <span className='truncate font-medium'>{title}</span>
              <span className='truncate text-[0.75rem] text-muted-foreground'>
                {current
                  ? `${current.file.name} · ${step?.label ?? 'Đang chờ'}${measured ? ` ${Math.round(current.progress * 100)}%` : ''}`
                  : 'Bấm để xem chi tiết'}
              </span>
            </span>
          </button>
          {!pending && (
            <Button
              variant='ghost'
              size='icon'
              aria-label='Đóng'
              className='size-8 shrink-0 text-muted-foreground'
              onClick={onClear}
            >
              <X />
            </Button>
          )}
        </div>
        {pending > 0 && (
          <Progress
            value={measured ? Math.max(4, (current?.progress ?? 0) * 100) : 100}
            className={cn('h-1 rounded-none', !measured && 'animate-pulse')}
          />
        )}
      </div>
    </div>
  )
}

const STEPS: { step: Step; label: string }[] = [
  { step: 'reading', label: 'Đọc PDF & tạo trang' },
  { step: 'uploading', label: 'Tải lên' },
  { step: 'creating', label: 'Tạo hồ sơ' },
]

function UploadRow({
  item,
  onRemove,
  onRetry,
  onOpen,
}: {
  item: Item
  onRemove: () => void
  onRetry: () => void
  onOpen: () => void
}) {
  const active = STEPS.findIndex((s) => s.step === item.step)
  // a wrong type / oversize file fails the same way again: no retry for those
  const retryable =
    item.step === 'error' && item.file.type === 'application/pdf' && item.file.size <= MAX_PDF_BYTES
  const meta = [formatBytes(item.file.size), item.pageCount ? `${item.pageCount} trang` : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <li
      className={cn(
        'flex gap-3 rounded-lg border p-3',
        item.step === 'error' && 'border-destructive/50 bg-destructive/5',
      )}
    >
      <span className='flex size-9 shrink-0 items-center justify-center rounded-md bg-muted'>
        <FileText className='size-4 text-muted-foreground' />
      </span>
      <div className='flex min-w-0 flex-1 flex-col gap-1.5'>
        <div className='flex items-baseline justify-between gap-3'>
          <p className='truncate font-medium'>{item.file.name}</p>
          <span className='shrink-0 text-[0.75rem] text-muted-foreground'>{meta}</span>
        </div>

        {item.step === 'error' && <p className='text-[0.8125rem] text-destructive'>{item.error}</p>}
        {item.step === 'done' && item.profile && (
          <div className='flex flex-wrap items-center gap-2 text-[0.8125rem] text-muted-foreground'>
            <Badge
              variant='outline'
              className='gap-1'
            >
              <CircleCheck className='text-emerald-600' />
              Sẵn sàng
            </Badge>
            <span className='truncate'>Đã tạo hồ sơ nháp “{item.profile.title}”</span>
          </div>
        )}
        {item.step === 'queued' && (
          <p className='text-[0.8125rem] text-muted-foreground'>Đang chờ…</p>
        )}
        {active >= 0 && (
          <>
            <Progress
              value={
                item.step === 'uploading' || item.step === 'reading'
                  ? Math.max(4, item.progress * 100)
                  : 100
              }
            />
            <p className='flex flex-wrap items-center gap-x-2 text-[0.75rem] text-muted-foreground'>
              {STEPS.map((s, i) => (
                <span
                  key={s.step}
                  className={cn(
                    'inline-flex items-center gap-1',
                    i === active && 'text-foreground',
                  )}
                >
                  {i < active ? (
                    <Check className='size-3' />
                  ) : i === active ? (
                    <LoaderCircle className='size-3 animate-spin' />
                  ) : (
                    <span className='size-1.5 rounded-full border border-current' />
                  )}
                  {s.label}
                  {(s.step === 'uploading' || s.step === 'reading') &&
                    i === active &&
                    ` ${Math.round(item.progress * 100)}%`}
                </span>
              ))}
            </p>
          </>
        )}
      </div>
      <div className='flex shrink-0 items-start gap-1'>
        {item.step === 'done' && item.profile && (
          <Button
            variant='ghost'
            asChild
          >
            <Link
              href={`/admin/profiles/${item.profile.id}`}
              onClick={onOpen}
            >
              <ExternalLink />
              Mở bản nháp
            </Link>
          </Button>
        )}
        {retryable && (
          <Button
            variant='outline'
            onClick={onRetry}
          >
            <RotateCw />
            Thử lại
          </Button>
        )}
        {item.step !== 'done' && (
          <Button
            variant='ghost'
            size='icon'
            className='size-8'
            aria-label='Bỏ tệp này'
            onClick={onRemove}
          >
            <X />
          </Button>
        )}
      </div>
    </li>
  )
}
