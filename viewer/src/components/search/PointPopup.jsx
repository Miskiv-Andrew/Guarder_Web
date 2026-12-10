// Подсказка с подробностями точки (Г4): время, уровень, оператор, прибор.
// Данные берёт сам — запросом №11 по номеру измерения.
//
// Параметры (props):
//   point     — { id, lat, lon } выбранной точки;
//   threshold — действующий порог (уровень выше — красный);
//   onClose   — подсказку закрыли (крестик или клик мимо);
//   onShowSession — «Показати всю сесію» (В11), передаётся session_id.

import { Popup } from 'react-leaflet'
import { Stack, Text, Loader, Button } from '@mantine/core'
import { IconRoute } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useMeasurement } from '../../search/useMeasurement.js'

function PointPopup({ point, threshold, onClose, onShowSession }) {
  const { t, i18n } = useTranslation()
  const { measurement: m, error } = useMeasurement(point.id)

  const format = (value) =>
    new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
      value,
    )

  return (
    // Popup с position — отдельная подсказка на карте, открывается сразу.
    // eventHandlers.remove — подсказку закрыли.
    <Popup position={[point.lat, point.lon]} eventHandlers={{ remove: onClose }}>
      {!m && !error && <Loader size="xs" />}
      {error && <Text component="div" size="sm">{t('search.errors.details')}</Text>}
      {/* component="div": Text по умолчанию — абзац <p>, а Leaflet даёт
          абзацам в подсказке большие отступы. */}
      {m && (
        <Stack gap={2}>
          <Text
            component="div"
            fw={700}
            c={m.value > threshold ? 'var(--gv-level-danger)' : undefined}
          >
            {format(m.value)} {t('live.unit')}
          </Text>
          <Text component="div" size="sm">{m.time}</Text>
          <Text component="div" size="sm">
            {t('search.col.employee')}: {m.user_name}
          </Text>
          <Text component="div" size="sm">
            {t('search.col.device')}: {m.serial} · {m.device_name}
          </Text>
          {/* В11: весь маршрут сессии этой точки, без фильтров поиска. */}
          <Button
            mt={6}
            size="compact-sm"
            variant="light"
            leftSection={<IconRoute size={14} />}
            onClick={() => onShowSession(m.session_id)}
          >
            {t('search.session.show')}
          </Button>
        </Stack>
      )}
    </Popup>
  )
}

export default PointPopup