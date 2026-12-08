// =============================================================
// Mock-сервер — поддельный сервер внутри браузера.
//
// Отвечает строго по документу info/Guarder_Viewer_API.docx:
// те же поля, те же коды status. Когда появится настоящий сервер,
// в src/api/config.js ставим USE_MOCK = false, и экраны
// переделывать не нужно.
//
// Сейчас реализованы эндпойнты №1–5:
//   login, logout, device/list, ping, user/directory.
// Остальные отвечают -7 «не реализован» — добавим на своих этапах.
// =============================================================

import { ENDPOINTS } from '../api/config.js'
import { ACCOUNTS, EMPLOYEES, DEVICES, THRESHOLD } from './data.js'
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