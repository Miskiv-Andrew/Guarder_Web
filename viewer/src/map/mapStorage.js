// =============================================================
// Память карты в браузере (Г9).
//
// Карта запоминает центр, масштаб, подложку и включённые шары,
// чтобы при следующем открытии показаться так же, как в конце работы.
// Храним в localStorage (данные браузера, которые не стираются при
// закрытии вкладки). У каждой вкладки свой ключ:
//   gv-map-live   — карта Live;
//   gv-map-search — карта Поиска.
// На сервер ничего не передаётся (ТЗ, «Личные удобства»).
//
// Что лежит под ключом (строка JSON):
//   { center: [lat, lon], zoom: 13, base: 'scheme' | 'satellite',
//     layers: { operators: true, route: false, ... } }
// =============================================================

// Прочитать сохранённое. Возвращает объект или null.
// try/catch: localStorage может быть запрещён настройками браузера,
// а в строке может оказаться что угодно (например, испорченный JSON).
export function loadMapState(key) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const value = JSON.parse(raw)
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

// Дописать изменения к сохранённому: patch — только то, что поменялось,
// например { base: 'satellite' }. Остальное остаётся как было.
export function saveMapState(key, patch) {
  try {
    const prev = loadMapState(key) ?? {}
    localStorage.setItem(key, JSON.stringify({ ...prev, ...patch }))
  } catch {
    // Не удалось сохранить — не страшно: карта просто не запомнит вид.
  }
}

// Сохранённый вид (центр и масштаб) годится, только если это
// настоящие числа в допустимых пределах. Иначе — как будто его нет.
export function isValidView(state) {
  if (!state || !Array.isArray(state.center) || state.center.length !== 2) return false
  const [lat, lon] = state.center
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    Number.isFinite(state.zoom)
  )
}