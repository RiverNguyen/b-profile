import { z } from 'zod'

export const TourSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    title: z.string().optional(),
    name: z.string().optional(),
    slug: z.string().optional(),
  })
  .passthrough()

export const ToursResponseSchema = z.union([
  z.array(TourSchema),
  z
    .object({
      data: z.array(TourSchema).optional(),
      items: z.array(TourSchema).optional(),
    })
    .passthrough(),
])

export type Tour = z.infer<typeof TourSchema>
export type ToursResponse = z.infer<typeof ToursResponseSchema>
