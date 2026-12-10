// Карточка оператора на карте Live (Б7): открывается кликом по кружку.
// Имя, прибор, начало смены, текущий уровень, максимум за смену,
// время последнего измерения. Данные обновляются сами: карточка
// получает свежую сессию при каждом новом измерении из потока.
//
// Параметры (props):
//   op        — { session, state, pos } (см. LiveMap);
//   threshold — действующий порог (цвет уровня по шкале Г1);
//   onClose   — карточку закрыли (крестик, клик мимо, другая подсказка).

import { Popup } from 'react-leaflet'
import { Stack, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { levelOf, LEVEL_COLOR, formatLevel } from '../../map/levels.js'

function OperatorCard({ op, threshold, onClose }) {
  const { t, i18n } = useTranslation()
  const { session } = op
  const last = session.last

  // Значение с единицей и цветом уровня; нет значения — прочерк.
  function level(value) {
    if (value == null) return '—'
    return (
      // span — часть строки (не отдельный абзац).
      <Text span fw={700} c={LEVEL_COLOR[levelOf(value, threshold)]}>
        {formatLevel(value, i18n.language)} {t('live.unit')}
      </Text>
    )
  }

  return (
    // Popup с position — отдельная подсказка на карте, открывается сразу
    // и едет за оператором (position меняется с новыми измерениями).
    // offset — поднять «хвостик» подсказки над кружком.
    // eventHandlers.remove — подсказку закрыли.
    <Popup
      position={[op.pos.lat, op.pos.lon]}
      offset={[0, -6]}
      eventHandlers={{ remove: onClose }}
    >
      {/* component="div": Text по умолчанию — абзац <p>, а Leaflet даёт
          абзацам в подсказке большие отступы. */}
      <Stack gap={2}>
        <Text component="div" fw={700}>
          {session.user_name}
        </Text>
        <Text component="div" size="sm">
          {t('live.card.device')}: {session.serial}
        </Text>
        <Text component="div" size="sm">
          {t('live.card.started')}: {session.started_at}
        </Text>
        <Text component="div" size="sm">
          {t('live.card.level')}: {level(last?.value)}
        </Text>
        <Text component="div" size="sm">
          {t('live.card.max')}: {level(session.max_value)}
        </Text>
        <Text component="div" size="sm">
          {t('live.card.lastTime')}: {last?.time ?? '—'}
        </Text>
      </Stack>
    </Popup>
  )
}

export default OperatorCard