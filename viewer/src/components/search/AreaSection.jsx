// Раздел «Область пошуку» на панели фильтров (В3–В5).
//
// Три способа задать область:
//   - «Списком»  — диалог с координатами (В3);
//   - «На карті» — режим кликов по карте (В4), им управляет SearchPage;
//   - «Фігурою»  — диалог: круг, квадрат, треугольник (В5).
// Заданную область можно сбросить (= без ограничения).
//
// Параметры (props):
//   area         — filters.area: null или { type: 'polygon', points };
//   onChange     — передаётся новая область или null;
//   mapCenter    — центр карты [lat, lon] (для фигуры) или null;
//   onStartDraw  — включить режим кликов по карте;
//   drawing      — режим кликов сейчас включён.

import { useState } from 'react'
import { Stack, Group, Text, Button } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { polygonArea } from '../../search/area.js'
import CoordinatesDialog from './CoordinatesDialog.jsx'
import ShapeDialog from './ShapeDialog.jsx'

function AreaSection({ area, onChange, mapCenter, onStartDraw, drawing }) {
  const { t } = useTranslation()
  // Какой диалог открыт: 'list', 'shape' или null.
  const [dialog, setDialog] = useState(null)

  // Диалог вернул вершины — это новая область.
  function apply(points) {
    onChange(polygonArea(points))
    setDialog(null)
  }

  return (
    <Stack gap={6}>
      <Group justify="space-between">
        <Text size="sm" fw={500}>
          {t('search.area.title')}
        </Text>
        {area && (
          <Button
            variant="subtle"
            color="red"
            size="compact-sm"
            leftSection={<IconX size={14} />}
            onClick={() => onChange(null)}
          >
            {t('search.area.reset')}
          </Button>
        )}
      </Group>

      <Text size="sm" c={area ? undefined : 'dimmed'}>
        {area ? t('search.area.set', { count: area.points.length }) : t('search.area.none')}
      </Text>

      {/* Три способа — три кнопки в ряд (grow — поровну по ширине). */}
      <Group gap={6} grow>
        <Button
          variant="default"
          size="xs"
          onClick={() => setDialog('list')}
          disabled={drawing}
        >
          {t('search.area.byList')}
        </Button>
        <Button
          variant="default"
          size="xs"
          onClick={onStartDraw}
          disabled={drawing}
        >
          {t('search.area.byMap')}
        </Button>
        <Button
          variant="default"
          size="xs"
          onClick={() => setDialog('shape')}
          disabled={drawing || !mapCenter}
        >
          {t('search.area.byShape')}
        </Button>
      </Group>

      <CoordinatesDialog
        opened={dialog === 'list'}
        onClose={() => setDialog(null)}
        initial={area}
        onApply={apply}
      />
      <ShapeDialog
        opened={dialog === 'shape'}
        onClose={() => setDialog(null)}
        center={mapCenter}
        onApply={apply}
      />
    </Stack>
  )
}

export default AreaSection