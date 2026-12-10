// =============================================================
// Фильтры поиска (вкладка «Пошук», раздел В ТЗ).
//
// Состояние фильтров на экране — это СРАЗУ объект filters из документа
// API («Общий объект фильтров»), с теми же именами полей. Поэтому:
//   - отправляем его на сервер как есть, без перекладывания полей;
//   - новый фильтр (ТЗ: «список фильтров будет расширяться») =
//     новое поле в emptyFilters() + элемент на панели фильтров.
// =============================================================

import dayjs from 'dayjs'

// Формат времени сервера: «2026-12-01 08:00:00».
export const SERVER_TIME_FORMAT = 'YYYY-MM-DD HH:mm:ss'

// Фильтры по умолчанию: весь сегодняшний день, без остальных ограничений.
export function emptyFilters() {
  return {
    date_from: dayjs().startOf('day').format(SERVER_TIME_FORMAT),
    date_to: dayjs().endOf('day').format(SERVER_TIME_FORMAT),
    only_exceed: false,
    area: null, // область поиска: null или { type: 'polygon', points } (search/area.js)
    user_id: null,
    serial: null,
  }
}

// Ошибка в фильтрах, которую видно до запроса, — ключ перевода или null.
// Сервер всё равно проверяет сам (ответ -4), это — чтобы не ждать ответа.
export function filtersError(filters) {
  if (!filters.date_from || !filters.date_to) return 'search.errors.noPeriod'
  if (filters.date_from > filters.date_to) return 'search.errors.badPeriod'
  return null
}

// Варианты сортировки таблицы (В9) — значения поля sort в №9 и №12.
export const SORT_OPTIONS = ['time_desc', 'time_asc', 'value_desc']