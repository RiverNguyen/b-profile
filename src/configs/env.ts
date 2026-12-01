import { createEnv } from '@t3-oss/env-nextjs'
import { z } from 'zod'

export const env = createEnv({
  server: {},
  client: {
    NEXT_PUBLIC_DOMAIN: z.string().url(),
    NEXT_PUBLIC_CMS: z.string().url(),
    NEXT_PUBLIC_API: z.string().min(1),
  },
  runtimeEnv: {
    NEXT_PUBLIC_DOMAIN: process.env.NEXT_PUBLIC_DOMAIN,
    NEXT_PUBLIC_CMS: process.env.NEXT_PUBLIC_CMS,
    NEXT_PUBLIC_API: process.env.NEXT_PUBLIC_API,
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === 'true',
})

/** Convenience aliases used across fetches/services. */
const ENV = {
  DOMAIN: env.NEXT_PUBLIC_DOMAIN,
  CMS: env.NEXT_PUBLIC_CMS,
  API: env.NEXT_PUBLIC_API,
}

export default ENV
