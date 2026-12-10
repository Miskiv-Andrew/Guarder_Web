// Карта экрана Live: операторы в работе — цветные кружки на месте
// последнего измерения; у выбранного оператора — маршрут.
// Общее для обеих карт (подложка, шары, линейка, координаты, измерение,
// легенда, память вида) — в MapFrame (src/components/map/).
//
// Здесь:
//   Б1, Б4 — операторы на карте, перелёт к выбранному;
//   Г1     — цвет оператора и точек маршрута по шкале уровней;
//   Г3     — шары «Оператори», «Маршрут», «Точки»;
//   Г4     — клик по точке маршрута: время, уровень, оператор, прибор.
//
// Параметры (props):
//   operators  — список { session, state, minutesAgo } (см. LivePage);
//   selectedId — session_id выбранного оператора или null;
//   onSelect   — функция, вызывается с session_id при клике по кружку;
//   track      — точки маршрута выбранного оператора или null;
//   threshold  — действующий порог (цвета по шкале Г1).

import './LiveMap.css'

import { useEffect, useRef, useState } from 'react'
// CircleMarker — кружок; Polyline — ломаная линия (маршрут);
// Tooltip — подпись при наведении;
// useMap — хук: доступ к карте из компонента ВНУТРИ карты.
import { CircleMarker, Polyline, Tooltip, useMap } from 'react-leaflet'
import { useTranslation } from 'react-i18next'

import { markerPosition, stateClass } from '../../live/operators.js'
import { levelClass } from '../../map/levels.js'
import MapFrame from '../map/MapFrame.jsx'
import TrackPointPopup from './TrackPointPopup.jsx'

// Центр Львова и масштаб по умолчанию — пока нет ни одного оператора
// и вид карты ещё не сохранён.
const LVIV_CENTER = [49.8397, 24.0297]
const DEFAULT_ZOOM = 13

// Как показывать всех операторов: отступ от краёв и наибольший масштаб.
const FIT_OPTIONS = { padding: [40, 40], maxZoom: 15 }

// --- Вспомогательный компонент: при первой загрузке показать всех. ---
// Ничего не рисует (возвращает null) — только управляет картой.
// Работает, только если вид карты НЕ сохранён (Г9): иначе карта
// открывается там, где руководитель закончил работу.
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
      map.fitBounds(positions, FIT_OPTIONS)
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
  const { t } = useTranslation()

  // Подсказка точки маршрута (Г4): { sessionId, point } или null.
  const [trackPoint, setTrackPoint] = useState(null)

  // Операторы, у которых известно место (pos — { lat, lon }).
  // Без единой точки с GPS оператор на карту не попадает.
  const placed = operators
    .map((op) => ({ ...op, pos: markerPosition(op.session) }))
    .filter((op) => op.pos != null)
  const positions = placed.map((op) => [op.pos.lat, op.pos.lon])
  const selected = placed.find((op) => op.session.session_id === selectedId)

  // Точки маршрута с координатами (без GPS — пропускаем).
  const trackPoints = (track ?? []).filter((p) => p.lat != null && p.lon != null)

  // Шары для панели карты (Г3).
  const layers = [
    { id: 'operators', label: t('map.layers.operators') },
    { id: 'route', label: t('map.layers.route') },
    { id: 'points', label: t('map.layers.points') },
  ]

  return (
    <MapFrame
      storageKey="gv-map-live"
      defaultCenter={LVIV_CENTER}
      defaultZoom={DEFAULT_ZOOM}
      layers={layers}
      threshold={threshold}
      showNoData
    >
      {/* MapFrame вызывает эту функцию и рисует то, что она вернёт.
          layers — какие шары включены, restored — вид взят из памяти. */}
      {({ layers: visible, restored }) => (
        <>
          {/* Вид не сохранён — при первой загрузке показать всех. */}
          {!restored && <FitToOperators positions={positions} />}
          <FlyToSelected
            selectedId={selectedId}
            lat={selected?.pos.lat}
            lon={selected?.pos.lon}
          />

          {/* ---- Маршрут выбранного (шар «Маршрут») ----
              Рисуем ДО кружков операторов, чтобы кружки были поверх линии. */}
          {visible.route && trackPoints.length > 1 && (
            <Polyline
              positions={trackPoints.map((p) => [p.lat, p.lon])}
              pathOptions={{ className: 'gv-track', weight: 3, opacity: 0.8 }}
              interactive={false}
            />
          )}

          {/* ---- Точки маршрута (шар «Точки», Г1, Г4) ----
              Цвет — по шкале уровней. Клик — подсказка с подробностями. */}
          {visible.points &&
            trackPoints.map((p) => (
              // Ключ — время точки: у точек из потока нет id.
              <CircleMarker
                key={p.time}
                center={[p.lat, p.lon]}
                radius={4}
                pathOptions={{
                  className: levelClass(p.value, threshold),
                  color: '#ffffff',
                  weight: 1,
                  fillOpacity: 1,
                }}
                // Клик не передаётся карте: иначе карта закрыла бы
                // только что открытую подсказку.
                bubblingMouseEvents={false}
                eventHandlers={{ click: () => setTrackPoint({ sessionId: selectedId, point: p }) }}
              />
            ))}

          {/* ---- Операторы (шар «Оператори») ---- */}
          {visible.operators &&
            placed.map((op) => {
              const id = op.session.session_id
              const isSelected = id === selectedId
              return (
                // key — уникальный ключ каждого элемента списка: по нему React
                // понимает, какой кружок изменился, а какой новый.
                // Состояние входит в ключ: Leaflet не умеет менять класс (цвет)
                // у готового кружка, поэтому при смене состояния кружок
                // создаётся заново — уже нужного цвета.
                <CircleMarker
                  key={`${id}-${op.state}`}
                  center={[op.pos.lat, op.pos.lon]}
                  radius={isSelected ? 12 : 8}
                  // pathOptions — вид кружка: белая обводка; заливка — из CSS по классу.
                  pathOptions={{
                    className: stateClass(op.state),
                    color: '#ffffff',
                    weight: isSelected ? 3 : 2,
                    fillOpacity: 1,
                  }}
                  // eventHandlers — реакции на события карты: клик по кружку.
                  eventHandlers={{ click: () => onSelect(id) }}
                >
                  {/* Подпись при наведении мыши: имя оператора */}
                  <Tooltip direction="top" offset={[0, -8]}>
                    {op.session.user_name}
                  </Tooltip>
                </CircleMarker>
              )
            })}

          {/* ---- Подсказка точки маршрута (Г4) ----
              Только для маршрута того оператора, который сейчас выбран. */}
          {visible.points && selected && trackPoint?.sessionId === selectedId && (
            <TrackPointPopup
              point={trackPoint.point}
              session={selected.session}
              threshold={threshold}
              onClose={() => setTrackPoint(null)}
            />
          )}
        </>
      )}
    </MapFrame>
  )
}

export default LiveMap