import { cpSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const standaloneDir = path.join(root, '.next/standalone')

if (!existsSync(standaloneDir)) {
  console.warn('Skipping standalone asset copy: .next/standalone not found')
  process.exit(0)
}

const staticSrc = path.join(root, '.next/static')
const staticDest = path.join(standaloneDir, '.next/static')
const publicSrc = path.join(root, 'public')
const publicDest = path.join(standaloneDir, 'public')

mkdirSync(path.dirname(staticDest), { recursive: true })

if (existsSync(staticSrc)) {
  cpSync(staticSrc, staticDest, { recursive: true })
}

if (existsSync(publicSrc)) {
  cpSync(publicSrc, publicDest, { recursive: true })
}

console.warn('Standalone assets copied into .next/standalone')
