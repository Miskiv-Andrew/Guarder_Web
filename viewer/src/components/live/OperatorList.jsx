// Список операторов в работе (левая панель экрана Live).
// Каждая строка: цвет состояния, имя, прибор, последнее значение,
// когда пришло последнее измерение. Клик по строке — выбрать оператора
// (карта перелетит к нему).
//
// Параметры (props):
//   operators  — список { session, state, minutesAgo };
//   selectedId — session_id выбранного оператора или null;
//   onSelect   — функция, вызывается с session_id при клике;
//   threshold  — действующий порог (чтобы отметить максимум выше порога).

import { Stack, Group, Text, ColorSwatch, UnstyledButton, Badge } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { OPERATOR_STATE, STATE_COLOR, hasPosition } from '../../live/operators.js'

// Число -> текст по правилам языка: 0.18 -> «0,18» (UA) или «0.18» (EN).
// Intl.NumberFormat — встроенный в браузер «форматировщик» чисел.
function formatValue(value, language) {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function OperatorList({ operators, selectedId, onSelect, threshold }) {
  const { t, i18n } = useTranslation()

  // Подпись под именем: когда было последнее измерение.
  function statusText(op) {
    if (op.state === OPERATOR_STATE.WAITING) return t('live.waiting')
    if (op.state === OPERATOR_STATE.LOST) {
      return op.minutesAgo == null
        ? t('live.noDataYet')
        : t('live.lost', { minutes: op.minutesAgo })
    }
    if (!hasPosition(op.session)) return t('live.noGps')
    return op.minutesAgo === 0 ? t('live.justNow') : t('live.minutesAgo', { minutes: op.minutesAgo })
  }

  return (
    <Stack gap={0}>
      {operators.map((op) => {
        const { session } = op
        const isSelected = session.session_id === selectedId
        return (
          // UnstyledButton — кнопка без оформления: вся строка кликабельна.
          <UnstyledButton
            key={session.session_id}
            onClick={() => onSelect(session.session_id)}
            px="md"
            py="sm"
            // Выбранная строка — с голубым фоном; у всех — линия снизу.
            style={{
              backgroundColor: isSelected ? 'var(--mantine-primary-color-light)' : undefined,
              borderBottom: '1px solid var(--mantine-color-default-border)',
            }}
          >
            {/* wrap="nowrap" — не переносить элементы на новую строку */}
            <Group justify="space-between" wrap="nowrap">
              <Group gap="sm" wrap="nowrap">
                <ColorSwatch color={STATE_COLOR[op.state]} size={14} withShadow={false} />
                <div>
                  <Text size="sm" fw={600}>
                    {session.user_name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {session.serial} · {statusText(op)}
                  </Text>
                </div>
              </Group>

              {/* Справа: последнее значение (цветом уровня, если он жёлтый
                или красный) и (если был) максимум выше порога */}
              <Stack gap={2} align="flex-end">
                {session.last && (
                  <Text
                    size="sm"
                    fw={600}

                    c={ op.state === OPERATOR_STATE.DANGER || op.state === OPERATOR_STATE.WARNING ? STATE_COLOR[op.state] : undefined }

                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {formatValue(session.last.value, i18n.language)} {t('live.unit')}
                  </Text>
                )}
                {session.max_value > threshold && (
                  <Badge size="xs" color="red" variant="light">
                    {t('live.max')} {formatValue(session.max_value, i18n.language)}
                  </Badge>
                )}
              </Stack>
            </Group>
          </UnstyledButton>
        )
      })}
    </Stack>
  )
}

export default OperatorList