// Экран поиска по базе данных (адрес /search).
// Слева — фильтры и кнопка «Пошук», справа — результат: сколько найдено,
// сортировка («Опції») и таблица. Карту добавим на следующем шаге.

import { useState } from 'react'
import { Flex, Group, Text, Select, Button, Alert, ScrollArea, Center } from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useAuth } from '../auth/useAuth.js'
import { emptyFilters, SORT_OPTIONS } from '../search/filters.js'
import { useDirectories } from '../search/useDirectories.js'
import { useSearch } from '../search/useSearch.js'
import FilterPanel from '../components/search/FilterPanel.jsx'
import ResultsTable from '../components/search/ResultsTable.jsx'

function SearchPage() {
  const { t, i18n } = useTranslation()
  const { settings } = useAuth() // settings.threshold — действующий порог

  // Фильтры на панели. useState(emptyFilters) — функция вызовется
  // один раз, при первом показе экрана.
  const [filters, setFilters] = useState(emptyFilters)
  const [sort, setSort] = useState('time_desc')

  const directories = useDirectories()
  const search = useSearch()

  // Сменили сортировку: если поиск уже был — повторить с новым порядком.
  function handleSort(value) {
    setSort(value)
    search.changeSort(value)
  }

  // Число с разделением тысяч: 12345 -> «12 345».
  const formatCount = (n) => new Intl.NumberFormat(i18n.language).format(n)

  return (
    <Flex h="calc(100dvh - var(--app-shell-header-height))">
      {/* ---- Левая панель: фильтры ---- */}
      <ScrollArea
        w={320}
        p="md"
        style={{ borderRight: '1px solid var(--mantine-color-default-border)', flexShrink: 0 }}
      >
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          directories={directories}
          onSearch={() => search.run(filters, sort)}
          searching={search.loading}
        />
      </ScrollArea>

      {/* ---- Справа: результат ---- */}
      <Flex direction="column" flex={1} miw={0}>
        <Group justify="space-between" px="md" py="sm">
          <Text fw={500}>
            {search.total == null
              ? t('search.hint')
              : t('search.found', { count: formatCount(search.total) })}
          </Text>
          {/* В9. Сортировка — селект «Опції» */}
          <Select
            w={260}
            label={null}
            aria-label={t('search.options')}
            value={sort}
            onChange={(value) => value && handleSort(value)}
            data={SORT_OPTIONS.map((value) => ({ value, label: t(`search.sort.${value}`) }))}
            allowDeselect={false}
          />
        </Group>

        {search.error && (
          <Alert color="red" icon={<IconAlertCircle size={18} />} mx="md" mb="sm">
            {t('search.errors.search')}
          </Alert>
        )}

        <ScrollArea flex={1} style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          {search.total === 0 && (
            <Text c="dimmed" p="md">
              {t('search.nothing')}
            </Text>
          )}
          {search.items.length > 0 && (
            <>
              <ResultsTable items={search.items} users={directories.users} threshold={settings.threshold} />
              {/* Показано N из M; «Показати ще» — следующая часть. */}
              <Center py="md">
                <Group>
                  <Text size="sm" c="dimmed">
                    {t('search.shown', {
                      shown: formatCount(search.items.length),
                      total: formatCount(search.total),
                    })}
                  </Text>
                  {search.nextCursor != null && (
                    <Button variant="default" size="xs" onClick={search.loadMore} loading={search.loading}>
                      {t('search.more')}
                    </Button>
                  )}
                </Group>
              </Center>
            </>
          )}
        </ScrollArea>
      </Flex>
    </Flex>
  )
}

export default SearchPage