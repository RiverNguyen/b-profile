import ENDPOINTS from '@/configs/endpoints'
import fetchData from '@/fetches/fetchData'

import { ToursResponseSchema, type ToursResponse } from './schema'

const tourService = {
  getTours: async (): Promise<ToursResponse> => {
    const raw = await fetchData({
      api: ENDPOINTS.tour.list,
    })

    return ToursResponseSchema.parse(raw)
  },
}

export default tourService
