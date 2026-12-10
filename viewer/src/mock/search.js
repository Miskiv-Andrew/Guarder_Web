// =============================================================
// Mock: поиск измерений по общему объекту фильтров
// (документ API, «Общие правила»; эндпойнты №9, №10, №12).
//
//   filters = {
//     date_from:   '2026-12-01 08:00:00',  // обязательно
//     date_to:     '2026-12-01 18:00:00',  // обязательно
//     only_exceed: false,                  // true — только выше порога
//     area:        null | { type: 'polygon', points: [[lat, lon], ...] },
//     user_id:     null | 15,
//     serial:      null | 'SN100001',
//   }
//
// Область — всегда многоугольник (список вершин). Круг, квадрат и
// треугольник Viewer сам переводит в многоугольник перед отправкой.
// =============================================================

import dayjs from 'dayjs'

import { MEASUREMENTS, THRESHOLD, formatTime } from './data.js'

// Строка времени в формате сервера и правильная ли она.
// dayjs(строка, формат, true) понимает только этот формат;
// isValid() — true, если дата настоящая (не «2026-13-45»).
const TIME_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
function isTimeString(value) {
  return typeof value === 'string' && TIME_RE.test(value) && dayjs(value).isValid()
}

// Правильная ли пара координат [широта, долгота].
function isLatLon(pair) {
  return (
    Array.isArray(pair) &&
    pair.length === 2 &&
    typeof pair[0] === 'number' &&
    typeof pair[1] === 'number' &&
    Math.abs(pair[0]) <= 90 &&
    Math.abs(pair[1]) <= 180
  )
}

// Проверить фильтры. Возвращает true, если всё по документу.
// Иначе сервер отвечает -4 invalid filters.
export function validFilters(filters) {
  if (!filters || typeof filters !== 'object') return false
  const { date_from, date_to, only_exceed, area, user_id, serial } = filters

  if (!isTimeString(date_from) || !isTimeString(date_to)) return false
  // Строки этого формата можно сравнивать как текст.
  if (date_from > date_to) return false
  if (only_exceed !== undefined && typeof only_exceed !== 'boolean') return false
  if (user_id != null && typeof user_id !== 'number') return false
  if (serial != null && typeof serial !== 'string') return false

  if (area != null) {
    // Многоугольник: не меньше трёх вершин, каждая — [широта, долгота].
    if (area.type !== 'polygon' || !Array.isArray(area.points)) return false
    if (area.points.length < 3 || !area.points.every(isLatLon)) return false
  }
  return true
}

// Лежит ли точка внутри многоугольника.
// Способ «луча»: из точки ведём линию вправо и считаем, сколько раз она
// пересекает стороны многоугольника. Нечётное число — точка внутри.
function insidePolygon(lat, lon, points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [latI, lonI] = points[i]
    const [latJ, lonJ] = points[j]
    const crosses =
      latI > lat !== latJ > lat && lon < ((lonJ - lonI) * (lat - latI)) / (latJ - latI) + lonI
    if (crosses) inside = !inside
  }
  return inside
}

// Найти измерения по фильтрам (фильтры уже проверены).
// Возвращает массив измерений mock (время — числом).
export function findMeasurements(filters) {
  const from = dayjs(filters.date_from).valueOf()
  // date_to — включительно, с точностью до секунды: «до 18:00:00»
  // включает и 18:00:00.999.
  const to = dayjs(filters.date_to).valueOf() + 999
  const area = filters.area

  return MEASUREMENTS.filter((m) => {
    if (m.time < from || m.time > to) return false
    if (filters.only_exceed && !(m.value > THRESHOLD)) return false
    if (filters.user_id != null && m.user_id !== filters.user_id) return false
    if (filters.serial != null && m.serial !== filters.serial) return false
    if (area) {
      // Без GPS нельзя сказать, в области ли точка, — не подходит.
      if (m.lat == null || m.lon == null) return false
      if (!insidePolygon(m.lat, m.lon, area.points)) return false
    }
    return true
  })
}

// Упорядочить по sort из запроса (№9, №12). Возвращает новый массив.
//   time_desc — новые сначала; time_asc — старые сначала;
//   value_desc — большие значения сначала (при равных — новые сначала).
export function sortMeasurements(list, sort) {
  const copy = [...list]
  if (sort === 'time_asc') return copy.sort((a, b) => a.time - b.time)
  if (sort === 'value_desc') return copy.sort((a, b) => b.value - a.value || b.time - a.time)
  return copy.sort((a, b) => b.time - a.time)
}

// Измерение mock -> строка таблицы в ответе №9.
export function toListItem(m) {
  return {
    id: m.id,
    time: formatTime(m.time),
    lat: m.lat,
    lon: m.lon,
    value: m.value,
    user_id: m.user_id,
    serial: m.serial,
    session_id: m.session_id,
  }
}


// ---------------- Карта (№10): точки и группы ----------------

// Если в видимой области точек не больше этого — отдаём все точки,
// иначе объединяем близкие в группы.
const MAP_MAX_POINTS = 300

// Размер ячейки группировки — примерно столько пикселей на экране.
const CLUSTER_CELL_PX = 60

// Правильная ли видимая область { south, west, north, east }.
export function validBounds(b) {
  return (
    b != null &&
    ['south', 'west', 'north', 'east'].every((k) => typeof b[k] === 'number') &&
    b.south <= b.north &&
    b.west <= b.east
  )
}

// Точки и группы для карты.
//   found  — найденные по фильтрам измерения;
//   bounds — видимая область; zoom — масштаб карты.
// Возвращает { points, clusters } — как в ответе №10.
export function mapPointsAndClusters(found, bounds, zoom) {
  // Только с GPS и в видимой области.
  const visible = found.filter(
    (m) =>
      m.lat != null &&
      m.lon != null &&
      m.lat >= bounds.south &&
      m.lat <= bounds.north &&
      m.lon >= bounds.west &&
      m.lon <= bounds.east,
  )

  const toPoint = (m) => ({ id: m.id, lat: m.lat, lon: m.lon, value: m.value })
  if (visible.length <= MAP_MAX_POINTS) {
    return { points: visible.map(toPoint), clusters: [] }
  }

  // Сетка: при масштабе zoom весь мир (360° долготы) — 256 * 2^zoom пикселей.
  // Ячейка — CLUSTER_CELL_PX пикселей, переведённых в градусы.
  const cellDeg = (360 / (256 * 2 ** zoom)) * CLUSTER_CELL_PX
  const cells = new Map() // «номер ячейки» -> измерения в ней
  for (const m of visible) {
    const key = `${Math.floor(m.lat / cellDeg)}:${Math.floor(m.lon / cellDeg)}`
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(m)
  }

  const points = []
  const clusters = []
  for (const list of cells.values()) {
    // Одна точка в ячейке — отдаём как точку, не как группу.
    if (list.length === 1) {
      points.push(toPoint(list[0]))
      continue
    }
    // Группа — в среднем месте своих точек.
    const lat = list.reduce((sum, m) => sum + m.lat, 0) / list.length
    const lon = list.reduce((sum, m) => sum + m.lon, 0) / list.length
    const maxValue = Math.max(...list.map((m) => m.value))
    clusters.push({
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      count: list.length,
      max_value: maxValue,
      has_exceed: maxValue > THRESHOLD,
    })
  }
  return { points, clusters }
}


// ---------------- Выгрузка CSV (№12) ----------------

// Число для Excel с украинскими настройками: дробная часть — через запятую.
function csvNumber(value, digits) {
  return value == null ? '' : value.toFixed(digits).replace('.', ',')
}

// Собрать CSV-файл, как в документе API:
//   - первая строка — заголовки;
//   - разделитель столбцов «;»;
//   - в начале — BOM (невидимый знак \uFEFF): по нему Excel понимает,
//     что файл в UTF-8, и не искажает кириллицу;
//   - строки разделены \r\n — так принято в CSV для Windows.
//   list      — найденные и упорядоченные измерения mock;
//   nameById  — функция: имя сотрудника по user_id.
export function buildCsv(list, nameById) {
  const header = 'Время;Сотрудник;Прибор;Широта;Долгота;Уровень, мкЗв/ч;Сессия'
  const rows = list.map((m) =>
    [
      formatTime(m.time),
      nameById(m.user_id),
      m.serial,
      csvNumber(m.lat, 6),
      csvNumber(m.lon, 6),
      csvNumber(m.value, 2),
      m.session_id,
    ].join(';'),
  )
  return '\uFEFF' + [header, ...rows].join('\r\n') + '\r\n'
}