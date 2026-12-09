// =============================================================
// Хук useMeasurement — все данные одного измерения (№11) для
// подсказки при клике по точке или строке таблицы (Г4).
//
//   const { measurement, error } = useMeasurement(id)
//
// id — номер измерения или null. Пока данные грузятся — measurement null.
// =============================================================

import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'

export function useMeasurement(id) {
  const [state, setState] = useState(null) // { id, measurement, error }

  useEffect(() => {
    if (id == null) return
    let cancelled = false

    async function load() {
      try {
        const data = await apiRequest(ENDPOINTS.MEASUREMENTS_GET, { id })
        if (!cancelled) setState({ id, measurement: data.measurement, error: null })
      } catch (err) {
        if (!cancelled) setState({ id, measurement: null, error: err })
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [id])

  // Отдаём только данные именно этого измерения.
  return state && state.id === id ? state : { measurement: null, error: null }
}