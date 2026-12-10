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
//   exceeds  — эпизоды превышений для колокольчика (Б5, Б11), см. ниже;
//   offsetMs — разница часов сервера и компьютера (см. operators.js);
//   error, loading, reload — как раньше в LivePage.
//
// ЭПИЗОД ПРЕВЫШЕНИЯ — один выход оператора выше порога:
//   - измерение выше порога, а у сессии нет открытого эпизода —
//     появляется новый эпизод (новая строка в списке превышений);
//   - пока оператор выше порога, новые строки не появляются,
//     в эпизоде только обновляется максимум (и место максимума);
//   - измерение не выше порога — эпизод закрывается; следующее
//     превышение этой сессии даст уже новую строку;
//   - сессии, которые уже выше порога в момент снимка, тоже дают эпизод.
// Эпизод: { id, session_id, user_name, serial,
//           time — когда началось превышение,
//           max  — максимум за эпизод,
//           lat, lon — где был этот максимум (null, если GPS не было) }.
// Список растёт только в конец: новые эпизоды — последние. Повторный
// снимок (кнопка «Оновити», ответ -4) список не стирает.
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

// Новый эпизод превышения.
//   id      — уникальный номер строки списка;
//   session — сессия (имя, прибор, последнее известное место);
//   point   — измерение выше порога { lat, lon, value, time }.
function newEpisode(id, session, point) {
  const pos = knownPosition(point) ?? session.pos ?? null
  return {
    id,
    session_id: session.session_id,
    user_name: session.user_name,
    serial: session.serial,
    time: point.time,
    max: point.value,
    lat: pos?.lat ?? null,
    lon: pos?.lon ?? null,
  }
}

// Учесть одно измерение сессии в эпизодах превышений.
// Возвращает { exceeds, open } — НОВЫЕ объекты, если что-то изменилось.
//   prev    — текущие данные (prev.exceeds — список, prev.open — открытые
//             эпизоды: { session_id: id эпизода });
//   session — сессия ДО этого измерения;
//   point   — новое измерение;
//   id      — номер для нового эпизода, если он появится.
function trackExceed(prev, session, point, id, threshold) {
  const sid = session.session_id
  const openId = prev.open[sid]

  // Не выше порога: открытый эпизод закрывается.
  if (!(point.value > threshold)) {
    if (openId == null) return { exceeds: prev.exceeds, open: prev.open }
    const open = { ...prev.open }
    delete open[sid]
    return { exceeds: prev.exceeds, open }
  }

  // Выше порога, эпизод уже идёт: обновить максимум и его место.
  if (openId != null) {
    const exceeds = prev.exceeds.map((e) => {
      if (e.id !== openId || point.value <= e.max) return e
      const pos = knownPosition(point)
      return {
        ...e,
        max: point.value,
        // Нет GPS в этом измерении — место оставляем прежним.
        lat: pos ? pos.lat : e.lat,
        lon: pos ? pos.lon : e.lon,
      }
    })
    return { exceeds, open: prev.open }
  }

  // Выше порога, эпизода нет: новый эпизод — новая строка в конце списка.
  const episode = newEpisode(id, session, point)
  return {
    exceeds: [...prev.exceeds, episode],
    open: { ...prev.open, [sid]: episode.id },
  }
}

// Эпизоды по новому снимку: сессии выше порога в момент снимка.
// Если у сессии эпизод уже открыт (снимок повторный) — он продолжается.
// Открытые эпизоды сессий, которые теперь не выше порога или закрыты, —
// закрываются. Прежние строки списка остаются.
function snapshotExceeds(prev, sessions, threshold) {
  let exceeds = prev.exceeds
  const open = {}
  for (const s of sessions) {
    if (!s.last) continue
    // id эпизода из снимка — по сессии и времени измерения:
    // одинаковый при повторе (StrictMode) и не совпадёт с номерами из потока.
    const id = `s${s.session_id}-${s.last.time}`
    const result = trackExceed({ exceeds, open: prev.open }, s, s.last, id, threshold)
    exceeds = result.exceeds
    if (result.open[s.session_id] != null) open[s.session_id] = result.open[s.session_id]
  }
  return { exceeds, open }
}

// Применить одно событие потока к данным. Возвращает НОВЫЙ объект
// (старый не меняем: React замечает изменения по новому объекту).
// Функция «чистая» (без побочных действий): React в режиме разработки
// (StrictMode) нарочно вызывает её дважды — результат должен совпасть.
function applyEvent(prev, event, threshold) {
  if (!prev.sessions) return prev

  switch (event.type) {
    case 'measurement': {
      const id = event.session_id
      const session = prev.sessions.find((s) => s.session_id === id)
      if (!session) return prev
      const point = { lat: event.lat, lon: event.lon, value: event.value, time: event.time }
      return {
        ...prev,
        // Эпизоды превышений (номер нового эпизода — номер события).
        ...trackExceed(prev, session, point, `e${event.event_id}`, threshold),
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
      // Сессия закрыта — её эпизод тоже (строка в списке остаётся).
      const open = { ...prev.open }
      delete open[event.session_id]
      return {
        ...prev,
        sessions: prev.sessions.filter((s) => s.session_id !== event.session_id),
        trails,
        open,
      }
    }

    default:
      // Неизвестный тип события (сервер добавил новый) — пропускаем.
      return prev
  }
}

// threshold — действующий порог (settings.threshold): по нему считаются эпизоды.
export function useLiveData(threshold) {
  // open — служебное: открытые эпизоды { session_id: id эпизода }; наружу не отдаём.
  const [live, setLive] = useState({ sessions: null, trails: {}, exceeds: [], open: {}, offsetMs: 0 })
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
          setLive((prev) => applyEvent(prev, event, threshold))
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
        // pos — последнее известное место (см. markerPosition в operators.js).
        const sessions = snap.sessions.map((s) => ({ ...s, pos: knownPosition(s.last) }))
        // setLive с функцией: эпизоды считаются от прежних (список не стирается).
        setLive((prev) => ({
          sessions,
          trails: {},
          ...snapshotExceeds(prev, sessions, threshold),
          // valueOf() — дата в миллисекундах.
          offsetMs: dayjs(snap.server_time).valueOf() - Date.now(),
        }))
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
  }, [reloadKey, threshold])

  // Кнопка «Оновити»: всё заново, с нового снимка.
  function reload() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  // open — служебное, наружу не отдаём.
  const { sessions, trails, exceeds, offsetMs } = live
  return { sessions, trails, exceeds, offsetMs, error, loading, reload }
}