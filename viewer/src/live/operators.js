// =============================================================
// Расчёт состояния оператора для экрана Live.
//
// Сервер (session/active) присылает «сырые» данные сессии.
// Здесь из них вычисляется то, что нужно показать:
//   - состояние: норма / превышение / нет данных («потерян»);
//   - сколько минут назад было последнее измерение.
// Расчёт вынесен в отдельный файл, чтобы список и карта
// считали одинаково.
// =============================================================

import dayjs from 'dayjs'

// Через сколько минут без данных оператор считается «потерянным» (Б8).
// Значение 10 минут — предварительное, в ТЗ оно помечено как уточняемое.
export const LOST_AFTER_MINUTES = 10

// Состояния оператора.
export const OPERATOR_STATE = {
  NORMAL: 'normal', // данные идут, последнее значение не выше порога
  DANGER: 'danger', // данные идут, последнее значение ВЫШЕ порога
  LOST: 'lost', // нет данных дольше LOST_AFTER_MINUTES
  WAITING: 'waiting', // смена только началась, первого измерения ещё нет
}

// Цвет для каждого состояния — CSS-переменные из темы (theme.js).
export const STATE_COLOR = {
  normal: 'var(--gv-level-normal)',
  danger: 'var(--gv-level-danger)',
  lost: 'var(--gv-operator-lost)',
  waiting: 'var(--gv-operator-lost)',
}

// Вычислить состояние одной сессии.
//   session    — элемент sessions из ответа session/active;
//   serverTime — server_time из того же ответа;
//   threshold  — действующий порог (из settings при входе).
//
// Время считаем от server_time, а не от часов компьютера:
// часы руководителя могут спешить или отставать (так записано в API).
// dayjs(строка) — разобрать строку «2026-12-07 10:15:30» в дату;
// diff(..., 'minute') — разница в целых минутах.
export function operatorState(session, serverTime, threshold) {
  const now = dayjs(serverTime)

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
  if (session.last.value > threshold) {
    return { state: OPERATOR_STATE.DANGER, minutesAgo }
  }
  return { state: OPERATOR_STATE.NORMAL, minutesAgo }
}

// Есть ли у последнего измерения координаты (может не быть GPS).
export function hasPosition(session) {
  return session.last != null && session.last.lat != null && session.last.lon != null
}