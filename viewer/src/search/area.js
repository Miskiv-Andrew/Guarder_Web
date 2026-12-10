// =============================================================
// Область поиска (В3–В5).
//
// На сервер область уходит ВСЕГДА многоугольником (документ API):
//   { type: 'polygon', points: [[широта, долгота], ...] }
// Здесь — всё, что превращает ввод пользователя в такой многоугольник:
//   - фигуры (В5): круг, квадрат, равносторонний треугольник;
//   - список координат, введённый текстом (В3), с поиском ошибок.
// Вершины, поставленные кликами по карте (В4), уже готовый список.
// =============================================================

// Сколько вершин у многоугольника, которым заменяем круг.
// 24 — стороны срезают круг внутрь не больше чем на 0,9% радиуса.
export const CIRCLE_VERTICES = 24

// Наименьшее число вершин многоугольника.
export const MIN_VERTICES = 3

// Сколько знаков после запятой оставлять в координатах
// (6 знаков — точность около 10 сантиметров).
const COORD_DIGITS = 6

// Метров в одном градусе широты (почти одинаково по всей Земле).
const METERS_PER_DEG_LAT = 111320

// Сдвинуть точку center = [lat, lon] на dx метров на восток и
// dy метров на север. Для фигур размером с город точности хватает.
function offset([lat, lon], dx, dy) {
  const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)
  return [
    Number((lat + dy / METERS_PER_DEG_LAT).toFixed(COORD_DIGITS)),
    Number((lon + dx / metersPerDegLon).toFixed(COORD_DIGITS)),
  ]
}

// Правильный многоугольник: count вершин на окружности радиуса radius
// вокруг center. startDeg — угол первой вершины (0° — на восток,
// 90° — на север).
function regularPolygon(center, radius, count, startDeg) {
  const points = []
  for (let i = 0; i < count; i++) {
    const angle = ((startDeg + (360 / count) * i) * Math.PI) / 180
    points.push(offset(center, radius * Math.cos(angle), radius * Math.sin(angle)))
  }
  return points
}

// Фигуры (В5). center — [lat, lon]; size — в метрах:
//   circle   — радиус;
//   square   — сторона (стороны — с севера на юг и с запада на восток);
//   triangle — сторона (равносторонний, вершиной на север).
export const SHAPES = ['circle', 'square', 'triangle']

export function shapePolygon(shape, center, size) {
  if (shape === 'circle') {
    return regularPolygon(center, size, CIRCLE_VERTICES, 90)
  }
  if (shape === 'square') {
    // Вершины квадрата — на окружности радиусом в половину диагонали,
    // начиная с северо-восточного угла (45°).
    return regularPolygon(center, size / Math.SQRT2, 4, 45)
  }
  // Треугольник: вершины на окружности радиусом сторона / √3.
  return regularPolygon(center, size / Math.sqrt(3), 3, 90)
}

// Область для фильтров из списка вершин.
export function polygonArea(points) {
  return { type: 'polygon', points }
}

// -------------------------------------------------------------
// Разбор списка координат (В3).
//
// Пользователь пишет по одной паре на строку: «широта, долгота».
// Между числами — запятая, точка с запятой, пробел или табуляция;
// дробная часть — через точку. Пустые строки пропускаются.
// Можно вставить и готовый массив: [[49.84, 24.03], [49.85, 24.05], ...]
//
// Возвращает:
//   { points }  — всё правильно;
//   { error: { key, line } } — ошибка: key — ключ перевода текста ошибки,
//                              line — номер строки (с 1) или null.
// -------------------------------------------------------------

// Число в записи с точкой: 49.84, -24, +24.5
const NUMBER_RE = /^[+-]?\d+(\.\d+)?$/

// Проверить одну пару. Возвращает ключ ошибки или null.
function pairError(lat, lon) {
  if (Math.abs(lat) > 90) return 'search.area.errors.lat'
  if (Math.abs(lon) > 180) return 'search.area.errors.lon'
  return null
}

export function parseCoordinates(text) {
  const trimmed = text.trim()
  if (trimmed === '') return { error: { key: 'search.area.errors.empty', line: null } }

  // Вставили массив целиком: начинается с «[».
  if (trimmed.startsWith('[')) return parseArray(trimmed)

  const points = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (line === '') continue
    // Разрезать строку на части по разделителям; пустые куски — выбросить.
    const parts = line.split(/[,;\s]+/).filter((part) => part !== '')
    if (parts.length !== 2 || !parts.every((part) => NUMBER_RE.test(part))) {
      return { error: { key: 'search.area.errors.pair', line: i + 1 } }
    }
    const [lat, lon] = parts.map(Number)
    const key = pairError(lat, lon)
    if (key) return { error: { key, line: i + 1 } }
    points.push([lat, lon])
  }
  return checkCount(points)
}

// Разбор массива [[lat, lon], ...] (JSON).
function parseArray(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return { error: { key: 'search.area.errors.array', line: null } }
  }
  if (!Array.isArray(data)) return { error: { key: 'search.area.errors.array', line: null } }

  const points = []
  for (let i = 0; i < data.length; i++) {
    const pair = data[i]
    const ok =
      Array.isArray(pair) && pair.length === 2 && pair.every((n) => typeof n === 'number')
    // В массиве «строка» — номер пары по порядку.
    if (!ok) return { error: { key: 'search.area.errors.pair', line: i + 1 } }
    const key = pairError(pair[0], pair[1])
    if (key) return { error: { key, line: i + 1 } }
    points.push(pair)
  }
  return checkCount(points)
}

function checkCount(points) {
  if (points.length < MIN_VERTICES) {
    return { error: { key: 'search.area.errors.count', line: null } }
  }
  return { points }
}

// Многоугольник -> текст для поля ввода (по паре на строку).
export function pointsToText(points) {
  return points.map(([lat, lon]) => `${lat}, ${lon}`).join('\n')
}