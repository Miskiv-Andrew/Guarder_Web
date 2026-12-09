// =============================================================
// Генератор mock-данных: сотрудники, приборы, сессии, измерения.
//
// Данные создаются ОДИН раз — при первом импорте этого файла —
// и дальше живут в памяти браузера, пока страница открыта.
// Обработчики mock-сервера (шаг 3) берут их отсюда и отвечают
// по документу API.
//
// Что генерируем (район — Львов):
//   - 3 учётные записи для входа во Viewer: руководитель, админ,
//     таможенник (роль 1 — чтобы проверить, что его не пускают);
//   - 15 сотрудников и 15 приборов;
//   - архив за 7 прошедших дней: смены сотрудников с маршрутами;
//   - 8 сессий, открытых прямо сейчас (Live).
//
// Время внутри mock храним числом — миллисекунды (как Date.now()).
// В строку «2026-12-07 10:15:30» переводим только при ответе
// (функция formatTime ниже).
// =============================================================

import dayjs from 'dayjs'
import { createRandom } from './random.js'

// ---------------- Основные параметры ----------------

// Зерно генератора. Поменяй число — получишь другой набор данных.
const SEED = 2026

// Действующий порог, мкЗв/ч. Значение выше — превышение.
export const THRESHOLD = 0.3

// Архив — за сколько прошедших дней.
const ARCHIVE_DAYS = 7

// Сколько сотрудников сейчас в работе.
const ACTIVE_COUNT = 8

// Интервал измерений, секунды. Реальный прибор — раз в 10 секунд
// или реже; в mock берём 30, чтобы данных было поменьше
// (около 80 тысяч измерений) и браузер не тормозил.
const MEASURE_INTERVAL_SEC = 30

// Скорость пешехода, метры в секунду.
const WALK_SPEED_MS = 1.2

// Район: центр и границы Львова (широта, долгота).
// Маршруты не выходят за эти границы.
const AREA = {
  south: 49.8,
  north: 49.87,
  west: 23.96,
  east: 24.08,
}

// «Горячие точки» — места с повышенным фоном.
// peak — добавка к фону в центре точки (мкЗв/ч);
// radius — на каком расстоянии (м) добавка заметно спадает.
// Проходя рядом, сотрудник получит превышение — так в данных
// появляются реалистичные «пятна», которые удобно искать по области.
const HOTSPOTS = [
  { lat: 49.8397, lon: 23.9944, peak: 0.9, radius: 200 }, // район вокзала
  { lat: 49.8515, lon: 24.0352, peak: 0.6, radius: 250 }, // Подзамче
  { lat: 49.8125, lon: 24.0446, peak: 1.2, radius: 150 }, // Сихов
  { lat: 49.8335, lon: 24.0606, peak: 0.5, radius: 300 }, // Лычаков
]

// ---------------- Справочники ----------------

// Учётные записи для входа во Viewer (логин и пароль — для mock).
// can_edit_threshold — право менять порог (ставит админ в Admin-Panel).
export const ACCOUNTS = [
  {
    login: 'leader',
    password: 'leader',
    user: { id: 1, name: 'Петренко', role: 2 },
    can_edit_threshold: true,
  },
  {
    login: 'admin',
    password: 'admin',
    user: { id: 2, name: 'Адміністратор', role: 0 },
    can_edit_threshold: false,
  },
  {
    login: 'customs',
    password: 'customs',
    user: { id: 3, name: 'Митник', role: 1 },
    can_edit_threshold: false,
  },
]

// Сотрудники, которые ходят с приборами. id — с 11, чтобы
// не пересекаться с учётными записями выше.
const EMPLOYEE_NAMES = [
  'Іваненко', 'Коваленко', 'Бондаренко', 'Ткаченко', 'Кравченко',
  'Олійник', 'Шевченко', 'Мельник', 'Бойко', 'Савченко',
  'Мороз', 'Лисенко', 'Руденко', 'Гончар', 'Марченко',
]
export const EMPLOYEES = EMPLOYEE_NAMES.map((name, index) => ({
  id: 11 + index,
  name,
}))

// Приборы: SN100001 ... SN100015.
// padStart(2, '0') — дописать слева ноль до двух знаков: 1 -> '01'.
export const DEVICES = EMPLOYEES.map((_, index) => ({
  serial: `SN1000${String(index + 1).padStart(2, '0')}`,
  name: `ДКС-${String(index + 1).padStart(2, '0')}`,
}))

// ---------------- Вспомогательные функции ----------------

// Перевод времени из миллисекунд в строку для ответа сервера.
export function formatTime(ms) {
  return dayjs(ms).format('YYYY-MM-DD HH:mm:ss')
}

// Сколько градусов в метре. По широте — всегда ~111 км на градус,
// по долготе — меньше, и зависит от широты (на полюсе — ноль).
const METERS_PER_DEG_LAT = 111320
function metersPerDegLon(lat) {
  return METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)
}

// Расстояние между двумя точками в метрах (приближённо;
// для расстояний внутри города точности хватает).
function distanceMeters(lat1, lon1, lat2, lon2) {
  const dy = (lat2 - lat1) * METERS_PER_DEG_LAT
  const dx = (lon2 - lon1) * metersPerDegLon(lat1)
  return Math.sqrt(dx * dx + dy * dy)
}

// Округлить до N знаков после запятой.
function round(value, digits) {
  const k = 10 ** digits
  return Math.round(value * k) / k
}

// ---------------- Генерация ----------------

const rnd = createRandom(SEED)

// Уровень радиации в точке: фон + вклад горячих точек + шум.
// background — свой фон у каждой смены (0.10–0.16).
function levelAt(lat, lon, background) {
  let value = background
  for (const spot of HOTSPOTS) {
    const d = distanceMeters(lat, lon, spot.lat, spot.lon)
    // Чем дальше от центра, тем меньше добавка (кривая «колокол»).
    value += spot.peak * Math.exp(-(d * d) / (2 * spot.radius * spot.radius))
  }
  value *= rnd.between(0.9, 1.1) // шум ±10%
  return round(value, 2)
}

// «Пешеход»: случайная прогулка по городу.
// Хранит текущее положение и направление движения.
// Направление меняется плавно, поэтому маршрут похож на настоящий,
// а не на беспорядочные скачки.
function createWalker() {
  return {
    lat: rnd.between(AREA.south + 0.01, AREA.north - 0.01),
    lon: rnd.between(AREA.west + 0.01, AREA.east - 0.01),
    heading: rnd.between(0, 2 * Math.PI), // направление, радианы
  }
}

// Сдвинуть пешехода на seconds секунд ходьбы.
function stepWalker(walker, seconds) {
  walker.heading += rnd.between(-0.5, 0.5) // слегка повернуть
  const meters = WALK_SPEED_MS * seconds * rnd.between(0.3, 1.2)
  let lat = walker.lat + (Math.cos(walker.heading) * meters) / METERS_PER_DEG_LAT
  let lon = walker.lon + (Math.sin(walker.heading) * meters) / metersPerDegLon(walker.lat)

  // Дошёл до границы района — развернуть обратно.
  if (lat < AREA.south || lat > AREA.north || lon < AREA.west || lon > AREA.east) {
    walker.heading += Math.PI
    lat = walker.lat
    lon = walker.lon
  }
  walker.lat = lat
  walker.lon = lon
}

// Создать одну сессию (смену) с измерениями.
//   startMs — начало смены;
//   endMs   — время последнего измерения;
//   closed  — закрыта ли смена (архив) или ещё идёт (Live).
function createSession(employee, device, startMs, endMs, closed) {
  const walker = createWalker()
  const background = rnd.between(0.1, 0.16)
  const points = []

  // Первое измерение — через 10–60 секунд после начала смены.
  let t = startMs + rnd.int(10, 60) * 1000
  while (t <= endMs) {
    stepWalker(walker, MEASURE_INTERVAL_SEC)
    // Примерно в 1% измерений нет GPS — координаты null.
    const noGps = rnd.chance(0.01)
    points.push({
      id: 0, // настоящие номера раздадим позже, по порядку времени
      session_id: 0, // тоже позже
      user_id: employee.id,
      serial: device.serial,
      time: t,
      lat: noGps ? null : round(walker.lat, 6),
      lon: noGps ? null : round(walker.lon, 6),
      value: levelAt(walker.lat, walker.lon, background),
    })
    // Следующее измерение — через интервал ± 3 секунды.
    t += (MEASURE_INTERVAL_SEC + rnd.int(-3, 3)) * 1000
  }

  return {
    session_id: 0, // раздадим позже
    user_id: employee.id,
    serial: device.serial,
    started_at: startMs,
    // Закрытая смена: конец — чуть позже последнего измерения.
    closed_at: closed ? endMs + 60 * 1000 : null,
    points,
    // Состояние пешехода сохраняем: для открытых сессий
    // поток Live (этап Live) будет продолжать маршрут с этого места.
    walker,
    background,
  }
}

// Главная функция: создать все данные.
function generate() {
  const now = Date.now()
  const sessions = []
  const MINUTE = 60 * 1000
  const HOUR = 60 * MINUTE

  // --- Архив: прошедшие дни ---
  for (let day = ARCHIVE_DAYS; day >= 1; day--) {
    // Полночь того дня.
    const midnight = dayjs(now).subtract(day, 'day').startOf('day').valueOf()
    // Каждый день приборы раздаются заново, в случайном порядке.
    const devices = rnd.shuffle(DEVICES)

    EMPLOYEES.forEach((employee, index) => {
      // В смену выходят примерно 3 из 4 сотрудников.
      if (!rnd.chance(0.75)) return
      const start = midnight + 8 * HOUR + rnd.int(0, 60) * MINUTE // 8:00–9:00
      const end = start + rnd.int(7 * 60, 9 * 60) * MINUTE // 7–9 часов
      sessions.push(createSession(employee, devices[index], start, end, true))
    })
  }

  // --- Сейчас: открытые сессии (Live) ---
  const activeEmployees = rnd.shuffle(EMPLOYEES).slice(0, ACTIVE_COUNT)
  const activeDevices = rnd.shuffle(DEVICES).slice(0, ACTIVE_COUNT)

  activeEmployees.forEach((employee, index) => {
    const device = activeDevices[index]
    let start
    let lastPoint

    if (index === 0) {
      // Особый случай 1: «потерянный» оператор —
      // в работе 2 часа, но данных нет уже 15 минут (Б8: порог 10 минут).
      start = now - 2 * HOUR
      lastPoint = now - 15 * MINUTE
    } else if (index === 1) {
      // Особый случай 2: только что начал смену, измерений ещё нет
      // (в ответе session/active у него будет last: null).
      start = now - 20 * 1000
      lastPoint = start // точек не будет: первая — через 10–60 с, а уже «сейчас»
    } else {
      // Обычный случай: в работе от 30 минут до 5 часов, данные идут.
      start = now - rnd.int(30, 300) * MINUTE
      lastPoint = now
    }

    const session = createSession(employee, device, start, lastPoint, false)
    // «Потерянный» оператор и дальше молчит: поток Live (live.js)
    // не будет присылать ему новые измерения.
    session.silent = index === 0
    sessions.push(session)
  })

  // --- Номера сессий и измерений ---
  // На настоящем сервере номера растут по порядку записи в базу.
  // Повторяем это: сортируем по времени и нумеруем подряд.
  sessions.sort((a, b) => a.started_at - b.started_at)
  sessions.forEach((session, index) => {
    session.session_id = 101 + index
    session.points.forEach((point) => {
      point.session_id = session.session_id
    })
    // Максимум за сессию (нужен в session/active).
    // Math.max(...[]) = -Infinity, поэтому для пустой сессии — null.
    session.max_value = session.points.length
      ? Math.max(...session.points.map((p) => p.value))
      : null
  })

  // Все измерения одним списком, по времени.
  // flatMap — «склеить массивы точек всех сессий в один».
  const measurements = sessions.flatMap((s) => s.points)
  measurements.sort((a, b) => a.time - b.time)
  measurements.forEach((m, index) => {
    m.id = 5001 + index
  })

  return { sessions, measurements, generatedAt: now }
}

// Запускаем генерацию один раз — при загрузке файла.
const generated = generate()

// Все сессии (архивные и открытые), по времени начала.
// Точки внутри сессии — это те же объекты, что в MEASUREMENTS
// (не копии), поэтому данные нигде не расходятся.
export const SESSIONS = generated.sessions

// Все измерения, по времени.
export const MEASUREMENTS = generated.measurements

// ---------------- Продолжение данных в реальном времени ----------------
// Эти функции вызывает mock/live.js: «приборы» продолжают присылать
// измерения, смены начинаются и заканчиваются, пока страница открыта.

// Новое измерение открытой сессии в момент timeMs.
// Пешеход делает шаг с прошлого измерения (или с начала смены).
// Возвращает новое измерение (уже добавленное в сессию и в MEASUREMENTS).
export function addLiveMeasurement(session, timeMs) {
  const prevTime = session.points.at(-1)?.time ?? session.started_at
  stepWalker(session.walker, (timeMs - prevTime) / 1000)
  const noGps = rnd.chance(0.01)
  const point = {
    // Номер — следующий после последнего измерения в базе.
    id: (MEASUREMENTS.at(-1)?.id ?? 5000) + 1,
    session_id: session.session_id,
    user_id: session.user_id,
    serial: session.serial,
    time: timeMs,
    lat: noGps ? null : round(session.walker.lat, 6),
    lon: noGps ? null : round(session.walker.lon, 6),
    value: levelAt(session.walker.lat, session.walker.lon, session.background),
  }
  session.points.push(point)
  MEASUREMENTS.push(point)
  session.max_value = Math.max(session.max_value ?? 0, point.value)
  return point
}

// Начать новую смену в момент timeMs. Возвращает новую сессию.
export function startLiveSession(employee, device, timeMs) {
  const session = {
    session_id: SESSIONS.at(-1).session_id + 1,
    user_id: employee.id,
    serial: device.serial,
    started_at: timeMs,
    closed_at: null,
    points: [],
    walker: createWalker(),
    background: rnd.between(0.1, 0.16),
    max_value: null,
    silent: false,
  }
  SESSIONS.push(session)
  return session
}

// Генератор случайных чисел — тот же, что для архива (live.js
// решает с его помощью, кому начать или закончить смену).
export { rnd }


// Краткая сводка — чтобы глазами проверить, что получилось.
export const STATS = {
  generatedAt: formatTime(generated.generatedAt),
  employees: EMPLOYEES.length,
  devices: DEVICES.length,
  sessions: SESSIONS.length,
  activeSessions: SESSIONS.filter((s) => s.closed_at === null).length,
  measurements: MEASUREMENTS.length,
  exceedances: MEASUREMENTS.filter((m) => m.value > THRESHOLD).length,
  withoutGps: MEASUREMENTS.filter((m) => m.lat === null).length,
}