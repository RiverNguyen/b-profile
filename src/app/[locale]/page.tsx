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

/**
 * Home: the flipbook reader itself, opened on the sample PDF. Visitors can open or drop their own
 * PDF (read in the browser, never uploaded); published profiles live at /p/<slug>.
 */
export default async function HomePage({ params, searchParams }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { file } = await searchParams

  return (
    <ReaderFonts>
      <FlipbookReader
        src={safeFile(file)}
        downloadHref={safeFile(file)}
      />
    </ReaderFonts>
  )
}
