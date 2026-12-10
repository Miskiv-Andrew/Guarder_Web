// =============================================================
// Расчёт состояния оператора для экрана Live.
//
// Сервер (session/active) присылает «сырые» данные сессии.
// Здесь из них вычисляется то, что нужно показать:
//   - состояние: норма / повышенный / превышение / нет данных («потерян»)
//     — уровень по общей шкале Г1 (src/map/levels.js);
//   - сколько минут назад было последнее измерение.
// Расчёт вынесен в отдельный файл, чтобы список и карта
// считали одинаково.
// =============================================================

import dayjs from 'dayjs'

import { levelOf, LEVEL } from '../map/levels.js'

// Через сколько минут без данных оператор считается «потерянным» (Б8).
// Значение 10 минут — предварительное, в ТЗ оно помечено как уточняемое.
export const LOST_AFTER_MINUTES = 10

// Состояния оператора.
export const OPERATOR_STATE = {
  NORMAL: 'normal', // данные идут, последнее значение ниже 2/3 порога (зелёный)
  WARNING: 'warning', // данные идут, последнее значение от 2/3 порога до порога (жёлтый)
  DANGER: 'danger', // данные идут, последнее значение ВЫШЕ порога
  LOST: 'lost', // нет данных дольше LOST_AFTER_MINUTES
  WAITING: 'waiting', // смена только началась, первого измерения ещё нет
}

// Цвет для каждого состояния — CSS-переменные из темы (theme.js).
export const STATE_COLOR = {
  normal: 'var(--gv-level-normal)',
  warning: 'var(--gv-level-warning)',
  danger: 'var(--gv-level-danger)',
  lost: 'var(--gv-operator-lost)',
  waiting: 'var(--gv-operator-lost)',
}

// Время сервера «сейчас», в миллисекундах.
// offsetMs — насколько часы сервера отличаются от часов компьютера
// (считается в useLiveData по server_time). Так время считается
// по серверу, а не по часам руководителя, которые могут спешить
// или отставать (так записано в документе API).
export function serverNow(offsetMs) {
  return Date.now() + offsetMs
}

// Миллисекунды -> строка времени в формате сервера «2026-12-07 10:15:30».
export function toServerTime(ms) {
  return dayjs(ms).format('YYYY-MM-DD HH:mm:ss')
}

// Вычислить состояние одной сессии.
//   session   — сессия (из session/active, обновляется потоком);
//   nowMs     — время сервера «сейчас», миллисекунды;
//   threshold — действующий порог (из settings при входе).
//
// dayjs(строка) — разобрать строку «2026-12-07 10:15:30» в дату;
// diff(..., 'minute') — разница в целых минутах.
export function operatorState(session, nowMs, threshold) {
  const now = dayjs(nowMs)

  // Измерений ещё нет.
  if (!session.last) {
    const minutes = now.diff(dayjs(session.started_at), 'minute')
    return {
      state: minutes > LOST_AFTER_MINUTES ? OPERATOR_STATE.LOST : OPERATOR_STATE.WAITING,
      minutesAgo: null,
    }
  }

  const minutesAgo = now.diff(dayjs(session.last.time), 'minute')
  if (minutesAgo > LOST_AFTER_MINUTES) {
    return { state: OPERATOR_STATE.LOST, minutesAgo }
  }
  // Уровень последнего значения по шкале Г1.
  const level = levelOf(session.last.value, threshold)
  if (level === LEVEL.DANGER) return { state: OPERATOR_STATE.DANGER, minutesAgo }
  if (level === LEVEL.WARNING) return { state: OPERATOR_STATE.WARNING, minutesAgo }
  return { state: OPERATOR_STATE.NORMAL, minutesAgo }
}

// CSS-класс заливки кружка оператора на карте (цвета — в MapFrame.css).
// «Ждёт первого измерения» рисуется так же, как «нет данных» — серым.
export function stateClass(state) {
  return state === OPERATOR_STATE.WAITING ? 'gv-fill-lost' : `gv-fill-${state}`
}

// Есть ли у последнего измерения координаты (может не быть GPS).
export function hasPosition(session) {
  return session.last != null && session.last.lat != null && session.last.lon != null
}

// Где показать оператора на карте: { lat, lon } или null.
// Если в последнем измерении нет GPS, оператор остаётся на последнем
// ИЗВЕСТНОМ месте (session.pos, его запоминает useLiveData),
// а не пропадает с карты.
export function markerPosition(session) {
  if (hasPosition(session)) return { lat: session.last.lat, lon: session.last.lon }
  return session.pos ?? null
}