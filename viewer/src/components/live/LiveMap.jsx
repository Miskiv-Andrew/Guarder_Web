// Карта экрана Live: операторы в работе — цветные кружки на месте
// последнего измерения; у выбранного оператора — маршрут.
//
// Параметры (props):
//   operators  — список { session, state, minutesAgo } (см. LivePage);
//   selectedId — session_id выбранного оператора или null;
//   onSelect   — функция, вызывается с session_id при клике по кружку;
//   track      — точки маршрута выбранного оператора или null;
//   threshold  — действующий порог (точки маршрута выше него — красные).

// Стили самого Leaflet (без них карта разваливается на куски).
import 'leaflet/dist/leaflet.css'
import './LiveMap.css'

import { useEffect, useRef } from 'react'
// MapContainer — сама карта; TileLayer — подложка (картинки улиц);
// CircleMarker — кружок; Polyline — ломаная линия (маршрут);
// Tooltip — подпись при наведении;
// useMap — хук: доступ к карте из компонента ВНУТРИ MapContainer.
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip, useMap } from 'react-leaflet'

import { markerPosition } from '../../live/operators.js'

// Центр Львова и масштаб по умолчанию — пока нет ни одного оператора.
const LVIV_CENTER = [49.8397, 24.0297]
const DEFAULT_ZOOM = 13

// Подложка OpenStreetMap: бесплатные карты, нужна только подпись-атрибуция.
// {z}/{x}/{y} — масштаб и номер «плитки»; Leaflet подставит сам.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

// --- Вспомогательный компонент: следить за размером карты. ---
// Leaflet сам замечает только изменение размера ОКНА. Если меняется
// размер самого блока с картой (или страница грузилась в фоновой
// вкладке), карта «не знает» свой размер и неправильно считает масштаб.
// ResizeObserver — встроенный в браузер «наблюдатель за размером блока»:
// при каждом изменении сообщаем карте — invalidateSize().
function KeepSizeInSync() {
  const map = useMap()

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])

  return null
}

// --- Вспомогательный компонент: при первой загрузке показать всех. ---
// Ничего не рисует (возвращает null) — только управляет картой.
function FitToOperators({ positions }) {
  const map = useMap()
  // useRef — «память», которая НЕ вызывает перерисовку. Здесь помним,
  // что уже подогнали масштаб, чтобы не дёргать карту при каждом обновлении.
  const fitted = useRef(false)

  useEffect(() => {
    if (fitted.current || positions.length === 0) return

    // Подогнать можно, только когда вкладка видна: в фоновой вкладке
    // браузер не даёт карте правильно узнать свой размер (проверка 1а).
    function fit() {
      if (document.visibilityState !== 'visible') return false
      map.invalidateSize()
      // fitBounds — подобрать центр и масштаб так, чтобы все точки были видны.
      // padding — отступ от краёв, maxZoom — не приближать слишком сильно.
      map.fitBounds(positions, { padding: [40, 40], maxZoom: 15 })
      fitted.current = true
      return true
    }

    if (fit()) return

    // Вкладка в фоне — подождать, пока её покажут.
    // visibilitychange — событие «вкладку показали или спрятали».
    function onVisible() {
      if (fit()) document.removeEventListener('visibilitychange', onVisible)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [map, positions])

  return null
}

// --- Вспомогательный компонент: перелететь к выбранному. ---
// Перелёт — только в момент ВЫБОРА. Потом оператор двигается
// (поток), но карту за ним не тащим: руководитель может в это время
// сам двигать карту, и прыжки мешали бы.
function FlyToSelected({ selectedId, lat, lon }) {
  const map = useMap()
  const flownFor = useRef(null) // к какому оператору уже перелетели

  useEffect(() => {
    if (selectedId == null || lat == null || lon == null) return
    if (flownFor.current === selectedId) return
    flownFor.current = selectedId
    // flyTo — плавный перелёт; масштаб не меньше 15 (уровень улиц).
    map.flyTo([lat, lon], Math.max(map.getZoom(), 15), { duration: 0.8 })
  }, [map, selectedId, lat, lon])

  return null
}

function LiveMap({ operators, selectedId, onSelect, track, threshold }) {
  // Операторы, у которых известно место (pos — { lat, lon }).
  // Без единой точки с GPS оператор на карту не попадает.
  const placed = operators
    .map((op) => ({ ...op, pos: markerPosition(op.session) }))
    .filter((op) => op.pos != null)
  const positions = placed.map((op) => [op.pos.lat, op.pos.lon])
  const selected = placed.find((op) => op.session.session_id === selectedId)

  // Точки маршрута с координатами (без GPS — пропускаем).
  const trackPoints = (track ?? []).filter((p) => p.lat != null && p.lon != null)

  return (
    // style height: 100% — карта на всю высоту отведённого ей места.
    // У Leaflet обязательно должна быть высота, иначе карта будет 0 пикселей.
    <MapContainer center={LVIV_CENTER} zoom={DEFAULT_ZOOM} style={{ height: '100%' }}>
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />

      <KeepSizeInSync />
      <FitToOperators positions={positions} />
      <FlyToSelected
        selectedId={selectedId}
        lat={selected?.pos.lat}
        lon={selected?.pos.lon}
      />

      {/* Маршрут рисуем ДО кружков операторов, чтобы кружки были поверх линии. */}
      {trackPoints.length > 1 && (
        <Polyline
          positions={trackPoints.map((p) => [p.lat, p.lon])}
          pathOptions={{ className: 'gv-track', weight: 3, opacity: 0.8 }}
          interactive={false}
        />
      )}
      {trackPoints
        .filter((p) => p.value > threshold)
        .map((p) => (
          // Ключ — время точки: у точек из потока нет id.
          <CircleMarker
            key={p.time}
            center={[p.lat, p.lon]}
            radius={4}
            pathOptions={{ className: 'gv-track-exceed', color: '#ffffff', weight: 1, fillOpacity: 1 }}
          >
            <Tooltip direction="top" offset={[0, -4]}>
              {p.value} · {p.time.slice(11)}
            </Tooltip>
          </CircleMarker>
        ))}

      {placed.map((op) => {
        const isSelected = op.session.session_id === selectedId
        return (
          // key — уникальный ключ каждого элемента списка: по нему React
          // понимает, какой кружок изменился, а какой новый.
          // Состояние входит в ключ: Leaflet не умеет менять класс (цвет)
          // у готового кружка, поэтому при смене состояния кружок
          // создаётся заново — уже нужного цвета.
          <CircleMarker
            key={`${op.session.session_id}-${op.state}`}
            center={[op.pos.lat, op.pos.lon]}
            radius={isSelected ? 12 : 8}
            // pathOptions — вид кружка: белая обводка; заливка — из CSS по классу.
            pathOptions={{
              className: `gv-marker-${op.state}`,
              color: '#ffffff',
              weight: isSelected ? 3 : 2,
              fillOpacity: 1,
            }}
            // eventHandlers — реакции на события карты: клик по кружку.
            eventHandlers={{ click: () => onSelect(op.session.session_id) }}
          >
            {/* Подпись при наведении мыши: имя оператора */}
            <Tooltip direction="top" offset={[0, -8]}>
              {op.session.user_name}
            </Tooltip>
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}

export default LiveMap