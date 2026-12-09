// =============================================================
// Mock: «жизнь» в реальном времени.
//
// Пока страница открыта, «приборы» продолжают работать:
//   - каждые TICK_MS секунд каждый оператор в работе присылает
//     новое измерение (кроме «потерянного» — он молчит);
//   - изредка кто-то заканчивает смену, а кто-то начинает новую.
//
// Каждое такое событие получает номер (event_id) и записывается
// в журнал событий. Из журнала поток live (№7) отдаёт события
// Viewer — в том числе пропущенные во время обрыва связи.
// =============================================================

import {
  SESSIONS,
  EMPLOYEES,
  DEVICES,
  formatTime,
  addLiveMeasurement,
  startLiveSession,
  rnd,
} from './data.js'

// Как часто «приборы» присылают измерения, миллисекунды.
const TICK_MS = 10 * 1000

// Сколько последних событий хранить в журнале. Если Viewer
// просит события старше — поток ответит -4 (слишком старые).
const LOG_LIMIT = 5000

// Вероятность за один тик: кто-то закончит / начнёт смену.
// 2% при тике раз в 10 с — примерно раз в 8 минут.
const CLOSE_CHANCE = 0.02
const START_CHANCE = 0.02

// Не закрывать смены, если в работе осталось столько или меньше.
const MIN_OPEN = 4

const log = [] // журнал событий
let lastEventId = 1000 // номер последнего события
const subscribers = new Set() // кто слушает новые события (открытые потоки)
let tickTimer = null

// Записать событие в журнал и разослать слушателям.
function emit(event) {
  lastEventId += 1
  const full = { event_id: lastEventId, ...event }
  log.push(full)
  if (log.length > LOG_LIMIT) log.shift() // shift — убрать самое старое
  subscribers.forEach((listener) => listener(full))
}

// Открытые сессии.
function openSessions() {
  return SESSIONS.filter((s) => s.closed_at === null)
}

// Один «тик» жизни.
function tick() {
  const now = Date.now()

  // 1. Новые измерения от всех, кто в работе и не молчит.
  for (const session of openSessions()) {
    if (session.silent) continue
    const p = addLiveMeasurement(session, now)
    emit({
      type: 'measurement',
      session_id: session.session_id,
      lat: p.lat,
      lon: p.lon,
      value: p.value,
      time: formatTime(p.time),
    })
  }

  // 2. Иногда кто-то заканчивает смену (кроме «молчащего» — он нужен для проверки Б8).
  const closable = openSessions().filter((s) => !s.silent)
  if (closable.length > MIN_OPEN && rnd.chance(CLOSE_CHANCE)) {
    const session = rnd.pick(closable)
    session.closed_at = now
    emit({ type: 'session_closed', session_id: session.session_id, closed_at: formatTime(now) })
  }

  // 3. Иногда свободный сотрудник с свободным прибором начинает смену.
  const busyUsers = openSessions().map((s) => s.user_id)
  const busySerials = openSessions().map((s) => s.serial)
  const freeEmployees = EMPLOYEES.filter((e) => !busyUsers.includes(e.id))
  const freeDevices = DEVICES.filter((d) => !busySerials.includes(d.serial))
  if (freeEmployees.length && freeDevices.length && rnd.chance(START_CHANCE)) {
    const employee = rnd.pick(freeEmployees)
    const session = startLiveSession(employee, rnd.pick(freeDevices), now)
    emit({
      type: 'session_started',
      session_id: session.session_id,
      user_id: employee.id,
      user_name: employee.name,
      serial: session.serial,
      started_at: formatTime(now),
    })
  }
}

// Запустить «жизнь», если ещё не запущена. Вызывается при первом
// обращении Viewer к Live (а не при загрузке файла), чтобы mock
// не тратил ресурсы, пока Live никто не открывал.
export function ensureLiveRunning() {
  if (tickTimer === null) {
    tickTimer = setInterval(tick, TICK_MS)
  }
}

// Номер последнего события (для ответа session/active).
export function currentEventId() {
  return lastEventId
}

// События после номера afterId.
// Возвращает массив событий или null, если нужных событий в журнале
// уже нет (журнал ограничен LOG_LIMIT) — тогда поток отвечает -4.
export function eventsAfter(afterId) {
  const oldest = log.length ? log[0].event_id : lastEventId + 1
  if (afterId < oldest - 1) return null
  return log.filter((e) => e.event_id > afterId)
}

// Подписаться на новые события. Возвращает функцию отписки.
export function subscribe(listener) {
  subscribers.add(listener)
  return () => subscribers.delete(listener)
}