// =============================================================
// Mock: таблица токенов — то, что настоящий сервер хранит у себя
// (мы разбирали это на эндпойнте logout).
//
//   токен -> { кто вошёл (логин), до какого времени действует }
//
// Где хранить таблицу.
// Настоящий сервер живёт отдельно от браузера: F5 в браузере
// его не трогает, и токены остаются. А mock живёт ВНУТРИ страницы:
// после F5 вся память страницы стирается. Если бы таблица была
// только в памяти, после F5 любой ping получал бы -2, и проверить
// «F5 без повторного входа» было бы невозможно.
//
// Поэтому таблицу кладём в localStorage. В отличие от
// sessionStorage, он общий для всех вкладок и переживает F5 —
// то есть ведёт себя как память отдельного сервера.
// =============================================================

const STORAGE_KEY = 'gv-mock-tokens'

// Срок жизни токена, секунды (30 минут — настройка сервера).
export const TOKEN_LIFETIME_SEC = 30 * 60

// Прочитать таблицу из localStorage.
// Если там пусто или хранилище недоступно — пустая таблица {}.
function loadTable() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
  } catch {
    return {}
  }
}

// Записать таблицу в localStorage.
// Заодно выбрасываем просроченные токены, чтобы таблица не росла.
function saveTable(table) {
  const now = Date.now()
  for (const token of Object.keys(table)) {
    if (table[token].expiresAt <= now) {
      delete table[token]
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(table))
  } catch {
    // Хранилище недоступно — таблица проживёт только до F5.
  }
}

// Таблица в памяти; при каждом изменении сохраняем её в хранилище.
const table = loadTable()

// Выдать новый токен для пользователя с логином login.
export function createToken(login) {
  // crypto.randomUUID() — встроенная в браузер функция,
  // даёт случайную строку вида '3b241101-e2bb-4255-8caf-4136c566a962'.
  // Подобрать такую строку перебором невозможно.
  const token = crypto.randomUUID()
  table[token] = { login, expiresAt: Date.now() + TOKEN_LIFETIME_SEC * 1000 }
  saveTable(table)
  return token
}

// Найти токен. Возвращает логин владельца или null,
// если такого токена нет или его срок истёк.
export function findToken(token) {
  const entry = table[token]
  if (!entry || entry.expiresAt <= Date.now()) {
    return null
  }
  return entry.login
}

// Продлить токен ещё на TOKEN_LIFETIME_SEC (это делает ping).
export function extendToken(token) {
  if (table[token]) {
    table[token].expiresAt = Date.now() + TOKEN_LIFETIME_SEC * 1000
    saveTable(table)
  }
}

// Отозвать токен (logout): удалить из таблицы.
// Отзывается только этот токен — другие входы того же
// пользователя (другой компьютер) продолжают работать.
export function revokeToken(token) {
  delete table[token]
  saveTable(table)
}