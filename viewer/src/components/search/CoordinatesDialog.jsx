// Диалог «Область списком координат» (В3).
// Пользователь вводит пары «широта, долгота» — по одной на строку
// (или вставляет готовый массив). Ошибку показываем с номером строки.
//
// Параметры (props):
//   opened   — открыт ли диалог;
//   onClose  — закрыть без изменений;
//   initial  — текущая область (её вершины подставляются в поле) или null;
//   onApply  — передаётся список вершин [[lat, lon], ...].

import { useState } from 'react'
import { Modal, Textarea, Text, Group, Button, Stack } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { parseCoordinates, pointsToText } from '../../search/area.js'

// Внутренняя часть диалога. Отдельный компонент — чтобы при каждом
// открытии поле заполнялось заново (Modal удаляет содержимое при закрытии).
function CoordinatesForm({ initial, onClose, onApply }) {
  const { t } = useTranslation()
  const [text, setText] = useState(() => (initial ? pointsToText(initial.points) : ''))
  const [error, setError] = useState(null) // { key, line }

  function apply() {
    const result = parseCoordinates(text)
    if (result.error) {
      setError(result.error)
      return
    }
    onApply(result.points)
  }

  // Текст ошибки: «Рядок 3: …» или просто «…».
  const errorText = error
    ? (error.line != null ? t('search.area.errors.line', { line: error.line }) + ' ' : '') +
      t(error.key)
    : null

  return (
    <Stack>
      <Text size="sm" c="dimmed">
        {t('search.area.listHelp')}
      </Text>
      <Textarea
        value={text}
        onChange={(event) => {
          setText(event.currentTarget.value)
          setError(null)
        }}
        placeholder={'49.8412, 24.0315\n49.8450, 24.0410\n49.8380, 24.0450'}
        autosize
        minRows={6}
        maxRows={14}
        error={errorText}
        // Моноширинный шрифт — цифры в столбик, ошибку легче найти.
        styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
        data-autofocus
      />
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>
          {t('search.area.cancel')}
        </Button>
        <Button onClick={apply}>{t('search.area.apply')}</Button>
      </Group>
    </Stack>
  )
}

function CoordinatesDialog({ opened, onClose, initial, onApply }) {
  const { t } = useTranslation()
  return (
    <Modal opened={opened} onClose={onClose} title={t('search.area.listTitle')} size="md">
      <CoordinatesForm initial={initial} onClose={onClose} onApply={onApply} />
    </Modal>
  )
}

export default CoordinatesDialog