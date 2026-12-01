import 'server-only'

import { Files } from 'files-sdk'
import { r2 } from 'files-sdk/r2'

/**
 * Private Cloudflare R2 bucket (no egress fees; Neon's Free plan caps egress at 5 GB/project).
 * Credentials come from R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY, read by the adapter.
 * Files moved here from the Neon `uploads` bucket on 2026-12-01 with the same keys.
 */
export const files = new Files({ adapter: r2({ bucket: process.env.R2_BUCKET ?? 'b-profile' }) })
