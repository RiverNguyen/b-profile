'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from '@yusufceng1z/ding-react'
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  Globe,
  ImageIcon,
  LoaderCircle,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode as QrCodeIcon,
  RefreshCw,
  ShieldCheck,
  ListOrdered,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import { useEffect, useRef, useState, useTransition } from 'react'
import { type FieldPath, type PathValue, useFieldArray, useForm, useWatch } from 'react-hook-form'

import { StatusBadge } from '@/app/[locale]/admin/(app)/profiles/profiles-view'
import { Panel } from '@/components/admin/panel'
import { PasswordInput } from '@/components/admin/password-input'
import {
  inspectPdf,
  PdfPasswordError,
  uploadCover,
  uploadObject,
  uploadPages,
} from '@/components/admin/upload/inspect-pdf'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  assetUrl,
  displayUrl,
  formatBytes,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  publicPath,
  publicUrl,
  slugify,
  type Status,
} from '@/lib/admin/profile'
import { checkSlugAction, updateProfileAction } from '@/lib/admin/profile-actions'
import { type ProfileInput, profileSchema, type TocEntry } from '@/lib/admin/schemas'
import { cn } from '@/lib/utils'

export type EditorProfile = {
  id: string
  title: string
  slug: string
  description: string
  language: string
  status: Status
  pdfKey: string
  pdfName: string
  pdfSize: number
  pageCount: number
  coverKey: string | null
  logoKey: string | null
  phone: string
  email: string
  zalo: string
  website: string
  address: string
  allowDownload: boolean
  allowIndexing: boolean
  hasPassword: boolean
  toc: TocEntry[]
  updatedByName: string
  createdAt: string
  updatedAt: string
}

type Form = ProfileInput

const fromProfile = (p: EditorProfile): Form => ({
  title: p.title,
  slug: p.slug,
  description: p.description,
  language: p.language === 'en' ? 'en' : 'vi',
  phone: p.phone,
  email: p.email,
  zalo: p.zalo,
  website: p.website,
  address: p.address,
  allowDownload: p.allowDownload,
  allowIndexing: p.allowIndexing,
  passwordEnabled: p.hasPassword,
  password: '',
  coverKey: p.coverKey,
  logoKey: p.logoKey,
  file: null,
  toc: p.toc,
})

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function ProfileEditor({ profile }: { profile: EditorProfile }) {
  const router = useRouter()
  // the page re-mounts this component (key = updatedAt) after a save, so this stays the stored state
  // same zod schema as updateProfileAction, which re-validates on the server
  const f = useForm<Form>({
    resolver: zodResolver(profileSchema(profile.hasPassword, profile.pageCount)),
    mode: 'onTouched',
    defaultValues: fromProfile(profile),
  })
  const form = useWatch({ control: f.control }) as Form
  const toc = useFieldArray({ control: f.control, name: 'toc' })
  const { errors, isDirty: dirty } = f.formState
  const [saving, startSaving] = useTransition()
  const [busy, setBusy] = useState<null | 'pdf' | 'cover' | 'logo'>(null)
  const [uploadPct, setUploadPct] = useState(0)
  // object URLs for images picked in this session (stored ones load from /api/profiles)
  const [preview, setPreview] = useState<{ cover?: string; logo?: string }>({})
  const [slugCheck, setSlugCheck] = useState<{ slug: string; ok: boolean; message: string } | null>(
    null,
  )
  const slugState = form.slug !== profile.slug && slugCheck?.slug === form.slug ? slugCheck : null

  const set = <K extends keyof Form & FieldPath<Form>>(k: K, v: PathValue<Form, K>) =>
    f.setValue(k, v, { shouldDirty: true, shouldValidate: k in errors })

  // live slug check (debounced); the server re-checks on save
  useEffect(() => {
    if (form.slug === profile.slug) return
    const slug = form.slug
    const t = setTimeout(
      () => void checkSlugAction(slug, profile.id).then((r) => setSlugCheck({ slug, ...r })),
      350,
    )
    return () => clearTimeout(t)
  }, [form.slug, profile.slug, profile.id])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const save = (publish: boolean) =>
    f.handleSubmit(
      (values) =>
        startSaving(async () => {
          const res = await updateProfileAction(profile.id, { ...values, publish })
          if (!res.ok) {
            for (const [name, message] of Object.entries(res.fieldErrors ?? {}))
              f.setError(name as FieldPath<Form>, { message }, { shouldFocus: true })
            return void toast.error(res.error ?? 'Kiểm tra lại các mục được đánh dấu đỏ.')
          }
          toast.success(publish ? 'Đã xuất bản thay đổi' : 'Đã lưu bản nháp')
          router.refresh()
        }),
      () => toast.error('Kiểm tra lại các mục được đánh dấu đỏ.'),
    )()

  const replacePdf = async (file: File) => {
    if (file.type !== 'application/pdf') return void toast.error('Chỉ nhận tệp PDF.')
    if (file.size > MAX_PDF_BYTES) return void toast.error('PDF vượt quá 200 MB.')
    setBusy('pdf')
    setUploadPct(0)
    try {
      const info = await inspectPdf(file)
      const pdf = await uploadObject(file, 'pdf', setUploadPct, undefined, {
        name: file.name,
        pages: info.pageCount,
      })
      const cover = info.cover && (await uploadCover(info.cover, file.name))
      await uploadPages(pdf.key, info)
      set('file', {
        pdfKey: pdf.key,
        pdfName: file.name,
        pdfSize: pdf.size,
        pageCount: info.pageCount,
      })
      // the cover follows page 1 of the new file
      if (cover) set('coverKey', cover.key)
      if (info.cover) setPreview((p) => ({ ...p, cover: URL.createObjectURL(info.cover!) }))
      toast.success('Đã tải PDF mới — bấm Lưu hoặc Xuất bản để áp dụng')
    } catch (error) {
      toast.error(
        error instanceof PdfPasswordError
          ? 'PDF được bảo vệ bằng mật khẩu. Gỡ mật khẩu rồi tải lại.'
          : (error as Error).message,
      )
    } finally {
      setBusy(null)
    }
  }

  const replaceImage = async (kind: 'cover' | 'logo', file: File) => {
    if (!IMAGE_TYPES.includes(file.type))
      return void toast.error('Chỉ nhận ảnh JPG, PNG hoặc WebP.')
    if (file.size > MAX_IMAGE_BYTES) return void toast.error('Ảnh vượt quá 10 MB.')
    setBusy(kind)
    try {
      const { key } = await uploadObject(file, 'image', undefined, undefined, { name: file.name })
      set(kind === 'cover' ? 'coverKey' : 'logoKey', key)
      setPreview((p) => ({ ...p, [kind]: URL.createObjectURL(file) }))
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const file = form.file ?? {
    pdfName: profile.pdfName,
    pdfSize: profile.pdfSize,
    pageCount: profile.pageCount,
  }
  const coverSrc =
    preview.cover ?? (form.coverKey ? assetUrl(profile.id, 'cover', profile.updatedAt) : null)
  const logoSrc =
    preview.logo ?? (form.logoKey ? assetUrl(profile.id, 'logo', profile.updatedAt) : null)
  const published = profile.status === 'PUBLISHED'

  return (
    <div className='flex flex-1 flex-col gap-5 p-4 lg:p-8'>
      <div className='flex flex-wrap items-end justify-between gap-x-6 gap-y-4'>
        <div className='flex min-w-0 items-center gap-4'>
          <ImageBox
            src={coverSrc}
            className='h-16 w-12 rounded-lg shadow-sm'
          />
          <div className='grid min-w-0 gap-1.5'>
            <Link
              href='/admin/profiles'
              className='flex w-fit items-center gap-1 text-[0.8125rem] text-muted-foreground hover:text-foreground'
            >
              <ArrowLeft className='size-3.5' />
              Hồ sơ
            </Link>
            <div className='flex min-w-0 flex-wrap items-center gap-2.5'>
              <h2 className='min-w-0 truncate text-[1.75rem] leading-tight font-bold tracking-tight'>
                {form.title || 'Hồ sơ chưa đặt tên'}
              </h2>
              <StatusBadge status={profile.status} />
            </div>
            {dirty ? (
              <p className='flex items-center gap-1.5 text-[0.8125rem] font-medium text-amber-700 dark:text-amber-400'>
                <span className='size-1.5 rounded-full bg-amber-500' />
                Có thay đổi chưa lưu
              </p>
            ) : (
              <p className='text-[0.8125rem] text-muted-foreground'>
                Lưu lúc {dateTime.format(new Date(profile.updatedAt))}
                {profile.updatedByName && ` bởi ${profile.updatedByName}`}
              </p>
            )}
          </div>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button
            variant='outline'
            size='lg'
            asChild
            className='rounded-full bg-card'
          >
            <a
              href={publicPath(profile.slug)}
              target='_blank'
              rel='noreferrer'
            >
              <ExternalLink />
              Xem trang
            </a>
          </Button>
          <Button
            variant='ghost'
            size='lg'
            className='rounded-full'
            disabled={!dirty || saving}
            onClick={() => {
              f.reset()
              setPreview({})
            }}
          >
            Hủy thay đổi
          </Button>
          {!published && (
            <Button
              variant='outline'
              size='lg'
              className='rounded-full bg-card'
              disabled={!dirty || saving || !!busy}
              onClick={() => save(false)}
            >
              Lưu nháp
            </Button>
          )}
          <Button
            size='lg'
            className='rounded-full px-5 shadow-[0_6px_16px_-6px_rgb(2_121_193/0.6)]'
            disabled={(published && !dirty) || saving || !!busy}
            onClick={() => save(true)}
          >
            {saving ? <LoaderCircle className='animate-spin' /> : <Upload />}
            {published ? 'Xuất bản thay đổi' : 'Xuất bản'}
          </Button>
        </div>
      </div>

      <div className='grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]'>
        <div className='grid min-w-0 gap-5 lg:grid-cols-2'>
          <Panel
            className='lg:col-span-2'
            id='noi-dung'
            icon={FileText}
            tint='sky'
            title='Thông tin chung'
            description='Tên và mô tả hiển thị ở trang xem, kết quả tìm kiếm và khi chia sẻ link.'
            contentClassName='grid gap-5'
          >
            <Field
              id='title'
              label='Tên hồ sơ'
              error={errors.title?.message}
            >
              <Input
                id='title'
                className='h-10 bg-card'
                maxLength={160}
                aria-invalid={!!errors.title}
                {...f.register('title')}
              />
            </Field>
            <Field
              id='slug'
              label='Đường dẫn (slug)'
              hint='Đổi slug sẽ làm link và mã QR cũ ngừng hoạt động.'
              error={errors.slug?.message}
            >
              <div className='flex h-10 items-center rounded-lg border bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50'>
                <span className='shrink-0 pl-3 text-muted-foreground'>
                  {displayUrl('').replace(/\/$/, '')}/
                </span>
                <input
                  id='slug'
                  value={form.slug}
                  onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                  onBlur={(e) => {
                    set('slug', slugify(e.target.value) || profile.slug)
                    void f.trigger('slug')
                  }}
                  aria-invalid={!!errors.slug}
                  className='h-full min-w-0 flex-1 bg-transparent px-1 font-medium outline-none'
                />
                {slugState && (
                  <Badge
                    variant='outline'
                    className={cn(
                      'mr-1.5 gap-1',
                      slugState.ok ? 'text-emerald-700' : 'text-destructive',
                    )}
                  >
                    {slugState.ok ? <CircleCheck /> : <CircleAlert />}
                    {slugState.ok ? 'Hợp lệ' : 'Không dùng được'}
                  </Badge>
                )}
              </div>
              {slugState && !slugState.ok && !errors.slug && (
                <p className='text-[0.8125rem] text-destructive'>{slugState.message}</p>
              )}
            </Field>
            <Field
              id='description'
              label='Mô tả ngắn'
              aside={`${form.description.length}/160`}
              error={errors.description?.message}
            >
              <Textarea
                id='description'
                maxLength={160}
                rows={3}
                aria-invalid={!!errors.description}
                {...f.register('description')}
              />
            </Field>
            <Field
              id='language'
              label='Ngôn ngữ'
            >
              <Select
                value={form.language}
                onValueChange={(v) => set('language', v as Form['language'])}
              >
                <SelectTrigger
                  id='language'
                  className='h-10 w-full max-w-60 bg-card data-[size=default]:h-10'
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    [
                      ['vi', 'VI', 'Tiếng Việt'],
                      ['en', 'EN', 'English'],
                    ] as const
                  ).map(([value, code, label]) => (
                    <SelectItem
                      key={value}
                      value={value}
                    >
                      <span className='flex h-5 min-w-7 items-center justify-center rounded-md border bg-card px-1 text-[0.6875rem] font-semibold tracking-wide text-muted-foreground'>
                        {code}
                      </span>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </Panel>
          <Panel
            id='tep'
            icon={FileUp}
            tint='rose'
            title='Tệp PDF'
            description='Thay PDF giữ nguyên link và mã QR.'
            contentClassName='grid gap-3'
          >
            <div className='flex items-start gap-3 rounded-xl border bg-muted/30 p-4'>
              <span className='flex size-11 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400'>
                <FileText className='size-5' />
              </span>
              <div className='min-w-0 flex-1'>
                <p className='font-medium break-words'>{file.pdfName}</p>
                <p className='mt-0.5 text-[0.8125rem] text-muted-foreground'>
                  {formatBytes(file.pdfSize)} · {file.pageCount} trang
                  {form.file && ' · chưa lưu'}
                </p>
              </div>
            </div>
            <div className='flex flex-wrap gap-2'>
              <FileButton
                accept='application/pdf,.pdf'
                disabled={!!busy}
                onFile={replacePdf}
              >
                {busy === 'pdf' ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
                {busy === 'pdf' ? `Đang tải ${Math.round(uploadPct * 100)}%` : 'Thay PDF'}
              </FileButton>
              {!form.file && (
                <Button
                  variant='ghost'
                  asChild
                >
                  <a href={`${assetUrl(profile.id, 'pdf')}?download`}>
                    <Download />
                    Tải về
                  </a>
                </Button>
              )}
            </div>
          </Panel>
          <Panel
            icon={ImageIcon}
            tint='violet'
            title='Ảnh bìa & logo'
            description='Hình đại diện của hồ sơ trong danh sách và khi chia sẻ link.'
            contentClassName='grid gap-5'
          >
            <div className='flex gap-4'>
              <ImageBox
                src={coverSrc}
                className='h-24 w-18'
              />
              <div className='grid content-start justify-items-start gap-1.5'>
                <p className='font-medium'>Ảnh bìa</p>
                <p className='text-[0.8125rem] text-muted-foreground'>
                  Dùng trong danh sách và khi chia sẻ link. Mặc định là trang 1.
                </p>
                <FileButton
                  accept='image/jpeg,image/png,image/webp'
                  disabled={!!busy}
                  onFile={(f) => replaceImage('cover', f)}
                >
                  {busy === 'cover' ? <LoaderCircle className='animate-spin' /> : <ImageIcon />}
                  Đổi ảnh
                </FileButton>
              </div>
            </div>
            <div className='flex gap-4'>
              <ImageBox
                src={logoSrc}
                className='size-18'
                contain
              />
              <div className='grid content-start justify-items-start gap-1.5'>
                <p className='font-medium'>Logo</p>
                <p className='text-[0.8125rem] text-muted-foreground'>
                  PNG nền trong hoặc JPG, tối đa 10 MB.
                </p>
                <div className='flex gap-1'>
                  <FileButton
                    accept='image/jpeg,image/png,image/webp'
                    disabled={!!busy}
                    onFile={(f) => replaceImage('logo', f)}
                  >
                    {busy === 'logo' ? <LoaderCircle className='animate-spin' /> : <Upload />}
                    Tải logo
                  </FileButton>
                  {form.logoKey && (
                    <Button
                      variant='ghost'
                      onClick={() => {
                        set('logoKey', null)
                        setPreview((p) => ({ ...p, logo: undefined }))
                      }}
                    >
                      <Trash2 />
                      Gỡ
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Panel>
          <Panel
            id='lien-he'
            icon={Phone}
            tint='emerald'
            title='Liên hệ'
            contentClassName='grid gap-4'
            description={
              <>Hiển thị trong menu “Liên hệ” của trang xem. Để trống mục nào thì mục đó ẩn.</>
            }
          >
            <IconField
              id='phone'
              label='Điện thoại / hotline'
              icon={<Phone />}
              {...f.register('phone')}
              error={errors.phone?.message}
              inputMode='tel'
            />
            <IconField
              id='email'
              label='Email'
              icon={<Mail />}
              {...f.register('email')}
              error={errors.email?.message}
              type='email'
            />
            <IconField
              id='zalo'
              label='Zalo (số hoặc link OA)'
              icon={<MessageCircle />}
              {...f.register('zalo')}
              error={errors.zalo?.message}
            />
            <IconField
              id='website'
              label='Website'
              icon={<Globe />}
              {...f.register('website')}
              error={errors.website?.message}
              hint={
                form.website && !/^https?:\/\//.test(form.website)
                  ? 'Thiếu https:// — sẽ tự thêm khi lưu.'
                  : undefined
              }
            />
            <div className='sm:col-span-2'>
              <IconField
                id='address'
                label='Địa chỉ (tùy chọn)'
                icon={<MapPin />}
                {...f.register('address')}
                error={errors.address?.message}
              />
            </div>
          </Panel>
          <Panel
            id='quyen-truy-cap'
            icon={ShieldCheck}
            tint='amber'
            title='Quyền truy cập & tải xuống'
            description='Ai được mở sách lật, có được tải PDF và tìm thấy trên Google hay không.'
            contentClassName='grid gap-3'
          >
            <SwitchRow
              id='password-enabled'
              title='Bảo vệ bằng mật khẩu'
              text='Người xem phải nhập mật khẩu trước khi mở sách lật.'
              checked={form.passwordEnabled}
              onChange={(v) => set('passwordEnabled', v)}
            >
              {form.passwordEnabled && (
                <div className='mt-3 grid gap-1.5'>
                  <PasswordInput
                    aria-label='Mật khẩu hồ sơ'
                    placeholder={profile.hasPassword ? 'Giữ mật khẩu hiện tại' : 'Đặt mật khẩu'}
                    autoComplete='new-password'
                    aria-invalid={!!errors.password}
                    {...f.register('password')}
                  />
                  <p
                    className={cn(
                      'text-[0.8125rem]',
                      errors.password ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {errors.password?.message ?? 'Đổi mật khẩu sẽ yêu cầu mọi người xem nhập lại.'}
                  </p>
                </div>
              )}
            </SwitchRow>
            <SwitchRow
              id='allow-download'
              title='Cho phép tải PDF'
              text='Hiện nút “Tải xuống” trên trang xem.'
              checked={form.allowDownload}
              onChange={(v) => set('allowDownload', v)}
            />
            <SwitchRow
              id='allow-indexing'
              title='Cho phép công cụ tìm kiếm'
              text='Google có thể lập chỉ mục trang này (tắt khi có mật khẩu).'
              checked={form.allowIndexing && !form.passwordEnabled}
              disabled={form.passwordEnabled}
              onChange={(v) => set('allowIndexing', v)}
            />
          </Panel>
          <Panel
            className='lg:col-span-2'
            id='muc-luc'
            icon={ListOrdered}
            tint='navy'
            title='Mục lục'
            description='Hiện trong nút "Mục lục" của trang xem. Để trống thì dùng mục lục có sẵn trong PDF (nếu có).'
            contentClassName='grid gap-3'
          >
            {toc.fields.length > 0 && (
              <div className='grid grid-cols-[5.5rem_minmax(0,1fr)_2.25rem] gap-x-2 px-0.5 text-[0.75rem] font-medium text-muted-foreground'>
                <span>Trang</span>
                <span>Tiêu đề</span>
              </div>
            )}
            {toc.fields.map((field, i) => {
              // useFieldArray validates the whole array on append: hide a new row's errors until
              // the admin has been in that field (or tried to save), like every other field (onTouched)
              const touched = f.formState.touchedFields.toc?.[i]
              const shown = f.formState.isSubmitted
              const err = {
                page: (shown || touched?.page) && errors.toc?.[i]?.page,
                title: (shown || touched?.title) && errors.toc?.[i]?.title,
              }
              return (
                <div
                  key={field.id}
                  className='grid gap-1'
                >
                  <div className='grid grid-cols-[5.5rem_minmax(0,1fr)_2.25rem] items-center gap-2'>
                    <Input
                      type='number'
                      inputMode='numeric'
                      min={1}
                      max={file.pageCount || undefined}
                      aria-label={`Số trang của mục ${i + 1}`}
                      aria-invalid={!!err.page}
                      className='h-10 bg-card tabular-nums'
                      {...f.register(`toc.${i}.page`, { valueAsNumber: true })}
                    />
                    <Input
                      aria-label={`Tiêu đề mục ${i + 1}`}
                      aria-invalid={!!err.title}
                      placeholder='Ví dụ: Thông tin chung'
                      maxLength={120}
                      className='h-10 bg-card'
                      {...f.register(`toc.${i}.title`)}
                    />
                    <Button
                      variant='ghost'
                      size='icon'
                      aria-label={`Xóa mục ${i + 1}`}
                      className='size-9 text-muted-foreground hover:text-destructive'
                      onClick={() => toc.remove(i)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  {(err.page || err.title) && (
                    <p className='text-[0.8125rem] text-destructive'>
                      {(err.page || undefined)?.message ?? (err.title || undefined)?.message}
                    </p>
                  )}
                </div>
              )
            })}
            {errors.toc?.message && (
              <p className='text-[0.8125rem] text-destructive'>{errors.toc.message}</p>
            )}
            <div className='flex flex-wrap items-center gap-3'>
              <Button
                variant='outline'
                className='rounded-full'
                disabled={toc.fields.length >= 100}
                onClick={() => {
                  const last = form.toc?.at(-1)?.page
                  toc.append(
                    { page: Math.min((Number(last) || 0) + 1, file.pageCount || 9999), title: '' },
                    { focusName: `toc.${toc.fields.length}.title` },
                  )
                }}
              >
                <Plus />
                Thêm mục
              </Button>
              {toc.fields.length === 0 && (
                <span className='text-[0.8125rem] text-muted-foreground'>
                  Chưa có mục nào. PDF {file.pageCount} trang.
                </span>
              )}
            </div>
          </Panel>
        </div>

        {/* preview and share stay in view while the form scrolls */}
        <div className='flex flex-col gap-5 xl:sticky xl:top-18'>
          <Panel
            icon={Eye}
            tint='navy'
            title='Xem trước'
            description='Ảnh bìa hiện tại. Mở trang xem để thử sách lật.'
            contentClassName='grid gap-3'
          >
            <div className='flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-[#1e4a80] to-[#0b2747] p-5'>
              {coverSrc ? (
                // eslint-disable-next-line @next/next/no-img-element -- private asset / object URL
                <img
                  src={coverSrc}
                  alt=''
                  className='max-h-full max-w-full rounded-sm shadow-lg'
                />
              ) : (
                <FileText className='size-8 text-white/40' />
              )}
            </div>
            <Button
              variant='outline'
              asChild
              className='rounded-full'
            >
              <a
                href={publicPath(profile.slug)}
                target='_blank'
                rel='noreferrer'
              >
                <ExternalLink />
                Mở trang xem
              </a>
            </Button>
            {!published && (
              <p className='text-[0.8125rem] text-muted-foreground'>
                Hồ sơ chưa xuất bản: chỉ người quản trị đang đăng nhập mới mở được.
              </p>
            )}
          </Panel>
          <ShareCard slug={profile.slug} />
        </div>
      </div>
    </div>
  )
}

function Field({
  id,
  label,
  hint,
  aside,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  aside?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className='grid gap-2'>
      <div className='flex items-center justify-between'>
        <Label
          htmlFor={id}
          className={cn(error && 'text-destructive')}
        >
          {label}
        </Label>
        {aside && (
          <span className='text-[0.75rem] text-muted-foreground tabular-nums'>{aside}</span>
        )}
      </div>
      {children}
      {error && <p className='text-[0.8125rem] text-destructive'>{error}</p>}
      {hint && <p className='text-[0.8125rem] text-muted-foreground'>{hint}</p>}
    </div>
  )
}

function IconField({
  id,
  label,
  icon,
  hint,
  error,
  ...props
}: {
  id: string
  label: string
  icon: React.ReactNode
  hint?: string
  error?: string
} & React.ComponentProps<'input'>) {
  return (
    <div className='grid gap-2'>
      <Label
        htmlFor={id}
        className={cn(error && 'text-destructive')}
      >
        {label}
      </Label>
      <div className='relative'>
        <span className='pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground [&_svg]:size-4'>
          {icon}
        </span>
        <Input
          id={id}
          className='h-10 bg-card pl-10'
          aria-invalid={!!error}
          {...props}
        />
      </div>
      {(error ?? hint) && (
        <p className={cn('text-[0.8125rem]', error ? 'text-destructive' : 'text-muted-foreground')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

function SwitchRow({
  id,
  title,
  text,
  checked,
  disabled,
  onChange,
  children,
}: {
  id: string
  title: string
  text: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-4 transition-colors',
        checked && !disabled && 'border-primary/30 bg-primary/[0.04]',
      )}
    >
      <div className='flex items-start justify-between gap-4'>
        <div className='grid gap-1'>
          <Label htmlFor={id}>{title}</Label>
          <p className='text-[0.8125rem] text-muted-foreground'>{text}</p>
        </div>
        <Switch
          id={id}
          checked={checked}
          disabled={disabled}
          onCheckedChange={onChange}
        />
      </div>
      {children}
    </div>
  )
}

function FileButton({
  accept,
  disabled,
  onFile,
  children,
}: {
  accept: string
  disabled?: boolean
  onFile: (f: File) => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button
        variant='outline'
        disabled={disabled}
        onClick={() => ref.current?.click()}
      >
        {children}
      </Button>
      <input
        ref={ref}
        type='file'
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </>
  )
}

function ImageBox({
  src,
  className,
  contain,
}: {
  src: string | null
  className?: string
  contain?: boolean
}) {
  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted',
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt=''
          fill
          sizes='96px'
          unoptimized
          className={contain ? 'object-contain p-2' : 'object-cover object-top'}
        />
      ) : (
        <ImageIcon className='size-5 text-muted-foreground' />
      )}
    </span>
  )
}

function ShareCard({ slug }: { slug: string }) {
  const url = publicUrl(slug)
  const qrUrl = `${url}?src=qr`
  const [png, setPng] = useState('')

  useEffect(() => {
    void QRCode.toDataURL(qrUrl, { width: 512, margin: 1, errorCorrectionLevel: 'M' }).then(setPng)
  }, [qrUrl])

  const downloadSvg = async () => {
    const svg = await QRCode.toString(qrUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    a.download = `qr-${slug}.svg`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <Panel
      id='share'
      icon={QrCodeIcon}
      tint='sky'
      title='Link & mã QR'
      description='Link cố định: thay PDF không làm đổi link.'
      contentClassName='grid gap-4'
    >
      <div className='flex gap-2'>
        <Input
          readOnly
          value={displayUrl(slug)}
          aria-label='Link hồ sơ'
          className='bg-muted/50'
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          variant='outline'
          size='icon'
          aria-label='Sao chép link'
          onClick={async () => {
            await navigator.clipboard.writeText(url)
            toast.success('Đã sao chép link')
          }}
        >
          <Copy />
        </Button>
      </div>
      <div className='flex gap-4'>
        <span className='flex size-28 shrink-0 items-center justify-center rounded-xl border bg-white p-1.5 shadow-xs'>
          {png && (
            // eslint-disable-next-line @next/next/no-img-element -- generated data URL
            <img
              src={png}
              alt={`Mã QR tới ${displayUrl(slug)}`}
              className='size-full'
            />
          )}
        </span>
        <div className='grid content-start gap-2'>
          <p className='text-[0.8125rem] text-muted-foreground'>
            Mã QR in lên catalogue, danh thiếp.
          </p>
          <Button
            variant='outline'
            asChild
            disabled={!png}
          >
            <a
              href={png}
              download={`qr-${slug}.png`}
            >
              <Download />
              Tải PNG
            </a>
          </Button>
          <Button
            variant='outline'
            onClick={downloadSvg}
          >
            <Download />
            Tải SVG (in ấn)
          </Button>
        </div>
      </div>
    </Panel>
  )
}
