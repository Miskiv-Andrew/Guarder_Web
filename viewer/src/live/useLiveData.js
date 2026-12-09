// =============================================================
// Хук useLiveData — данные экрана Live в реальном времени.
//
// Схема (как в документе API, эндпойнты №6 и №7):
//   1. Снимок: session/active — кто в работе сейчас + last_event_id.
//   2. Поток: live/stream с этим номером — новые события по мере
//      появления; каждое событие меняет данные на экране.
//   3. Обрыв потока — через RECONNECT_MS переподключиться с номером
//      последнего ПОЛУЧЕННОГО события: сервер пришлёт пропущенное.
//   4. Ответ -4 (пропущенного уже нет) — заново снимок (шаг 1).
//
// Возвращает:
//   sessions — открытые сессии (null, пока снимок не загружен);
//   trails   — новые точки каждой сессии, пришедшие из потока
//              { session_id: [точки] } (для маршрута на карте);
//   offsetMs — разница часов сервера и компьютера (см. operators.js);
//   error, loading, reload — как раньше в LivePage.
// =============================================================

import { useEffect, useState } from 'react'
import dayjs from 'dayjs'

import { apiRequest, ERROR_KIND } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'
import { openLiveStream } from '../api/stream.js'

// Пауза перед повторной попыткой после обрыва, миллисекунды.
const RECONNECT_MS = 5 * 1000

// Координаты точки { lat, lon } или null, если GPS нет.
function knownPosition(point) {
  return point && point.lat != null && point.lon != null ? { lat: point.lat, lon: point.lon } : null
}

// Применить одно событие потока к данным. Возвращает НОВЫЙ объект
// (старый не меняем: React замечает изменения по новому объекту).
function applyEvent(prev, event) {
  if (!prev.sessions) return prev

  switch (event.type) {
    case 'measurement': {
      const id = event.session_id
      if (!prev.sessions.some((s) => s.session_id === id)) return prev
      const point = { lat: event.lat, lon: event.lon, value: event.value, time: event.time }
      return {
        ...prev,
        // У этой сессии — новое последнее измерение, возможно, новый максимум,
        // и последнее известное место (если в измерении есть GPS).
        sessions: prev.sessions.map((s) =>
          s.session_id === id
            ? {
                ...s,
                last: point,
                max_value: Math.max(s.max_value ?? 0, event.value),
                pos: knownPosition(point) ?? s.pos,
              }
            : s,
        ),
        // И точка в «хвост» маршрута.
        trails: { ...prev.trails, [id]: [...(prev.trails[id] ?? []), point] },
      }
    }

    case 'session_started': {
      if (prev.sessions.some((s) => s.session_id === event.session_id)) return prev
      const session = {
        session_id: event.session_id,
        user_id: event.user_id,
        user_name: event.user_name,
        serial: event.serial,
        started_at: event.started_at,
        max_value: null,
        last: null,
        pos: null,
      }
      return { ...prev, sessions: [...prev.sessions, session] }
    }

    case 'session_closed': {
      const trails = { ...prev.trails }
      delete trails[event.session_id]
      return {
        ...prev,
        sessions: prev.sessions.filter((s) => s.session_id !== event.session_id),
        trails,
      }
    }

    default:
      // Неизвестный тип события (сервер добавил новый) — пропускаем.
      return prev
  }
}

export function useLiveData() {
  const [live, setLive] = useState({ sessions: null, trails: {}, offsetMs: 0 })
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    let closeStream = null
    let retryTimer = null
    let lastEventId = 0 // номер последнего полученного события

    // Шаг 2: подключиться к потоку.
    function connect() {
      closeStream = openLiveStream({
        lastEventId,
        onEvent: (event) => {
          if (event.event_id) lastEventId = event.event_id
          if (event.type === 'ping') return // служебная строка — данных нет
          setLive((prev) => applyEvent(prev, event))
        },
        onError: (err) => {
          if (cancelled) return
          if (err.isInvalidToken) return // -2: AuthProvider уже выводит на вход
          if (err.kind === ERROR_KIND.API && err.status === -4) {
            loadSnapshot() // шаг 4: пропущенного нет — новый снимок
            return
          }
          retryTimer = setTimeout(connect, RECONNECT_MS) // шаг 3
        },
      })
    }

    // Шаг 1: снимок.
    async function loadSnapshot() {
      try {
        const snap = await apiRequest(ENDPOINTS.SESSION_ACTIVE)
        if (cancelled) return
        lastEventId = snap.last_event_id
        setLive({
          // pos — последнее известное место (см. markerPosition в operators.js).
          sessions: snap.sessions.map((s) => ({ ...s, pos: knownPosition(s.last) })),
          trails: {},
          // valueOf() — дата в миллисекундах.
          offsetMs: dayjs(snap.server_time).valueOf() - Date.now(),
        })
        setError(null)
        setLoading(false)
        connect()
      } catch (err) {
        if (cancelled) return
        setLoading(false)
        if (err.isInvalidToken) return
        setError(err)
        // Нет связи — пробуем снова, пока не получится.
        retryTimer = setTimeout(loadSnapshot, RECONNECT_MS)
      }
    }

    loadSnapshot()

    // Уборка: ушли с экрана — закрыть поток и отменить попытки.
    return () => {
      cancelled = true
      closeStream?.()
      clearTimeout(retryTimer)
    }
  }, [reloadKey])

  // Кнопка «Оновити»: всё заново, с нового снимка.
  function reload() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return { ...live, error, loading, reload }
}