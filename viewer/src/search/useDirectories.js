// =============================================================
// Хук useDirectories — справочники для фильтров поиска:
//   сотрудники (№5 user/directory) и приборы (№3 device/list).
//
// По ТЗ: загружаются сразу, сами не обновляются, есть кнопка
// «Оновити» (функция reload).
//
// Возвращает:
//   users   — [{ id, name }] или [] пока не загружены;
//   devices — [{ serial, name }] или [];
//   loading, error, reload.
// =============================================================

import { useEffect, useState } from 'react'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'

export function useDirectories() {
  const [data, setData] = useState({ users: [], devices: [] })
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        // Promise.all — отправить оба запроса сразу и дождаться обоих.
        const [userData, deviceData] = await Promise.all([
          apiRequest(ENDPOINTS.USER_DIRECTORY),
          apiRequest(ENDPOINTS.DEVICE_LIST),
        ])
        if (cancelled) return
        setData({ users: userData.users, devices: deviceData.devices })
        setError(null)
      } catch (err) {
        if (cancelled || err.isInvalidToken) return
        setError(err)
      }
      if (!cancelled) setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // Кнопка «Оновити» у списков.
  function reload() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return { ...data, loading, error, reload }
}