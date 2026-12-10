// Общий каркас карты для обеих вкладок (Live и Поиск).
// То, что одинаково на обеих картах, собрано здесь:
//   Г5 — подложка: схема (OpenStreetMap) или спутник (Esri);
//   Г3 — включение и выключение шаров (панель в правом верхнем углу);
//   Г8 — масштабная линейка внизу слева;
//   Г2 — координаты под курсором внизу справа;
//   Г7 — измерение расстояния: кнопка, два клика по карте, линия с подписью;
//   Г1 — легенда шкалы уровней (внизу слева, над линейкой);
//   Г9 — память: центр, масштаб, подложка и шары хранятся в localStorage.
// Свои слои (операторы, точки, маршруты) каждая карта рисует сама —
// через функцию-ребёнка (children), см. ниже.
//
// Параметры (props):
//   storageKey    — ключ в localStorage: 'gv-map-live' или 'gv-map-search';
//   defaultCenter — центр карты, если сохранённого вида нет: [lat, lon];
//   defaultZoom   — масштаб, если сохранённого вида нет;
//   layers        — список шаров для панели: [{ id, label }, ...];
//   threshold     — действующий порог (для легенды);
//   showNoData    — показать в легенде серый «немає даних» (Live);
//   measureDisabled — измерение недоступно (Поиск: идёт рисование области);
//   panelExtra    — функция (map) => дополнительные кнопки в панели
//                   (Live: «Показати всіх»); map — карта Leaflet или null;
//   children      — ФУНКЦИЯ ({ layers, restored, map }) => слои карты:
//                   layers   — какие шары включены: { id: true/false };
//                   restored — true, если вид карты взят из памяти (Г9);
//                   map      — карта Leaflet.

// Стили самого Leaflet (без них карта разваливается на куски).
import 'leaflet/dist/leaflet.css'
import './MapFrame.css'

import { useEffect, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  ScaleControl,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { Paper, Stack, SegmentedControl, Checkbox, Button, Text } from '@mantine/core'
import { IconRuler2 } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import {
  MAP_TILE_URL,
  MAP_TILE_ATTRIBUTION,
  MAP_SATELLITE_URL,
  MAP_SATELLITE_ATTRIBUTION,
} from '../../api/config.js'
import { loadMapState, saveMapState, isValidView } from '../../map/mapStorage.js'
import MapLegend from './MapLegend.jsx'
import CursorCoords from './CursorCoords.jsx'

// Подложки (Г5): адрес и подпись об авторстве — из config.js.
const BASES = {
  scheme: { url: MAP_TILE_URL, attribution: MAP_TILE_ATTRIBUTION },
  satellite: { url: MAP_SATELLITE_URL, attribution: MAP_SATELLITE_ATTRIBUTION },
}

// --- Следить за размером блока карты. ---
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

// Расстояние в метрах -> текст: «350 м» или «1,25 км».
function formatDistance(meters, t, language) {
  if (meters < 1000) return t('map.m', { value: Math.round(meters) })
  const km = new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(meters / 1000)
  return t('map.km', { value: km })
}

// --- Измерение расстояния (Г7). ---
// Компонент живёт, только пока режим измерения включён.
//   points — поставленные точки: [], [a] или [a, b] (каждая — [lat, lon]);
//   onAdd  — клик по карте, передаётся [lat, lon].
// Третий клик начинает новое измерение (это решает MapFrame в onAdd).
function MeasureLayer({ points, onAdd }) {
  const { t, i18n } = useTranslation()
  // useMapEvents — подписка на события карты; возвращает саму карту.
  const map = useMapEvents({
    click: (event) => onAdd([event.latlng.lat, event.latlng.lng]),
  })

  // map.distance — расстояние между двумя точками по поверхности Земли, в метрах.
  const distance = points.length === 2 ? map.distance(points[0], points[1]) : null

  return (
    <>
      {points.length === 2 && (
        <Polyline
          positions={points}
          pathOptions={{ className: 'gv-measure', weight: 3, dashArray: '8 6' }}
          interactive={false}
        />
      )}
      {points.map((point, index) => (
        <CircleMarker
          key={index}
          center={point}
          radius={5}
          pathOptions={{ className: 'gv-measure-end', color: '#ffffff', weight: 2, fillOpacity: 1 }}
          interactive={false}
        >
          {/* Подпись с расстоянием — у второй точки, видна всегда (permanent). */}
          {index === 1 && (
            <Tooltip permanent direction="right" offset={[8, 0]}>
              {formatDistance(distance, t, i18n.language)}
            </Tooltip>
          )}
        </CircleMarker>
      ))}
    </>
  )
}

function MapFrame({
  storageKey,
  defaultCenter,
  defaultZoom,
  layers,
  threshold,
  showNoData = false,
  measureDisabled = false,
  panelExtra,
  children,
}) {
  const { t } = useTranslation()

  // Сохранённое состояние карты (Г9). Читаем ОДИН раз, при первом показе:
  // useState(() => ...) вызывает функцию только при создании компонента.
  const [saved] = useState(() => loadMapState(storageKey))
  // Вид взят из памяти? Тогда начальный центр и масштаб — оттуда,
  // а Live не подгоняет карту под всех операторов.
  const restored = isValidView(saved)

  // Карта Leaflet. Её отдаёт MapContainer через ref={setMap}, когда она готова.
  const [map, setMap] = useState(null)

  // Подложка: 'scheme' или 'satellite'.
  const [base, setBase] = useState(saved?.base === 'satellite' ? 'satellite' : 'scheme')

  // Какие шары включены: { id: true/false }. Что не сохранено — включено.
  // Object.fromEntries([['a', true], ...]) -> { a: true, ... }
  const [visible, setVisible] = useState(() =>
    Object.fromEntries(layers.map((layer) => [layer.id, saved?.layers?.[layer.id] ?? true])),
  )

  // Измерение расстояния (Г7): null — режим выключен,
  // иначе массив поставленных точек ([], [a] или [a, b]).
  const [measure, setMeasure] = useState(null)

  // Когда измерение становится недоступным (на Поиске начали рисовать
  // область), режим измерения выключается. Это «подстройка состояния
  // при смене параметра» — так советует документация React: запомнить
  // прежнее значение параметра и сравнить прямо при отрисовке
  // (а не в useEffect — там синхронный setState запрещён правилами ESLint).
  const [prevDisabled, setPrevDisabled] = useState(measureDisabled)
  if (prevDisabled !== measureDisabled) {
    setPrevDisabled(measureDisabled)
    if (measureDisabled) setMeasure(null)
  }
  const measuring = measure != null

  // В режиме измерения — класс gv-measuring на блоке карты (см. MapFrame.css):
  // курсор-«прицел», а точки и маркеры не ловят клики — клик ставит
  // точку измерения, а не открывает подсказку.
  // className у MapContainer через props менять нельзя (затрёт классы
  // Leaflet), поэтому переключаем через classList.
  useEffect(() => {
    if (!map) return
    map.getContainer().classList.toggle('gv-measuring', measuring)
  }, [map, measuring])

  // Г9: после каждого сдвига и изменения масштаба запоминаем вид.
  // moveend приходит и после сдвига, и после изменения масштаба.
  useEffect(() => {
    if (!map) return
    function onMoveEnd() {
      const c = map.getCenter()
      // Округляем до 6 знаков (около 10 см) — длиннее хранить незачем.
      saveMapState(storageKey, {
        center: [Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6))],
        zoom: map.getZoom(),
      })
    }
    map.on('moveend', onMoveEnd)
    return () => map.off('moveend', onMoveEnd)
  }, [map, storageKey])

  // Сменить подложку и запомнить выбор.
  function changeBase(value) {
    setBase(value)
    saveMapState(storageKey, { base: value })
  }

  // Включить или выключить шар и запомнить.
  function toggleLayer(id, checked) {
    const next = { ...visible, [id]: checked }
    setVisible(next)
    saveMapState(storageKey, { layers: next })
  }

  // Кнопка «Виміряти відстань»: включить режим (пусто) или выключить (null).
  function toggleMeasure() {
    setMeasure(measuring ? null : [])
  }

  // Клик в режиме измерения: первая точка, вторая, а третий клик
  // начинает новое измерение с этой точки.
  function addMeasurePoint(point) {
    setMeasure((prev) => (prev.length >= 2 ? [point] : [...prev, point]))
  }

  return (
    // gv-map-frame (MapFrame.css): position: relative — панели поверх карты
    // ставятся от её угла; isolation: isolate — слои Leaflet (z-index до 1000)
    // остаются «внутри» этого блока и не рисуются поверх окон Mantine
    // (диалоги, список превышений из шапки).
    <div className="gv-map-frame">
      <MapContainer
        ref={setMap}
        center={restored ? saved.center : defaultCenter}
        zoom={restored ? saved.zoom : defaultZoom}
        style={{ height: '100%' }}
      >
        {/* key={base}: при смене подложки слой создаётся заново с новым адресом. */}
        <TileLayer key={base} url={BASES[base].url} attribution={BASES[base].attribution} />
        <KeepSizeInSync />

        {/* Г8. Масштабная линейка: только метры/километры. */}
        <ScaleControl position="bottomleft" imperial={false} />

        {/* Слои конкретной карты (Live или Поиск). */}
        {children({ layers: visible, restored, map })}

        {/* Г7. Измерение — поверх остальных слоёв. */}
        {measuring && <MeasureLayer points={measure} onAdd={addMeasurePoint} />}
      </MapContainer>

      {/* ---- Панель карты (Г5, Г3, Г7) — правый верхний угол ----
          Стоит ВНЕ MapContainer: клики и прокрутка по панели не
          доходят до карты (не двигают её и не ставят точки). */}
      <Paper className="gv-map-panel" shadow="md" p="xs" withBorder>
        <Stack gap={8}>
          {/* Г5. Подложка */}
          <SegmentedControl
            size="xs"
            fullWidth
            value={base}
            onChange={changeBase}
            data={[
              { value: 'scheme', label: t('map.base.scheme') },
              { value: 'satellite', label: t('map.base.satellite') },
            ]}
          />

          {/* Г3. Шары */}
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              {t('map.layers.title')}
            </Text>
            {layers.map((layer) => (
              <Checkbox
                key={layer.id}
                size="xs"
                label={layer.label}
                checked={visible[layer.id]}
                onChange={(event) => toggleLayer(layer.id, event.currentTarget.checked)}
              />
            ))}
          </Stack>

          {/* Г7. Измерение расстояния. Нажатая кнопка — синяя (filled). */}
          <Button
            size="xs"
            variant={measuring ? 'filled' : 'default'}
            leftSection={<IconRuler2 size={14} />}
            disabled={measureDisabled}
            onClick={toggleMeasure}
          >
            {t('map.measure')}
          </Button>
          {measuring && (
            <Text size="xs" c="dimmed">
              {t('map.measureHelp')}
            </Text>
          )}

          {/* Дополнительные кнопки конкретной карты. */}
          {panelExtra?.(map)}
        </Stack>
      </Paper>

      {/* Г1. Легенда — внизу слева, над линейкой. */}
      <MapLegend threshold={threshold} showNoData={showNoData} />

      {/* Г2. Координаты под курсором — внизу справа.
          Отдельный компонент со своим состоянием: при движении мыши
          перерисовывается только он, а не все маркеры карты. */}
      <CursorCoords map={map} />
    </div>
  )
}

export default MapFrame