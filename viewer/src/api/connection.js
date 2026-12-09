// =============================================================
// Есть ли связь с сервером — для индикатора в шапке (Б6).
//
// Значение меняют:
//   - apiRequest: ответ пришёл — связь есть; нет связи / таймаут — нет;
//   - поток live: строка пришла — есть; поток оборвался — нет.
// Шапка читает значение через хук useConnected() и перерисовывается,
// когда оно меняется.
//
// Это маленькое «хранилище» вне React: обычная переменная плюс список
// слушателей. useSyncExternalStore — стандартный хук React для
// подключения компонента к такому хранилищу.
// =============================================================

import { useSyncExternalStore } from 'react'

let connected = true
const listeners = new Set()

// Изменить значение и сообщить слушателям (если оно изменилось).
export function setConnected(value) {
  if (value === connected) return
  connected = value
  listeners.forEach((listener) => listener())
}

// Подписка для useSyncExternalStore: возвращает функцию отписки.
function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Хук для компонентов: true — связь есть, false — нет.
export function useConnected() {
  return useSyncExternalStore(subscribe, () => connected)
}