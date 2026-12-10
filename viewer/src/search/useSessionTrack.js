// =============================================================
// Хук useSessionTrack — весь маршрут сессии для «Показати всю сесію» (В11).
//
//   const track = useSessionTrack(sessionId)
//
// Берёт маршрут эндпойнтом №8 session/track с from: null — все точки
// сессии от начала до конца, без фильтров поиска.
// Возвращает { sessionId, points } или null (не выбрано / грузится /
// не удалось — тогда error).
// =============================================================

import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'

export function useSessionTrack(sessionId) {
  const [state, setState] = useState(null) // { sessionId, points, error }

  useEffect(() => {
    if (sessionId == null) return
    let cancelled = false

    async function load() {
      try {
        const data = await apiRequest(ENDPOINTS.SESSION_TRACK, { session_id: sessionId, from: null })
        if (!cancelled) setState({ sessionId, points: data.points, error: null })
      } catch (err) {
        if (!cancelled) setState({ sessionId, points: null, error: err })
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [sessionId])

  // Только данные именно этой сессии.
  return state && state.sessionId === sessionId ? state : null
}