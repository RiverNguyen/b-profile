import { setRequestLocale } from 'next-intl/server'

import { FlipbookReader } from '@/components/flipbook/flipbook-reader'
import { ReaderFonts } from '@/components/flipbook/reader-fonts'

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ file?: string }>
}

// Same-origin paths only: the PDF is fetched by pdf.js and offered as a download link.
function safeFile(file?: string) {
  return file && file.startsWith('/') && !file.startsWith('//') ? file : '/flipbook/sample.pdf'
}

export default async function FlipbookPage({ params, searchParams }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { file } = await searchParams

  return (
    <ReaderFonts>
      <FlipbookReader
        src={safeFile(file)}
        downloadHref={safeFile(file)}
        // sample contact: replace with the profile owner's details
        contact={{ phone: '+84 28 0000 0000', email: 'lienhe@example.com' }}
      />
    </ReaderFonts>
  )
}
