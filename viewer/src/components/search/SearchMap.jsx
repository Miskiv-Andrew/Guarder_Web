// Карта экрана поиска: найденные точки и группы точек (№10, Г6),
// выбранная точка с подсказкой (В10, Г4).
//
// Параметры (props):
//   mapData   — { points, clusters } из useMapData или null;
//   selected  — выбранная точка { id, lat, lon } или null
//               (у точки без GPS lat/lon — null: на карте её не показать);
//   onSelect  — выбрать точку (передаётся { id, lat, lon }) или null — снять выбор;
//   onView    — карта сообщает, что видно: { bounds, zoom };
//   threshold — действующий порог.

import 'leaflet/dist/leaflet.css'
import './SearchMap.css'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { MapContainer, TileLayer, CircleMarker, Marker, useMap, useMapEvents } from 'react-leaflet'

import { MAP_TILE_URL, MAP_TILE_ATTRIBUTION } from '../../api/config.js'
import PointPopup from './PointPopup.jsx'

// Центр Львова и масштаб при открытии экрана (12 — виден весь город).
const LVIV_CENTER = [49.8397, 24.0297]
const DEFAULT_ZOOM = 12

// Масштаб, до которого приближаемся к выбранной точке.
const POINT_ZOOM = 17

// Что видно на карте: { bounds, zoom } — как в запросе №10.
function viewOf(map) {
  const b = map.getBounds()
  return {
    bounds: { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() },
    zoom: map.getZoom(),
  }
}

// --- Сообщать наверх, что видно на карте. ---
// useMapEvents — подписка на события карты; moveend приходит
// и после сдвига, и после изменения масштаба.
function ViewReporter({ onView }) {
  const map = useMapEvents({
    moveend: (event) => onView(viewOf(event.target)),
  })

  // Первый раз — сразу после появления карты.
  useEffect(() => {
    onView(viewOf(map))
  }, [map, onView])

  return null
}

// --- Следить за размером блока карты (как на Live). ---
function KeepSizeInSync() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

// --- Перелететь к выбранной точке (клик по строке таблицы, В10). ---
// Только когда выбор поменялся, и только если точки не видно или
// масштаб мелкий (при клике по точке на карте карта не прыгает).
function FlyToSelected({ selected }) {
  const map = useMap()
  const flownFor = useRef(null)

  useEffect(() => {
    if (!selected || flownFor.current === selected.id) return
    flownFor.current = selected.id
    const target = [selected.lat, selected.lon]
    if (!map.getBounds().contains(target) || map.getZoom() < POINT_ZOOM - 2) {
      map.flyTo(target, Math.max(map.getZoom(), POINT_ZOOM), { duration: 0.8 })
    }
  }, [map, selected])

  return null
}

// Значок группы: кружок с числом. Размер растёт с числом точек.
// L.divIcon — значок из обычного HTML.
function clusterIcon(cluster) {
  const size = cluster.count < 100 ? 34 : cluster.count < 1000 ? 42 : 50
  const className = cluster.has_exceed ? 'gv-cluster gv-cluster-exceed' : 'gv-cluster'
  return L.divIcon({
    html: `<div class="${className}">${cluster.count}</div>`,
    className: '', // без стандартного белого квадрата Leaflet
    iconSize: [size, size],
  })
}

// Клик по группе — приблизить карту к ней (группа распадается, Г6).
function ClusterMarker({ cluster }) {
  const map = useMap()
  return (
    <Marker
      position={[cluster.lat, cluster.lon]}
      icon={clusterIcon(cluster)}
      eventHandlers={{
        click: () => map.flyTo([cluster.lat, cluster.lon], map.getZoom() + 2, { duration: 0.5 }),
      }}
    />
  )
}

function SearchMap({ mapData, selected, onSelect, onView, threshold }) {
  // Выбранная точка, которую можно показать на карте (есть координаты).
  const shown = selected && selected.lat != null && selected.lon != null ? selected : null

  return (
    <MapContainer center={LVIV_CENTER} zoom={DEFAULT_ZOOM} style={{ height: '100%' }}>
      <TileLayer url={MAP_TILE_URL} attribution={MAP_TILE_ATTRIBUTION} />
      <ViewReporter onView={onView} />
      <KeepSizeInSync />
      <FlyToSelected selected={shown} />

      {mapData?.clusters.map((c) => (
        // У группы нет номера — ключ из координат и числа.
        <ClusterMarker key={`${c.lat}:${c.lon}:${c.count}`} cluster={c} />
      ))}

      {mapData?.points.map((p) => (
        <CircleMarker
          key={p.id}
          center={[p.lat, p.lon]}
          radius={6}
          pathOptions={{
            className: p.value > threshold ? 'gv-point-danger' : 'gv-point-normal',
            color: '#ffffff',
            weight: 1,
            fillOpacity: 1,
          }}
          // Клик по точке не передаётся карте: иначе карта закрыла бы
          // только что открытую подсказку.
          bubblingMouseEvents={false}
          eventHandlers={{ click: () => onSelect({ id: p.id, lat: p.lat, lon: p.lon }) }}
        />
      ))}

      {shown && (
        <>
          {/* Кольцо вокруг выбранной точки — видно, даже если точка в группе. */}
          <CircleMarker
            center={[shown.lat, shown.lon]}
            radius={11}
            pathOptions={{ className: 'gv-point-selected', weight: 3, fill: false }}
            interactive={false}
          />
          <PointPopup point={shown} threshold={threshold} onClose={() => onSelect(null)} />
        </>
      )}
    </MapContainer>
  )
}

export default SearchMap