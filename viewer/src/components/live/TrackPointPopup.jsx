// Подсказка точки маршрута на карте Live (Г4): время, уровень,
// оператор, прибор. Открывается кликом по точке маршрута.
// В точках маршрута нет имени и прибора — берём их из сессии
// выбранного оператора (маршрут показывается только у него).
//
// Параметры (props):
//   point     — точка маршрута { lat, lon, value, time };
//   session   — сессия выбранного оператора (user_name, serial);
//   threshold — действующий порог (цвет уровня по шкале Г1);
//   onClose   — подсказку закрыли.

import { Popup } from 'react-leaflet'
import { Stack, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { levelOf, LEVEL_COLOR, formatLevel } from '../../map/levels.js'

function TrackPointPopup({ point, session, threshold, onClose }) {
  const { t, i18n } = useTranslation()

  return (
    <Popup position={[point.lat, point.lon]} eventHandlers={{ remove: onClose }}>
      {/* component="div" — без больших отступов абзацев Leaflet. */}
      <Stack gap={2}>
        <Text component="div" fw={700} c={LEVEL_COLOR[levelOf(point.value, threshold)]}>
          {formatLevel(point.value, i18n.language)} {t('live.unit')}
        </Text>
        <Text component="div" size="sm">
          {point.time}
        </Text>
        <Text component="div" size="sm">
          {t('search.col.employee')}: {session.user_name}
        </Text>
        <Text component="div" size="sm">
          {t('search.col.device')}: {session.serial}
        </Text>
      </Stack>
    </Popup>
  )
}

export default TrackPointPopup