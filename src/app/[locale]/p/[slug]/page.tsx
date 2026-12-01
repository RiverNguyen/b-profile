import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { cache } from 'react'

import { PasswordGate } from '@/app/[locale]/p/[slug]/password-gate'
import { TrackedReader } from '@/app/[locale]/p/[slug]/tracked-reader'
import { ReaderFonts } from '@/components/flipbook/reader-fonts'
import { pageUrl } from '@/lib/admin/pages'
import { assetUrl } from '@/lib/admin/profile'
import { readToc } from '@/lib/admin/schemas'
import { db } from '@/lib/server/db'
import { getPageManifest } from '@/lib/server/pages'
import { canReadProfile } from '@/lib/server/profile-access'

// per-request: reads the session cookie (never prerender a signed-out snapshot)
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ locale: string; slug: string }> }

const getProfile = cache((slug: string) => db.profile.findUnique({ where: { slug } }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const p = await getProfile(slug)
  if (!p || p.status !== 'PUBLISHED') return { robots: { index: false } }
  const open = !p.passwordHash
  return {
    title: p.title,
    description: open ? p.description || undefined : undefined,
    robots: { index: open && p.allowIndexing, follow: open && p.allowIndexing },
    // cover is only readable without a password; a locked profile shares no image
    openGraph: {
      title: p.title,
      ...(open && p.coverKey && { images: [assetUrl(p.id, 'cover', p.updatedAt)] }),
    },
  }
}

export default async function ProfileViewerPage({ params }: Props) {
  const { locale, slug } = await params
  setRequestLocale(locale)

  const p = await getProfile(slug)
  if (!p) notFound()
  const access = await canReadProfile(p)
  if (!access.ok && access.reason === 'not-found') notFound()

  if (!access.ok) {
    return (
      <ReaderFonts>
        <PasswordGate
          id={p.id}
          title={p.title}
        />
      </ReaderFonts>
    )
  }

  // shortcut: one view per page load (reloads count too); move to viewer events for real analytics
  if (!access.admin)
    await db.profile.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } } })

  const v = p.updatedAt
  const manifest = await getPageManifest(p.pdfKey)
  // the reader's page images, when the PDF has them (lib/admin/pages.ts)
  const pageSet = manifest && {
    pages: Array.from({ length: manifest.count }, (_, i) => pageUrl(p.id, i + 1, v)),
    ratio: manifest.ratio,
    title: manifest.title,
    outline: manifest.outline,
  }
  // hand-written TOC (1-based pages) in the reader's outline shape (0-based)
  const toc = readToc(p.toc).map((e) => ({ title: e.title, page: e.page - 1, level: 1 }))
  return (
    <ReaderFonts>
      <TrackedReader
        profileId={p.id}
        track={!access.admin}
        src={assetUrl(p.id, 'pdf', v)}
        title={p.title}
        logo={p.logoKey ? assetUrl(p.id, 'logo', v) : undefined}
        cover={p.coverKey ? assetUrl(p.id, 'cover', v) : undefined}
        size={p.pdfSize || undefined}
        toc={toc}
        pageSet={pageSet ?? undefined}
        downloadHref={p.allowDownload ? `${assetUrl(p.id, 'pdf', v)}&download` : null}
        allowUpload={false}
        contact={{ phone: p.phone, email: p.email, zalo: p.zalo, website: p.website }}
      />
    </ReaderFonts>
  )
}
