// Диалог «Область фігурою» (В5): круг, квадрат или равносторонний
// треугольник с центром в центре карты.
//
// Параметры (props):
//   opened  — открыт ли диалог;
//   onClose — закрыть без изменений;
//   center  — центр карты [lat, lon] (центр фигуры);
//   onApply — передаётся список вершин [[lat, lon], ...].

import { useState } from 'react'
import { Modal, SegmentedControl, NumberInput, Text, Group, Button, Stack } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { SHAPES, shapePolygon } from '../../search/area.js'

// Размер по умолчанию и пределы, метры.
const DEFAULT_SIZE = 500
const MIN_SIZE = 10
const MAX_SIZE = 50000

function ShapeForm({ center, onClose, onApply }) {
  const { t } = useTranslation()
  const [shape, setShape] = useState('circle')
  const [size, setSize] = useState(DEFAULT_SIZE)

  // NumberInput отдаёт число или '' (поле очищено).
  const sizeOk = typeof size === 'number' && size >= MIN_SIZE && size <= MAX_SIZE

  return (
    <Stack>
      <SegmentedControl
        fullWidth
        value={shape}
        onChange={setShape}
        data={SHAPES.map((value) => ({ value, label: t(`search.area.shape.${value}`) }))}
      />
      <NumberInput
        // У круга задаём радиус, у квадрата и треугольника — сторону.
        label={t(shape === 'circle' ? 'search.area.radius' : 'search.area.side')}
        value={size}
        onChange={setSize}
        min={MIN_SIZE}
        max={MAX_SIZE}
        step={50}
        allowDecimal={false}
        error={sizeOk ? null : t('search.area.errors.size', { min: MIN_SIZE, max: MAX_SIZE })}
        data-autofocus
      />
      <Text size="sm" c="dimmed">
        {t('search.area.center', { lat: center[0].toFixed(6), lon: center[1].toFixed(6) })}
      </Text>
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>
          {t('search.area.cancel')}
        </Button>
        <Button disabled={!sizeOk} onClick={() => onApply(shapePolygon(shape, center, size))}>
          {t('search.area.apply')}
        </Button>
      </Group>
    </Stack>
  )
}

function ShapeDialog({ opened, onClose, center, onApply }) {
  const { t } = useTranslation()
  return (
    <Modal opened={opened} onClose={onClose} title={t('search.area.shapeTitle')} size="sm">
      {center && <ShapeForm center={center} onClose={onClose} onApply={onApply} />}
    </Modal>
  )
}

export default ShapeDialog