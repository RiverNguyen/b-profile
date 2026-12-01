'use client'

import { FlipbookReader } from '@/components/flipbook/flipbook-reader'
import { useViewerTracking } from '@/lib/analytics/use-viewer-tracking'

type Props = Omit<React.ComponentProps<typeof FlipbookReader>, 'onPageChange' | 'onAction'> & {
  profileId: string
  /** admins previewing their own profile are not counted */
  track: boolean
}

export function TrackedReader({ profileId, track, ...props }: Props) {
  const tracking = useViewerTracking(track ? profileId : '')
  return (
    <FlipbookReader
      {...props}
      {...(track && tracking)}
    />
  )
}
