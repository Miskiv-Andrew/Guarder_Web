// =============================================================
// Единая функция запроса к серверу.
//
// Все обычные эндпойнты Viewer (вход, списки, поиск...) вызываются
// ТОЛЬКО через apiRequest(). Поэтому общие правила из документа API
// записаны один раз — здесь:
//   - метод POST, тело — JSON;
//   - токен кладётся в тело запроса;
//   - проверка ответа по порядку:
//       1) ответ вообще пришёл (есть связь, не истёк таймаут);
//       2) HTTP-статус 200;
//       3) в JSON  status: 0.
//
// Поток live (№7) отвечает не обычным JSON — он в api/stream.js.
// Выгрузке CSV (№12) тоже будет нужна отдельная функция.
//
// Заодно apiRequest сообщает индикатору связи в шапке (connection.js),
// пришёл ли ответ.
// =============================================================

import { USE_MOCK, API_BASE_URL, REQUEST_TIMEOUT_MS, MOCK_DELAY_MS } from './config.js'
import { getToken } from './tokenStorage.js'
import { mockRequest } from '../mock/server.js'
import { isMockOffline } from '../mock/offline.js'
import { setConnected } from './connection.js'

// Виды ошибок. По виду экран решает, что показать пользователю.
export const ERROR_KIND = {
  NETWORK: 'network', // нет связи с сервером (сеть, сервер выключен, CORS)
  TIMEOUT: 'timeout', // сервер не ответил за REQUEST_TIMEOUT_MS
  HTTP: 'http', // ответ пришёл, но HTTP-статус не 200 (404, 500...)
  BAD_RESPONSE: 'bad_response', // HTTP 200, но в теле не тот JSON, что ожидали
  API: 'api', // JSON правильный, но status отрицательный (-2, -3, -4...)
}

// -------------------------------------------------------------
// Что делать, если сервер ответил -2 (токен недействителен).
// Ответ -2 может прийти на ЛЮБОЙ запрос (список приборов, поиск...),
// и реакция всегда одна: выйти на форму входа. Чтобы не писать
// эту проверку в каждом экране, AuthProvider один раз сообщает
// сюда свою функцию выхода, а apiRequest вызывает её сам.
// -------------------------------------------------------------
let invalidTokenHandler = null

export function setInvalidTokenHandler(handler) {
  invalidTokenHandler = handler
}

// Сообщить о -2 (используют apiRequest и поток live).
// ?.() — «вызвать, если функция задана».
export function reportInvalidToken() {
  invalidTokenHandler?.()
}

// Ошибка запроса. Это обычная ошибка JavaScript (Error) с доп. полями:
//   kind       — вид ошибки (из ERROR_KIND);
//   status     — код из JSON (-1, -2...), только для kind = API;
//   httpStatus — HTTP-статус (404, 500...), только для kind = HTTP.
// class ... extends Error — «наш вид ошибки на основе стандартной».
export class ApiError extends Error {
  constructor(kind, { status = null, httpStatus = null, message = '' } = {}) {
    super(message || kind) // текст ошибки (виден в консоли F12)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.httpStatus = httpStatus
  }

  // Токен недействителен (-2). Такая ошибка во всех эндпойнтах
  // означает одно: стереть токен и показать форму входа.
  // get — «свойство-вычисление»: пишем error.isInvalidToken без скобок.
  get isInvalidToken() {
    return this.kind === ERROR_KIND.API && this.status === -2
  }
}

// -------------------------------------------------------------
// apiRequest — отправить запрос и получить ответ.
//
//   endpoint — адрес из ENDPOINTS, например ENDPOINTS.DEVICE_LIST;
//   body     — поля запроса БЕЗ токена, например { session_id: 123 };
//   options.withToken — добавлять ли токен (false только для login).
//
// Возвращает JSON ответа (при status: 0).
// При любой проблеме бросает ApiError — вызывающий код ловит её
// через try/catch и решает, что показать.
//
// Пример:
//   const data = await apiRequest(ENDPOINTS.DEVICE_LIST)
//   console.log(data.devices)
// -------------------------------------------------------------
export async function apiRequest(endpoint, body = {}, { withToken = true } = {}) {
  // { ...body, token } — новый объект: все поля body плюс поле token.
  const requestBody = withToken ? { ...body, token: getToken() } : body

  // Отправляем туда, куда указывает переключатель в config.js.
  let json
  try {
    json = USE_MOCK
      ? await sendToMock(endpoint, requestBody)
      : await sendToServer(endpoint, requestBody)
  } catch (error) {
    // Нет связи или таймаут — погасить индикатор связи в шапке.
    if (error.kind === ERROR_KIND.NETWORK || error.kind === ERROR_KIND.TIMEOUT) {
      setConnected(false)
    }
    throw error
  }
  // Ответ пришёл — связь есть.
  setConnected(true)

  // Шаг 3: смотрим status в JSON.
  // typeof ... !== 'number' — поля status нет или там не число:
  // сервер прислал что-то не по документу.
  if (typeof json?.status !== 'number') {
    throw new ApiError(ERROR_KIND.BAD_RESPONSE, { message: 'В ответе нет поля status' })
  }
  if (json.status !== 0) {
    // -2 на запрос с токеном — сообщить AuthProvider (он выведет на вход).
    if (json.status === -2 && withToken) {
      reportInvalidToken()
    }
    throw new ApiError(ERROR_KIND.API, { status: json.status, message: json.message })
  }

  return json
}

// -------------------------------------------------------------
// Отправка на настоящий сервер через fetch.
// -------------------------------------------------------------
async function sendToServer(endpoint, body) {
  let response

  // Шаг 1: дошёл ли запрос и пришёл ли ответ.
  try {
    response = await fetch(API_BASE_URL + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), // объект -> текст JSON
      // Через REQUEST_TIMEOUT_MS браузер сам прервёт запрос
      // и fetch бросит ошибку с именем 'TimeoutError'.
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new ApiError(ERROR_KIND.TIMEOUT)
    }
    // Остальное — нет связи: сеть, сервер недоступен, CORS.
    throw new ApiError(ERROR_KIND.NETWORK, { message: error.message })
  }

  // Шаг 2: HTTP-статус. response.ok — true для статусов 200–299.
  if (!response.ok) {
    throw new ApiError(ERROR_KIND.HTTP, { httpStatus: response.status })
  }

  // Читаем тело и разбираем JSON (текст -> объект).
  // Ошибка здесь — тело не JSON, либо таймаут истёк, пока тело догружалось.
  try {
    return await response.json()
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new ApiError(ERROR_KIND.TIMEOUT)
    }
    throw new ApiError(ERROR_KIND.BAD_RESPONSE, { message: 'Ответ не является JSON' })
  }
}

// -------------------------------------------------------------
// Отправка на mock-сервер.
// Ведём себя как настоящий сервер: ждём задержку и пропускаем
// запрос и ответ через JSON.stringify / JSON.parse — так же, как
// они пошли бы по сети. Это ловит ошибки, которые иначе вылезли бы
// только с настоящим сервером (например, в запрос попала дата-объект
// вместо строки).
// -------------------------------------------------------------
async function sendToMock(endpoint, body) {
  // Пауза: new Promise + setTimeout — «подождать N миллисекунд».
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS))

  // Включён «обрыв связи» (кнопка на /dev) — как будто сервер недоступен.
  if (isMockOffline()) {
    throw new ApiError(ERROR_KIND.NETWORK, { message: 'mock: нет связи' })
  }

  const requestCopy = JSON.parse(JSON.stringify(body))
  const response = await mockRequest(endpoint, requestCopy)
  return JSON.parse(JSON.stringify(response))
}