// =============================================================
// Хук useTrack — маршрут выбранного оператора (эндпойнт №8).
//
//   const track = useTrack(sessionId, period, offsetMs)
//
//   sessionId — выбранная сессия или null;
//   period    — за какой период: '30m', '1h' или 'all' (вся смена) — Б2;
//   offsetMs  — разница часов сервера и компьютера.
//
// Возвращает { sessionId, points } или null. Новые точки после
// загрузки маршрут получает из потока (trails в useLiveData) —
// склеивает их LivePage.
// =============================================================

import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'
import { serverNow, toServerTime } from './operators.js'

// Периоды маршрута, в минутах; null — вся смена.
export const TRACK_PERIODS = { '30m': 30, '1h': 60, all: null }

export function useTrack(sessionId, period, offsetMs) {
  const [track, setTrack] = useState(null)

  useEffect(() => {
    if (sessionId == null) return
    let cancelled = false

    async function load() {
      const minutes = TRACK_PERIODS[period]
      // from — «сейчас по серверу минус период», или null для всей смены.
      const from = minutes == null ? null : toServerTime(serverNow(offsetMs) - minutes * 60 * 1000)
      try {
        const data = await apiRequest(ENDPOINTS.SESSION_TRACK, { session_id: sessionId, from })
        if (!cancelled) setTrack({ sessionId, period, points: data.points })
      } catch {
        // Не удалось загрузить маршрут — просто не показываем его.
        if (!cancelled) setTrack(null)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [sessionId, period, offsetMs])

  // Отдаём маршрут, только если он загружен именно для этого выбора
  // (пока грузится новый, старый не показываем).
  return track && track.sessionId === sessionId && track.period === period ? track : null
}