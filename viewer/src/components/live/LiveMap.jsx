// Карта экрана Live: операторы в работе — цветные кружки
// на месте последнего измерения.
//
// Параметры (props):
//   operators  — список { session, state, minutesAgo } (см. LivePage);
//   selectedId — session_id выбранного оператора или null;
//   onSelect   — функция, вызывается с session_id при клике по кружку.

// Стили самого Leaflet (без них карта разваливается на куски).
import 'leaflet/dist/leaflet.css'
import './LiveMap.css'

import { useEffect, useRef } from 'react'
// MapContainer — сама карта; TileLayer — подложка (картинки улиц);
// CircleMarker — кружок; Tooltip — подпись при наведении;
// useMap — хук: доступ к карте из компонента ВНУТРИ MapContainer.
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from 'react-leaflet'

import { hasPosition } from '../../live/operators.js'

// Центр Львова и масштаб по умолчанию — пока нет ни одного оператора.
const LVIV_CENTER = [49.8397, 24.0297]
const DEFAULT_ZOOM = 13

// Подложка OpenStreetMap: бесплатные карты, нужна только подпись-атрибуция.
// {z}/{x}/{y} — масштаб и номер «плитки»; Leaflet подставит сам.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

// --- Вспомогательный компонент: при первой загрузке показать всех. ---
// Ничего не рисует (возвращает null) — только управляет картой.
function FitToOperators({ positions }) {
  const map = useMap()
  // useRef — «память», которая НЕ вызывает перерисовку. Здесь помним,
  // что уже подогнали масштаб, чтобы не дёргать карту при каждом обновлении.
  const fitted = useRef(false)

  useEffect(() => {
    if (fitted.current || positions.length === 0) return
    fitted.current = true
    // fitBounds — подобрать центр и масштаб так, чтобы все точки были видны.
    // padding — отступ от краёв, maxZoom — не приближать слишком сильно.
    map.fitBounds(positions, { padding: [40, 40], maxZoom: 15 })
  }, [map, positions])

  return null
}

// --- Вспомогательный компонент: плавно перелететь к выбранному. ---
function FlyToSelected({ lat, lon }) {
  const map = useMap()

  useEffect(() => {
    if (lat == null || lon == null) return
    // flyTo — плавный перелёт; масштаб не меньше 15 (уровень улиц).
    map.flyTo([lat, lon], Math.max(map.getZoom(), 15), { duration: 0.8 })
  }, [map, lat, lon])

  return null
}

function LiveMap({ operators, selectedId, onSelect }) {
  // Только операторы с координатами (без GPS на карту не попадают).
  const placed = operators.filter((op) => hasPosition(op.session))
  const positions = placed.map((op) => [op.session.last.lat, op.session.last.lon])
  const selected = placed.find((op) => op.session.session_id === selectedId)

  return (
    // style height: 100% — карта на всю высоту отведённого ей места.
    // У Leaflet обязательно должна быть высота, иначе карта будет 0 пикселей.
    <MapContainer center={LVIV_CENTER} zoom={DEFAULT_ZOOM} style={{ height: '100%' }}>
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />

      <FitToOperators positions={positions} />
      <FlyToSelected lat={selected?.session.last.lat} lon={selected?.session.last.lon} />

      {placed.map((op) => {
        const isSelected = op.session.session_id === selectedId
        return (
          // key — уникальный ключ каждого элемента списка: по нему React
          // понимает, какой кружок изменился, а какой новый.
          <CircleMarker
            key={op.session.session_id}
            center={[op.session.last.lat, op.session.last.lon]}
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