// =============================================================
// Хук useSearch — поиск измерений (№9 measurements/list).
//
//   const search = useSearch()
//   search.run(filters, sort)  — новый поиск (кнопка «Пошук»);
//   search.changeSort(sort)    — тот же поиск, другой порядок (В9);
//   search.loadMore()          — следующая часть таблицы.
//
// Сервер отдаёт результат частями по PAGE_SIZE строк: в ответе есть
// next_cursor — «где продолжить». Пока он не null, можно догрузить ещё.
//
// Состояние:
//   items      — загруженные строки;
//   total      — сколько всего найдено (null — поиска ещё не было);
//   nextCursor — откуда грузить дальше, null — больше нет;
//   applied    — с какими фильтрами и сортировкой сделан поиск
//                (фильтры на панели могли уже поменять, а результат — старый);
//   loading, error.
// =============================================================

import { useRef, useState } from 'react'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'

// Сколько строк загружать за раз.
const PAGE_SIZE = 100

const INITIAL = { items: [], total: null, nextCursor: null, applied: null }

export function useSearch() {
  const [result, setResult] = useState(INITIAL)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Номер последнего запроса. Если пользователь нажал «Пошук» ещё раз,
  // пока первый поиск не ответил, ответ первого надо выбросить.
  // useRef — «память» без перерисовки.
  const requestNo = useRef(0)

  // Запросить часть результата. append — дописать к уже загруженным строкам.
  async function request(filters, sort, cursor, append) {
    const myNo = ++requestNo.current
    setLoading(true)
    setError(null)
    try {
      const data = await apiRequest(ENDPOINTS.MEASUREMENTS_LIST, {
        filters,
        sort,
        cursor,
        limit: PAGE_SIZE,
      })
      if (myNo !== requestNo.current) return
      setResult((prev) => ({
        items: append ? [...prev.items, ...data.items] : data.items,
        total: data.total,
        nextCursor: data.next_cursor,
        applied: { filters, sort },
      }))
    } catch (err) {
      if (myNo !== requestNo.current || err.isInvalidToken) return
      setError(err)
    }
    if (myNo === requestNo.current) setLoading(false)
  }

  function run(filters, sort) {
    request(filters, sort, null, false)
  }

  function changeSort(sort) {
    if (result.applied) request(result.applied.filters, sort, null, false)
  }

  function loadMore() {
    if (result.applied && result.nextCursor != null) {
      request(result.applied.filters, result.applied.sort, result.nextCursor, true)
    }
  }

  return { ...result, loading, error, run, changeSort, loadMore }
}