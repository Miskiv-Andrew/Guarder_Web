// =============================================================
// Mock-сервер — поддельный сервер внутри браузера.
//
// Отвечает строго по документу info/Guarder_Viewer_API.docx:
// те же поля, те же коды status. Когда появится настоящий сервер,
// в src/api/config.js ставим USE_MOCK = false, и экраны
// переделывать не нужно.
//

// Реализованы все эндпойнты Viewer, №1–12:
//   login, logout, device/list, ping, user/directory, session/active,
//   live/stream (функция mockOpenStream ниже), session/track,
//   measurements/list, measurements/map, measurements/get,
//   measurements/export (функция mockExport в самом конце файла).
// На неизвестный адрес mock отвечает -7.

import { ENDPOINTS } from '../api/config.js'
import { ACCOUNTS, EMPLOYEES, DEVICES, SESSIONS, MEASUREMENTS, THRESHOLD, formatTime } from './data.js'
import { ensureLiveRunning, currentEventId, eventsAfter, subscribe } from './live.js'
import { isMockOffline } from './offline.js'
import {
  validFilters,
  findMeasurements,
  sortMeasurements,
  toListItem,
  validBounds,
  mapPointsAndClusters,
  buildCsv,
} from './search.js'
import {
  TOKEN_LIFETIME_SEC,
  createToken,
  findToken,
  extendToken,
  revokeToken,
} from './tokens.js'

// ---------------- Общие ответы-ошибки ----------------
// Тексты — как в документе API.

const POST_READ_ERROR = { status: -1, message: 'post read error' }
const INVALID_TOKEN = { status: -2, message: 'invalid token' }
const ACCESS_DENIED = { status: -3, message: 'access denied' }

// Роли, которым разрешён Viewer: 0 — админ, 2 — руководитель.
const WEB_ROLES = [0, 2]

// ---------------- Проверка токена ----------------
// Её делает каждый эндпойнт, кроме login.
//
// Возвращает объект с одним из двух полей:
//   { account } — токен в порядке, account — кто вошёл;
//   { error }   — готовый ответ-ошибка (-2 или -3).
//
// В обработчике это выглядит так:
//   const auth = authorize(body)
//   if (auth.error) return auth.error
//   ... дальше работаем с auth.account ...
function authorize(body) {
  const login = findToken(body.token)
  if (!login) {
    return { error: INVALID_TOKEN }
  }
  const account = ACCOUNTS.find((a) => a.login === login)
  if (!account || !WEB_ROLES.includes(account.user.role)) {
    return { error: ACCESS_DENIED }
  }
  return { account }
}

// Данные пользователя — общая часть ответа login и ping.
function userInfo(account) {
  return {
    expires_in: TOKEN_LIFETIME_SEC,
    user: account.user,
    settings: {
      threshold: THRESHOLD,
      can_edit_threshold: account.can_edit_threshold,
    },
  }
}

// ---------------- Обработчики ----------------
// Каждый получает тело запроса (body) и возвращает JSON ответа.

// №1. Вход.
function login(body) {
  // Нет логина или пароля (или они не строки) — запрос «не прочитан».
  if (typeof body.login !== 'string' || typeof body.password !== 'string') {
    return POST_READ_ERROR
  }

  const account = ACCOUNTS.find((a) => a.login === body.login)
  if (!account || account.password !== body.password) {
    return { status: -4, message: 'wrong login or password' }
  }

  // Пароль верный, но роль не допускается во Viewer.
  if (body.client === 'web' && !WEB_ROLES.includes(account.user.role)) {
    return { status: -5, message: 'role has no access to web' }
  }

  // { status: 0, token, ...userInfo(account) } —
  // ...userInfo() «раскладывает» поля expires_in, user, settings
  // в этот же объект.
  return { status: 0, token: createToken(account.login), ...userInfo(account) }
}

// №2. Выход.
function logout(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  revokeToken(body.token)
  return { status: 0 }
}

// №3. Список приборов.
function deviceList(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  return { status: 0, devices: DEVICES }
}

// №4. Продление токена + данные пользователя.
function ping(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  extendToken(body.token)
  return { status: 0, ...userInfo(auth.account) }
}

// №5. Справочник сотрудников (только id и имя).
function userDirectory(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  return { status: 0, users: EMPLOYEES }
}

// №6. Открытые сессии — начальная картина для Live.
function sessionActive(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  // Live открыли — запускаем «жизнь» (новые измерения, смены).
  ensureLiveRunning()

  // Открытая сессия — та, у которой нет времени закрытия.
  const sessions = SESSIONS.filter((s) => s.closed_at === null).map((s) => {
    // Последнее измерение сессии; .at(-1) — последний элемент массива.
    // У только что начатой сессии измерений нет — тогда null.
    const last = s.points.at(-1) ?? null
    return {
      session_id: s.session_id,
      user_id: s.user_id,
      // Имя берём из справочника сотрудников по user_id.
      user_name: EMPLOYEES.find((e) => e.id === s.user_id)?.name ?? '?',
      serial: s.serial,
      started_at: formatTime(s.started_at),
      max_value: s.max_value,
      last: last && {
        lat: last.lat,
        lon: last.lon,
        value: last.value,
        time: formatTime(last.time),
      },
    }
  })

  return {
    status: 0,
    server_time: formatTime(Date.now()),
    // Номер последнего события: с него Viewer подключится к потоку (№7).
    last_event_id: currentEventId(),
    sessions,
  }
}

// №8. Маршрут сессии: точки по времени, начиная с from (или все).
function sessionTrack(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  const session = SESSIONS.find((s) => s.session_id === body.session_id)
  if (!session) {
    return { status: -4, message: 'session not found' }
  }

  // from — строка времени или null. Строки «ГГГГ-ММ-ДД ЧЧ:ММ:СС»
  // можно сравнивать как текст: порядок букв совпадает с порядком времени.
  const points = session.points
    .map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, value: p.value, time: formatTime(p.time) }))
    .filter((p) => body.from == null || p.time >= body.from)

  return { status: 0, session_id: session.session_id, points }
}

// №9. Поиск измерений: таблица результатов, по частям.
// Сколько строк отдавать за раз, если limit не задан или слишком большой.
const LIST_DEFAULT_LIMIT = 100
const LIST_MAX_LIMIT = 1000

function measurementsList(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  if (!validFilters(body.filters)) {
    return { status: -4, message: 'invalid filters' }
  }

  // cursor в mock — номер первой строки следующей части (строкой).
  // Настоящий сервер может устроить его как угодно: Viewer только
  // передаёт обратно то, что получил в next_cursor.
  const start = body.cursor == null ? 0 : Number(body.cursor)
  if (!Number.isInteger(start) || start < 0) {
    return { status: -4, message: 'invalid cursor' }
  }
  const limit = Math.min(body.limit ?? LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT)

  const found = sortMeasurements(findMeasurements(body.filters), body.sort)
  const end = start + limit

  return {
    status: 0,
    total: found.length,
    next_cursor: end < found.length ? String(end) : null,
    items: found.slice(start, end).map(toListItem),
  }
}

// №10. Точки и группы точек для карты в видимой области.
function measurementsMap(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  if (!validFilters(body.filters) || !validBounds(body.bounds) || typeof body.zoom !== 'number') {
    return { status: -4, message: 'invalid filters' }
  }

  const found = findMeasurements(body.filters)
  return { status: 0, ...mapPointsAndClusters(found, body.bounds, body.zoom) }
}

// №11. Все данные одного измерения.
function measurementsGet(body) {
  const auth = authorize(body)
  if (auth.error) return auth.error

  const m = MEASUREMENTS.find((item) => item.id === body.id)
  if (!m) {
    return { status: -4, message: 'measurement not found' }
  }
  const session = SESSIONS.find((s) => s.session_id === m.session_id)

  return {
    status: 0,
    measurement: {
      ...toListItem(m),
      user_name: EMPLOYEES.find((e) => e.id === m.user_id)?.name ?? '?',
      device_name: DEVICES.find((d) => d.serial === m.serial)?.name ?? '?',
      session_started_at: session ? formatTime(session.started_at) : null,
      // В mock пакетов нет — придумываем номер по номеру сессии.
      package_id: `pkg_${m.session_id}`,
    },
  }
}

// ---------------- Таблица обработчиков ----------------
// «адрес эндпойнта -> функция-обработчик».
// [ENDPOINTS.LOGIN]: — квадратные скобки означают «ключом объекта
// будет значение константы», то есть '/api/user/login'.
const handlers = {
  [ENDPOINTS.LOGIN]: login,
  [ENDPOINTS.LOGOUT]: logout,
  [ENDPOINTS.DEVICE_LIST]: deviceList,
  [ENDPOINTS.PING]: ping,
  [ENDPOINTS.USER_DIRECTORY]: userDirectory,
  [ENDPOINTS.SESSION_ACTIVE]: sessionActive,
  [ENDPOINTS.SESSION_TRACK]: sessionTrack,
  [ENDPOINTS.MEASUREMENTS_LIST]: measurementsList,
  [ENDPOINTS.MEASUREMENTS_MAP]: measurementsMap,
  [ENDPOINTS.MEASUREMENTS_GET]: measurementsGet,
}

// Обработать запрос: найти обработчик по адресу и вызвать его.
export async function mockRequest(endpoint, body) {
  const handler = handlers[endpoint]

  // Обработчика нет — отвечаем общей ошибкой -7 (all others).
  if (!handler) {
    return { status: -7, message: `mock: ${endpoint} не реализован` }
  }

  return handler(body)
}

// =============================================================
// №7. Поток live (mock).
//
// Настоящий сервер держит соединение открытым и пишет в него
// строки JSON. Здесь то же самое, но без сети:
//   onLine(строка)    — «пришла строка» (одно событие);
//   onClose(ответ)    — поток закрылся: ответ — JSON-ошибка
//                       ДО начала потока ({ status: -2 } / { status: -4 }),
//                       или null — связь оборвалась.
// Возвращает функцию «закрыть поток» (Viewer ушёл с экрана Live).
// =============================================================

// Служебная строка «я на связи», если событий нет (как в документе API).
const STREAM_PING_MS = 30 * 1000

// Как часто mock проверяет, не включён ли «обрыв связи» (/dev).
const OFFLINE_CHECK_MS = 1000

export function mockOpenStream(body, { onLine, onClose }) {
  let closed = false
  let unsubscribe = () => {}
  let pingTimer = null
  let offlineTimer = null

  function stop() {
    closed = true
    unsubscribe()
    clearInterval(pingTimer)
    clearInterval(offlineTimer)
  }

  // Ответ приходит не мгновенно — как по сети.
  setTimeout(() => {
    if (closed) return

    if (isMockOffline()) {
      stop()
      onClose(null)
      return
    }

    // Ошибки — обычным JSON-ответом до начала потока.
    const auth = authorize(body)
    if (auth.error) {
      stop()
      onClose(auth.error)
      return
    }
    ensureLiveRunning()
    const missed = eventsAfter(body.last_event_id)
    if (missed === null) {
      stop()
      onClose({ status: -4, message: 'last_event_id too old' })
      return
    }

    // 1. Сначала — всё, что Viewer пропустил после last_event_id.
    missed.forEach((event) => onLine(JSON.stringify(event)))

    // 2. Дальше — новые события по мере появления.
    unsubscribe = subscribe((event) => onLine(JSON.stringify(event)))

    // 3. Служебный ping раз в 30 секунд.
    pingTimer = setInterval(() => onLine(JSON.stringify({ type: 'ping' })), STREAM_PING_MS)

    // 4. Включили «обрыв связи» — поток рвётся.
    offlineTimer = setInterval(() => {
      if (isMockOffline()) {
        stop()
        onClose(null)
      }
    }, OFFLINE_CHECK_MS)
  }, 300)

  return stop
}


// =============================================================
// №12. Выгрузка CSV (mock).
//
// Настоящий сервер отвечает файлом (не JSON), а ошибку — обычным
// JSON-ответом. Здесь то же самое, без сети. Возвращает одно из двух:
//   { json }  — ошибка ({ status: -2 } и т.п.);
//   { file: { content, filename, type } } — файл.
// Вызывает её api/download.js (как поток live вызывает mockOpenStream).
// =============================================================
export function mockExport(body) {
  const auth = authorize(body)
  if (auth.error) return { json: auth.error }

  if (!validFilters(body.filters)) {
    return { json: { status: -4, message: 'invalid filters' } }
  }

  const found = sortMeasurements(findMeasurements(body.filters), body.sort)
  const nameById = (id) => EMPLOYEES.find((e) => e.id === id)?.name ?? ''

  return {
    file: {
      content: buildCsv(found, nameById),
      // Имя файла — как в примере документа: guarder_ГГГГ-ММ-ДД.csv
      filename: `guarder_${formatTime(Date.now()).slice(0, 10)}.csv`,
      type: 'text/csv',
    },
  }
}