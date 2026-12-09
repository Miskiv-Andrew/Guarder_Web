// =============================================================
// Поток live (№7): соединение не закрывается, сервер пишет в него
// события по мере появления — одна строка JSON на событие.
//
//   const close = openLiveStream({ lastEventId, onEvent, onError })
//
//   lastEventId — номер последнего полученного события: сервер
//                 пришлёт всё, что было после него;
//   onEvent(event) — на каждое событие (включая { type: 'ping' });
//   onError(error) — поток закончился (ApiError): оборвалась связь,
//                 сервер замолчал или ответил ошибкой (-2, -4...).
//                 После onError поток закрыт; переподключается
//                 вызывающий код (useLiveData).
//   close()     — закрыть поток самим (ушли с экрана Live).
// =============================================================

import { USE_MOCK, API_BASE_URL, ENDPOINTS } from './config.js'
import { ApiError, ERROR_KIND, reportInvalidToken } from './client.js'
import { getToken } from './tokenStorage.js'
import { setConnected } from './connection.js'
import { mockOpenStream } from '../mock/server.js'

// Если сервер молчит дольше этого (даже служебного ping раз в 30 с нет) —
// считаем, что связь пропала.
const SILENCE_LIMIT_MS = 45 * 1000

export function openLiveStream({ lastEventId, onEvent, onError }) {
  let finished = false // поток уже закончился (ошибкой или close())
  let silenceTimer = null
  let closeMock = null

  // AbortController — «пульт» для fetch: abort() обрывает запрос.
  const controller = new AbortController()

  // Перезапустить «сторожа тишины»: после каждой строки — заново 45 с.
  function resetSilenceTimer() {
    clearTimeout(silenceTimer)
    silenceTimer = setTimeout(() => fail(new ApiError(ERROR_KIND.TIMEOUT)), SILENCE_LIMIT_MS)
  }

  // Закончить поток с ошибкой (один раз).
  function fail(error) {
    if (finished) return
    finished = true
    clearTimeout(silenceTimer)
    controller.abort()
    closeMock?.()
    if (error.kind !== ERROR_KIND.API) setConnected(false)
    onError(error)
  }

  // Обработать одну строку потока.
  function handleLine(line) {
    if (finished || line.trim() === '') return
    let event
    try {
      event = JSON.parse(line)
    } catch {
      fail(new ApiError(ERROR_KIND.BAD_RESPONSE, { message: 'Строка потока не JSON' }))
      return
    }
    setConnected(true)
    resetSilenceTimer()
    onEvent(event)
  }

  // Ошибка JSON-ответом до начала потока ({ status: -2 } и т.п.).
  function failWithStatus(json) {
    if (json?.status === -2) reportInvalidToken()
    fail(new ApiError(ERROR_KIND.API, { status: json?.status ?? null, message: json?.message }))
  }

  const body = { token: getToken(), last_event_id: lastEventId }
  resetSilenceTimer()

  if (USE_MOCK) {
    closeMock = mockOpenStream(body, {
      onLine: handleLine,
      onClose: (json) => (json ? failWithStatus(json) : fail(new ApiError(ERROR_KIND.NETWORK))),
    })
  } else {
    readFromServer()
  }

  // Чтение потока с настоящего сервера.
  async function readFromServer() {
    try {
      const response = await fetch(API_BASE_URL + ENDPOINTS.LIVE_STREAM, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      if (!response.ok) {
        fail(new ApiError(ERROR_KIND.HTTP, { httpStatus: response.status }))
        return
      }
      // Ошибку сервер присылает обычным JSON-ответом (не потоком).
      if ((response.headers.get('Content-Type') ?? '').includes('application/json')) {
        failWithStatus(await response.json())
        return
      }

      // Читаем тело КУСКАМИ по мере поступления (response.json() ждал бы
      // конца ответа, а конца у потока нет).
      // TextDecoder — превращает байты в текст (UTF-8).
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = '' // хвост, в котором ещё нет перевода строки

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break // сервер закрыл соединение
        buffer += decoder.decode(value, { stream: true })
        // Режем по переводам строки; последний кусок может быть неполным.
        const lines = buffer.split('\n')
        buffer = lines.pop()
        lines.forEach(handleLine)
      }
      fail(new ApiError(ERROR_KIND.NETWORK, { message: 'Сервер закрыл поток' }))
    } catch (error) {
      // close() тоже вызывает abort — это не ошибка.
      if (!finished) fail(new ApiError(ERROR_KIND.NETWORK, { message: error.message }))
    }
  }

  // Функция «закрыть поток»: без onError, тихо.
  return () => {
    finished = true
    clearTimeout(silenceTimer)
    controller.abort()
    closeMock?.()
  }
}