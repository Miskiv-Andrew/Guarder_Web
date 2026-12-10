// Легенда шкалы уровней (Г1) — в левом нижнем углу карты, над линейкой.
// Строки: зелёный «до 0,20», жёлтый «0,20 – 0,30», красный «понад 0,30»;
// на Live дополнительно серый «немає даних» (Б8).
// Числа считаются от действующего порога (см. src/map/levels.js).
//
// Параметры (props):
//   threshold  — действующий порог;
//   showNoData — показать строку «немає даних».

import { Paper, Stack, Group, Text, ColorSwatch } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { LEVEL_COLOR, warningFrom, formatLevel } from '../../map/levels.js'

function MapLegend({ threshold, showNoData }) {
  const { t, i18n } = useTranslation()
  const warn = formatLevel(warningFrom(threshold), i18n.language)
  const limit = formatLevel(threshold, i18n.language)

  // Строки легенды: цвет и подпись.
  const rows = [
    { color: LEVEL_COLOR.normal, label: t('map.legend.below', { value: warn }) },
    { color: LEVEL_COLOR.warning, label: t('map.legend.between', { from: warn, to: limit }) },
    { color: LEVEL_COLOR.danger, label: t('map.legend.above', { value: limit }) },
  ]
  if (showNoData) {
    rows.push({ color: 'var(--gv-operator-lost)', label: t('map.legend.noData') })
  }

  return (
    // Положение задаёт класс gv-map-legend (MapFrame.css).
    <Paper className="gv-map-legend" shadow="sm" px={8} py={6} withBorder>
      <Stack gap={3}>
        <Text size="xs" fw={600}>
          {t('map.legend.title')}
        </Text>
        {rows.map((row) => (
          <Group key={row.label} gap={6} wrap="nowrap">
            <ColorSwatch color={row.color} size={10} withShadow={false} />
            <Text size="xs">{row.label}</Text>
          </Group>
        ))}
      </Stack>
    </Paper>
  )
}

export default MapLegend