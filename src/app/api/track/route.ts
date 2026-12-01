import { randomUUID } from 'node:crypto'

import { cookies } from 'next/headers'
import { z } from 'zod'

import { detectDevice, detectSource } from '@/lib/analytics/source'
import { db } from '@/lib/server/db'
import { getAdmin } from '@/lib/server/session'

const VISITOR = 'ev_vid'
// a beat covers at most this many seconds: a tab left open overnight must not add hours
const MAX_BEAT = 30
const SESSION_TTL_MS = 6 * 60 * 60 * 1000

const body = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('start'),
    profileId: z.string().min(1).max(40),
    src: z.string().max(20).nullish(),
    ref: z.string().max(500).nullish(),
  }),
  z.object({
    t: z.literal('beat'),
    sid: z.string().min(1).max(40),
    page: z.number().int().min(1).max(2000),
    sec: z.number().min(0).max(600),
  }),
  z.object({
    t: z.literal('page'),
    sid: z.string().min(1).max(40),
    page: z.number().int().min(1).max(2000),
  }),
  z.object({
    t: z.literal('event'),
    sid: z.string().min(1).max(40),
    type: z.enum(['contact', 'share', 'download']),
    detail: z.string().max(20).default(''),
  }),
])

/**
 * Viewer analytics (Figma 03/09). Public endpoint, so it trusts nothing but its own rows:
 * sessions only start on published profiles, later calls must name a live session id.
 */
export async function POST(req: Request) {
  // sendBeacon posts text/plain: parse the raw text either way
  const parsed = body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })
  const msg = parsed.data

  if (msg.t === 'start') {
    if (await getAdmin()) return Response.json({ sid: null }) // admin previews don't count
    const profile = await db.profile.findUnique({
      where: { id: msg.profileId },
      select: { status: true },
    })
    if (profile?.status !== 'PUBLISHED') return new Response(null, { status: 404 })

    const jar = await cookies()
    let visitorId = jar.get(VISITOR)?.value
    if (!visitorId || !/^[0-9a-f-]{36}$/.test(visitorId)) {
      visitorId = randomUUID()
      jar.set(VISITOR, visitorId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      })
    }
    const [session] = await db.$transaction([
      db.viewSession.create({
        data: {
          profileId: msg.profileId,
          visitorId,
          device: detectDevice(req.headers.get('user-agent')),
          source: detectSource(msg.src, msg.ref),
          pages: { create: { page: 1 } },
        },
        select: { id: true },
      }),
      db.profile.update({ where: { id: msg.profileId }, data: { viewCount: { increment: 1 } } }),
    ])
    return Response.json({ sid: session.id })
  }

  const session = await db.viewSession.findUnique({
    where: { id: msg.sid },
    select: { id: true, profileId: true, startedAt: true, maxPage: true },
  })
  if (!session || Date.now() - session.startedAt.getTime() > SESSION_TTL_MS)
    return new Response(null, { status: 404 })

  if (msg.t === 'beat') {
    const sec = Math.round(Math.min(msg.sec, MAX_BEAT))
    await db.$transaction([
      db.viewSession.update({
        where: { id: session.id },
        data: {
          durationSec: { increment: sec },
          lastSeenAt: new Date(),
          maxPage: Math.max(session.maxPage, msg.page),
        },
      }),
      db.pageStat.upsert({
        where: { sessionId_page: { sessionId: session.id, page: msg.page } },
        create: { sessionId: session.id, page: msg.page, seconds: sec },
        update: { seconds: { increment: sec } },
      }),
    ])
  } else if (msg.t === 'page') {
    await db.$transaction([
      db.viewSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(), maxPage: Math.max(session.maxPage, msg.page) },
      }),
      db.pageStat.upsert({
        where: { sessionId_page: { sessionId: session.id, page: msg.page } },
        create: { sessionId: session.id, page: msg.page },
        update: { views: { increment: 1 } },
      }),
    ])
  } else {
    await db.viewerEvent.create({
      data: {
        profileId: session.profileId,
        sessionId: session.id,
        type: msg.type,
        detail: msg.detail,
      },
    })
  }
  return new Response(null, { status: 204 })
}
