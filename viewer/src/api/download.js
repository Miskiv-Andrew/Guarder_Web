// =============================================================
// Скачивание файла с сервера — выгрузка CSV (№12).
//
// Ответ №12 — не JSON, а файл, поэтому обычный apiRequest не подходит
// (как и для потока live, см. stream.js). Общие правила те же:
//   - POST, тело JSON, токен в теле;
//   - нет связи / таймаут / HTTP не 200 — ApiError;
//   - ошибку сервер присылает обычным JSON-ответом ({ status: -4 } и т.п.).
//
//   await downloadFile(ENDPOINTS.MEASUREMENTS_EXPORT, { filters, sort })
//
// Если всё в порядке — браузер сохраняет файл (как обычное скачивание).
// Иначе — бросает ApiError.
// =============================================================

import { USE_MOCK, API_BASE_URL, MOCK_DELAY_MS } from './config.js'
import { ApiError, ERROR_KIND, reportInvalidToken } from './client.js'
import { getToken } from './tokenStorage.js'
import { setConnected } from './connection.js'
import { mockExport } from '../mock/server.js'
import { isMockOffline } from '../mock/offline.js'

// Сколько ждать ответа, миллисекунды. Большой результат сервер может
// собирать долго, поэтому — дольше обычного запроса (1 минута).
const DOWNLOAD_TIMEOUT_MS = 60 * 1000

// Имя файла, если сервер его не прислал.
const DEFAULT_FILENAME = 'guarder.csv'

export async function downloadFile(endpoint, body) {
  const requestBody = { ...body, token: getToken() }

  let file
  try {
    file = USE_MOCK
      ? await fromMock(requestBody)
      : await fromServer(endpoint, requestBody)
  } catch (error) {
    if (error.kind === ERROR_KIND.NETWORK || error.kind === ERROR_KIND.TIMEOUT) {
      setConnected(false)
    }
    throw error
  }
  setConnected(true)

  saveFile(file.blob, file.filename)
}

// Ошибка JSON-ответом -> ApiError (и -2 — сообщить AuthProvider).
function statusError(json) {
  if (json?.status === -2) reportInvalidToken()
  return new ApiError(ERROR_KIND.API, { status: json?.status ?? null, message: json?.message })
}

// --- Настоящий сервер ---
async function fromServer(endpoint, body) {
  let response
  try {
    response = await fetch(API_BASE_URL + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    })
  } catch (error) {
    if (error.name === 'TimeoutError') throw new ApiError(ERROR_KIND.TIMEOUT)
    throw new ApiError(ERROR_KIND.NETWORK, { message: error.message })
  }

  if (!response.ok) {
    throw new ApiError(ERROR_KIND.HTTP, { httpStatus: response.status })
  }

  // Ответ JSON — значит, это ошибка, а не файл.
  if ((response.headers.get('Content-Type') ?? '').includes('application/json')) {
    let json
    try {
      json = await response.json()
    } catch {
      throw new ApiError(ERROR_KIND.BAD_RESPONSE, { message: 'Ответ не является JSON' })
    }
    throw statusError(json)
  }

  // blob() — получить тело ответа целиком как файл (байты).
  let blob
  try {
    blob = await response.blob()
  } catch (error) {
    if (error.name === 'TimeoutError') throw new ApiError(ERROR_KIND.TIMEOUT)
    throw new ApiError(ERROR_KIND.NETWORK, { message: error.message })
  }
  return { blob, filename: filenameFrom(response.headers.get('Content-Disposition')) }
}

// Имя файла из заголовка: attachment; filename="guarder_2026-12-07.csv"
function filenameFrom(header) {
  const match = /filename="?([^";]+)"?/i.exec(header ?? '')
  return match ? match[1] : DEFAULT_FILENAME
}

// --- Mock ---
async function fromMock(body) {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS))
  if (isMockOffline()) {
    throw new ApiError(ERROR_KIND.NETWORK, { message: 'mock: нет связи' })
  }
  // Как по сети: запрос — через JSON.
  const result = mockExport(JSON.parse(JSON.stringify(body)))
  if (result.json) throw statusError(result.json)

  // Blob — «файл в памяти браузера» из текста.
  const blob = new Blob([result.file.content], { type: result.file.type })
  return { blob, filename: result.file.filename }
}

// --- Сохранить файл ---
// Стандартный приём: временная ссылка на файл в памяти и «клик» по ней.
// Браузер скачивает файл так же, как по обычной ссылке.
function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Освободить память чуть позже — когда браузер уже начал скачивание.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}