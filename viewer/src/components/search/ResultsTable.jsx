// Таблица результатов поиска (В8, В9).
//
// Параметры (props):
//   items     — строки из №9 measurements/list;
//   users     — справочник сотрудников (имя по user_id);
//   threshold — действующий порог (значения выше — красные);
//   selectedId — номер выбранного измерения (строка подсвечена) или null;
//   onRowClick — клик по строке, передаётся строка (В10).

import { Table, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

// Число -> текст по правилам языка: 0.18 -> «0,18» (UA) или «0.18» (EN).
function formatNumber(value, language, digits) {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

function ResultsTable({ items, users, threshold, selectedId, onRowClick }) {
  const { t, i18n } = useTranslation()

  // Имя сотрудника по id. new Map(...) — «словарь» id -> имя,
  // чтобы не перебирать весь список для каждой строки.
  const nameById = new Map(users.map((u) => [u.id, u.name]))

  return (
    // stickyHeader — заголовок остаётся на месте при прокрутке.
    <Table stickyHeader highlightOnHover striped>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t('search.col.time')}</Table.Th>
          <Table.Th>{t('search.col.employee')}</Table.Th>
          <Table.Th>{t('search.col.device')}</Table.Th>
          <Table.Th>{t('search.col.lat')}</Table.Th>
          <Table.Th>{t('search.col.lon')}</Table.Th>
          <Table.Th ta="right">
            {t('search.col.value')}, {t('live.unit')}
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {items.map((m) => {
          const noGps = m.lat == null || m.lon == null
          return (
            <Table.Tr
              key={m.id}
              onClick={() => onRowClick(m)}
              // Выбранная строка — фоном цвета темы (как в списке Live).
              bg={m.id === selectedId ? 'var(--mantine-primary-color-light)' : undefined}
              style={{ cursor: 'pointer' }}
            >
              <Table.Td>{m.time}</Table.Td>
              <Table.Td>{nameById.get(m.user_id) ?? m.user_id}</Table.Td>
              <Table.Td>{m.serial}</Table.Td>
              {noGps ? (
                // colSpan={2} — одна ячейка на две колонки.
                <Table.Td colSpan={2}>
                  <Text size="sm" c="dimmed">
                    {t('live.noGps')}
                  </Text>
                </Table.Td>
              ) : (
                <>
                  <Table.Td>{formatNumber(m.lat, i18n.language, 6)}</Table.Td>
                  <Table.Td>{formatNumber(m.lon, i18n.language, 6)}</Table.Td>
                </>
              )}
              <Table.Td ta="right">
                <Text
                  size="sm"
                  fw={m.value > threshold ? 700 : 400}
                  c={m.value > threshold ? 'var(--gv-level-danger)' : undefined}
                >
                  {formatNumber(m.value, i18n.language, 2)}
                </Text>
              </Table.Td>
            </Table.Tr>
          )
        })}
      </Table.Tbody>
    </Table>
  )
}

export default ResultsTable