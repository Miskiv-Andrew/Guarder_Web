// =============================================================
// Шкала уровней радиации (Г1) — одна на всё приложение.
//
// Пока заказчик не дал свою шкалу, используем условную:
//   зелёный — ниже 2/3 порога;
//   жёлтый  — от 2/3 порога до порога включительно;
//   красный — выше порога (превышение).
// При пороге 0.3: до 0.20 — зелёный, 0.20–0.30 — жёлтый, больше 0.30 — красный.
//
// По этой шкале красятся: точки Поиска, точки маршрута Live,
// кружки операторов Live и строки легенды. Когда заказчик пришлёт
// свою шкалу, менять нужно только этот файл (и цвета в theme.js).
// =============================================================

// Доля порога, с которой начинается жёлтый уровень.
export const WARNING_SHARE = 2 / 3

// Уровни шкалы.
export const LEVEL = {
  NORMAL: 'normal',
  WARNING: 'warning',
  DANGER: 'danger',
}

// Цвет каждого уровня — CSS-переменные темы (theme.js).
// Для компонентов Mantine (ColorSwatch, Text c=...): им можно передать var(...).
// SVG-кружкам Leaflet цвет даём классом (см. levelClass ниже).
export const LEVEL_COLOR = {
  normal: 'var(--gv-level-normal)',
  warning: 'var(--gv-level-warning)',
  danger: 'var(--gv-level-danger)',
}

// С какого значения начинается жёлтый уровень.
export function warningFrom(threshold) {
  return threshold * WARNING_SHARE
}

// Уровень значения: 'normal', 'warning' или 'danger'.
//   value     — измеренное значение, мкЗв/ч;
//   threshold — действующий порог (settings.threshold).
// Красный — СТРОГО выше порога: так же считает сервер (only_exceed,
// has_exceed) и список превышений.
export function levelOf(value, threshold) {
  if (value > threshold) return LEVEL.DANGER
  // 0.3 * 2/3 в компьютере даёт 0.19999999999999998, а не 0.2.
  // Округляем границу до 6 знаков, чтобы значение 0.20 было жёлтым,
  // как написано в легенде.
  if (value >= Number(warningFrom(threshold).toFixed(6))) return LEVEL.WARNING
  return LEVEL.NORMAL
}

// CSS-класс заливки для SVG-кружка Leaflet: gv-fill-normal / -warning / -danger.
// Сами цвета — в src/components/map/MapFrame.css.
export function levelClass(value, threshold) {
  return `gv-fill-${levelOf(value, threshold)}`
}

// Число -> текст по правилам языка, два знака после запятой:
// 0.18 -> «0,18» (UA) или «0.18» (EN).
export function formatLevel(value, language) {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}