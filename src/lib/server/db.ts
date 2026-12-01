import 'server-only'

import { PrismaPg } from '@prisma/adapter-pg'

import { Prisma, PrismaClient } from '@/generated/prisma/client'

// Long-running Node server (output: standalone): node-postgres over the pooled Neon URL.
// One client per process; dev HMR would otherwise open a new pool on every reload.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaModels?: string }
// A regenerated client must replace the cached one: new models leave delegates undefined, and new
// columns fail with "Unknown argument". So the key covers every model's scalar fields, not just names.
const models = Object.entries(Prisma)
  .filter(([name]) => name.endsWith('ScalarFieldEnum'))
  .map(([name, fields]) => `${name}:${Object.keys(fields as object).join(',')}`)
  .join('|')

if (globalForPrisma.prismaModels !== models) {
  void globalForPrisma.prisma?.$disconnect()
  globalForPrisma.prisma = undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
  globalForPrisma.prismaModels = models
}
