// =============================================================
// Список превышений для колокольчика в шапке (Б5, Б11).
//
// Сами превышения (эпизоды) считает useLiveData на экране Live.
// Но колокольчик стоит в шапке (Header), а шапка — не внутри экрана
// Live, а рядом с ним (AppLayout). Чтобы передать данные между ними,
// используем маленькое «хранилище» вне React — так же, как
// индикатор связи (src/api/connection.js):
//   LivePage  -> publishExceeds(список)        — список изменился;
//   шапка     -> markExceedsSeen()             — список открыли;
//   шапка     -> focusExceed(эпизод)           — клик по строке;
//   карта Live <- focus                        — куда перелететь;
//   карта Live -> clearExceedFocus()           — убрать кольцо.
// Компоненты читают состояние хуком useExceeds().
//
// Состояние:
//   list  — эпизоды по порядку появления (новые — в конце);
//   seen  — сколько первых эпизодов списка уже просмотрено:
//           непросмотренные — list.slice(seen), их число — на колокольчике;
//   focus — место, которое выбрали в списке: { id, lat, lon } или null.
//           Каждый клик даёт НОВЫЙ объект, поэтому повторный клик по той же
//           строке снова перелетает к месту.
// =============================================================

import { useSyncExternalStore } from 'react'

const EMPTY = { list: [], seen: 0, focus: null }

// Состояние не меняем «на месте», а каждый раз заменяем новым объектом:
// useSyncExternalStore сравнивает объекты и так узнаёт об изменении.
let state = EMPTY
const listeners = new Set()

function update(next) {
  state = next
  listeners.forEach((listener) => listener())
}

// Новый список эпизодов (вызывает LivePage, когда список изменился).
export function publishExceeds(list) {
  if (list === state.list) return
  update({ ...state, list })
}

// Всё, что сейчас в списке, — просмотрено (список открыли или закрыли).
export function markExceedsSeen() {
  if (state.seen === state.list.length) return
  update({ ...state, seen: state.list.length })
}

// Клик по строке списка: карта Live перелетит к месту и выделит его.
// Без координат (не было GPS) показать нечего.
export function focusExceed(episode) {
  if (episode.lat == null || episode.lon == null) return
  update({ ...state, focus: { id: episode.id, lat: episode.lat, lon: episode.lon } })
}

// Убрать выделение места (клик по карте).
export function clearExceedFocus() {
  if (state.focus === null) return
  update({ ...state, focus: null })
}

// Всё сначала (ушли с экрана Live).
export function resetExceeds() {
  if (state === EMPTY) return
  update(EMPTY)
}

// Подписка для useSyncExternalStore: возвращает функцию отписки.
function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Хук для компонентов: { list, seen, focus }.
export function useExceeds() {
  return useSyncExternalStore(subscribe, () => state)
}