// =============================================================
// Хук useMapData — точки и группы точек для карты поиска (№10).
//
//   const mapData = useMapData(filters, view)
//
//   filters — фильтры ПОСЛЕДНЕГО поиска (null — поиска ещё не было);
//   view    — что видно на карте: { bounds, zoom } (null — карта
//             ещё не сообщила).
//
// Запрос уходит после каждого поиска и после каждого сдвига или
// изменения масштаба карты: сервер отдаёт только видимое, и при
// большом количестве — группами (Г6).
//
// Возвращает { points, clusters } или null, пока данных нет.
// =============================================================

import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'

// Пауза перед запросом, миллисекунды. Пока пользователь тянет карту,
// событий много; запрос уходит, когда он остановился.
const DEBOUNCE_MS = 250

export function useMapData(filters, view) {
  // data хранится вместе с тем, для каких фильтров она получена.
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!filters || !view) return
    let cancelled = false

    const timer = setTimeout(async () => {
      try {
        const result = await apiRequest(ENDPOINTS.MEASUREMENTS_MAP, {
          filters,
          bounds: view.bounds,
          zoom: view.zoom,
        })
        if (!cancelled) {
          setData({ filters, points: result.points, clusters: result.clusters })
        }
      } catch {
        // Не удалось — оставляем на карте то, что было (ошибка связи
        // видна в шапке; следующий сдвиг карты попробует снова).
      }
    }, DEBOUNCE_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [filters, view])

  // Данные от прошлого поиска не показываем — только для текущих фильтров.
  return data && data.filters === filters ? data : null
}