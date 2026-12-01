import { config } from 'dotenv'
import { defineConfig, env } from 'prisma/config'

// Neon writes its vars to .env.local (Prisma doesn't read it on its own)
config({ path: '.env.local', quiet: true })

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // migrations need the direct (unpooled) connection: PgBouncer transaction mode breaks Migrate
  datasource: { url: env('DATABASE_URL_UNPOOLED') },
})
