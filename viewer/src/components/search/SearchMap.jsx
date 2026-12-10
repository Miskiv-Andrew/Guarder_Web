// Карта экрана поиска:
//   - найденные точки и группы точек (№10, Г6);
//   - выбранная точка с подсказкой (В10, Г4);
//   - область поиска (В3–В5) и режим её выбора кликами (В4);
//   - весь маршрут сессии («Показати всю сесію», В11).
//
// Параметры (props):
//   mapData    — { points, clusters } из useMapData или null;
//   selected   — выбранная точка { id, lat, lon } или null
//                (у точки без GPS lat/lon — null: на карте её не показать);
//   onSelect   — выбрать точку (передаётся { id, lat, lon }) или null — снять выбор;
//   onView     — карта сообщает, что видно: { bounds, zoom, center };
//   threshold  — действующий порог;
//   area       — область поиска { type: 'polygon', points } или null;
//   drawPoints — вершины, поставленные в режиме кликов, или null (режим выключен);
//   onDrawClick — клик по карте в режиме кликов, передаётся [lat, lon];
//   session    — маршрут сессии { sessionId, points } или null
//                (пока он показан, найденные точки спрятаны);
//   onShowSession — «Показати всю сесію», передаётся session_id.

import 'leaflet/dist/leaflet.css'
import './SearchMap.css'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Marker,
  Polygon,
  Polyline,
  useMap,
  useMapEvents,
} from 'react-leaflet'

import { MAP_TILE_URL, MAP_TILE_ATTRIBUTION } from '../../api/config.js'
import PointPopup from './PointPopup.jsx'

// Центр Львова и масштаб при открытии экрана (12 — виден весь город).
const LVIV_CENTER = [49.8397, 24.0297]
const DEFAULT_ZOOM = 12

// Масштаб, до которого приближаемся к выбранной точке.
const POINT_ZOOM = 17

// Отступ от краёв, когда карта показывает область или маршрут целиком.
const FIT_OPTIONS = { padding: [30, 30], maxZoom: 17 }

// Что видно на карте: { bounds, zoom, center } — bounds и zoom как в
// запросе №10, center — для фигуры (В5).
function viewOf(map) {
  const b = map.getBounds()
  const c = map.getCenter()
  return {
    bounds: { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() },
    zoom: map.getZoom(),
    center: [c.lat, c.lng],
  }
}

// --- Сообщать наверх, что видно на карте. ---
// useMapEvents — подписка на события карты; moveend приходит
// и после сдвига, и после изменения масштаба.
// Здесь же — клики по карте в режиме выбора области (В4).
function MapEvents({ onView, drawing, onDrawClick }) {
  const map = useMapEvents({
    moveend: (event) => onView(viewOf(event.target)),
    click: (event) => {
      // latlng — где кликнули; округляем до 6 знаков (около 10 см).
      if (drawing) {
        onDrawClick([
          Number(event.latlng.lat.toFixed(6)),
          Number(event.latlng.lng.toFixed(6)),
        ])
      }
    },
  })

  // Первый раз — сразу после появления карты.
  useEffect(() => {
    onView(viewOf(map))
  }, [map, onView])

  // В режиме кликов — курсор-«прицел» (класс gv-drawing, см. SearchMap.css).
  useEffect(() => {
    map.getContainer().classList.toggle('gv-drawing', drawing)
  }, [map, drawing])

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

// --- Показать набор точек целиком, когда он меняется. ---
// points — массив [lat, lon]; showKey — «что показываем»: карта
// подгоняется, только когда showKey новый (новая область, другая сессия).
function FitTo({ points, showKey }) {
  const map = useMap()
  const shownFor = useRef(null)

  useEffect(() => {
    if (showKey == null || shownFor.current === showKey || points.length === 0) return
    shownFor.current = showKey
    map.fitBounds(points, FIT_OPTIONS)
  }, [map, points, showKey])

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
function ClusterMarker({ cluster, interactive }) {
  const map = useMap()
  return (
    <Marker
      position={[cluster.lat, cluster.lon]}
      icon={clusterIcon(cluster)}
      interactive={interactive}
      eventHandlers={{
        click: () => map.flyTo([cluster.lat, cluster.lon], map.getZoom() + 2, { duration: 0.5 }),
      }}
    />
  )
}

// Класс цвета точки по порогу.
function pointClass(value, threshold) {
  return value > threshold ? 'gv-point-danger' : 'gv-point-normal'
}

function SearchMap({
  mapData,
  selected,
  onSelect,
  onView,
  threshold,
  area,
  drawPoints,
  onDrawClick,
  session,
  onShowSession,
}) {
  const drawing = drawPoints != null

  // Выбранная точка, которую можно показать на карте (есть координаты).
  // В режиме кликов подсказку не показываем.
  const shown =
    !drawing && selected && selected.lat != null && selected.lon != null ? selected : null

  // Точки маршрута сессии с координатами.
  const sessionPoints = (session?.points ?? []).filter((p) => p.lat != null && p.lon != null)

  // Пока показан маршрут сессии, найденные точки и группы прячем —
  // иначе они закрывают маршрут. «Сховати» маршрут — они вернутся.
  const results = session ? null : mapData

  // Точки результата кликабельны всегда, кроме режима кликов по карте:
  // тогда клик должен ставить вершину, а не выбирать точку.
  // Leaflet не умеет менять это у готового значка, поэтому режим —
  // часть ключа (key): значки создаются заново.
  const mode = drawing ? 'draw' : 'view'

  return (
    <MapContainer center={LVIV_CENTER} zoom={DEFAULT_ZOOM} style={{ height: '100%' }}>
      <TileLayer url={MAP_TILE_URL} attribution={MAP_TILE_ATTRIBUTION} />
      <MapEvents onView={onView} drawing={drawing} onDrawClick={onDrawClick} />
      <KeepSizeInSync />
      <FlyToSelected selected={shown} />
      {/* Новая область (не в режиме кликов) — показать её целиком. */}
      <FitTo points={area?.points ?? []} showKey={drawing ? null : area} />
      {/* Открыли маршрут сессии — показать его целиком. */}
      <FitTo
        points={sessionPoints.map((p) => [p.lat, p.lon])}
        showKey={session?.sessionId ?? null}
      />

      {/* ---- Область поиска (рисуем первой — она под точками) ---- */}
      {area && !drawing && (
        <Polygon
          positions={area.points}
          pathOptions={{ className: 'gv-area', weight: 2, dashArray: '6 6', fillOpacity: 0.08 }}
          interactive={false}
        />
      )}

      {/* ---- Найденные: группы и точки ---- */}
      {results?.clusters.map((c) => (
        // У группы нет номера — ключ из координат и числа.
        <ClusterMarker
          key={`${c.lat}:${c.lon}:${c.count}:${mode}`}
          cluster={c}
          interactive={!drawing}
        />
      ))}
      {results?.points.map((p) => (
        <CircleMarker
          key={`${p.id}:${mode}`}
          center={[p.lat, p.lon]}
          radius={6}
          pathOptions={{
            className: pointClass(p.value, threshold),
            color: '#ffffff',
            weight: 1,
            fillOpacity: 1,
          }}
          interactive={!drawing}
          // Клик по точке не передаётся карте: иначе карта закрыла бы
          // только что открытую подсказку.
          bubblingMouseEvents={false}
          eventHandlers={{ click: () => onSelect({ id: p.id, lat: p.lat, lon: p.lon }) }}
        />
      ))}

      {/* ---- Весь маршрут сессии (В11): линия и все точки ---- */}
      {sessionPoints.length > 1 && (
        <Polyline
          positions={sessionPoints.map((p) => [p.lat, p.lon])}
          pathOptions={{ className: 'gv-session', weight: 3, opacity: 0.8 }}
          interactive={false}
        />
      )}
      {sessionPoints.map((p) => (
        <CircleMarker
          key={`s${p.id}:${mode}`}
          center={[p.lat, p.lon]}
          radius={4}
          pathOptions={{
            className: pointClass(p.value, threshold),
            color: '#ffffff',
            weight: 1,
            fillOpacity: 1,
          }}
          interactive={!drawing}
          bubblingMouseEvents={false}
          eventHandlers={{ click: () => onSelect({ id: p.id, lat: p.lat, lon: p.lon }) }}
        />
      ))}

      {/* ---- Режим кликов (В4): вершины и контур будущей области ---- */}
      {drawing && drawPoints.length >= 2 && (
        // Пока вершин меньше трёх — просто линия; дальше — замкнутый контур.
        drawPoints.length >= 3 ? (
          <Polygon
            positions={drawPoints}
            pathOptions={{ className: 'gv-area', weight: 2, fillOpacity: 0.12 }}
            interactive={false}
          />
        ) : (
          <Polyline positions={drawPoints} pathOptions={{ className: 'gv-area', weight: 2 }} interactive={false} />
        )
      )}
      {drawing &&
        drawPoints.map((point, index) => (
          <CircleMarker
            key={`v${index}`}
            center={point}
            radius={5}
            pathOptions={{ className: 'gv-area-vertex', color: '#ffffff', weight: 2, fillOpacity: 1 }}
            interactive={false}
          />
        ))}

      {/* ---- Выбранная точка ---- */}
      {shown && (
        <>
          {/* Кольцо вокруг выбранной точки — видно, даже если точка в группе. */}
          <CircleMarker
            center={[shown.lat, shown.lon]}
            radius={11}
            pathOptions={{ className: 'gv-point-selected', weight: 3, fill: false }}
            interactive={false}
          />
          <PointPopup
            point={shown}
            threshold={threshold}
            onClose={() => onSelect(null)}
            onShowSession={onShowSession}
          />
        </>
      )}
    </MapContainer>
  )
}

export default SearchMap