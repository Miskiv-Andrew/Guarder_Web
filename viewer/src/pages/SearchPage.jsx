// Экран поиска по базе данных (адрес /search).
// Слева — фильтры и кнопка «Пошук». Справа сверху — карта с найденными
// точками, снизу — сколько найдено, сортировка («Опції»), выгрузка CSV
// и таблица.
// Клик по строке таблицы или по точке на карте выбирает точку:
// карта показывает её и подсказку с подробностями. Из подсказки —
// «Показати всю сесію» (В11).
// Область поиска кликами по карте (В4) — особый режим карты: над картой
// появляется панель с кнопками «Готово» / «Скасувати».

import { useState } from 'react'
import {
  Box,
  Flex,
  Group,
  Stack,
  Text,
  Select,
  Button,
  Alert,
  ScrollArea,
  Center,
  Paper,
  Loader,
} from '@mantine/core'
import { IconAlertCircle, IconDownload, IconCheck, IconArrowBackUp, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useAuth } from '../auth/useAuth.js'
import { ENDPOINTS } from '../api/config.js'
import { downloadFile } from '../api/download.js'
import { emptyFilters, SORT_OPTIONS } from '../search/filters.js'
import { polygonArea, MIN_VERTICES } from '../search/area.js'
import { useDirectories } from '../search/useDirectories.js'
import { useSearch } from '../search/useSearch.js'
import { useMapData } from '../search/useMapData.js'
import { useSessionTrack } from '../search/useSessionTrack.js'
import FilterPanel from '../components/search/FilterPanel.jsx'
import ResultsTable from '../components/search/ResultsTable.jsx'
import SearchMap from '../components/search/SearchMap.jsx'

// Граница между частями экрана.
const BORDER = '1px solid var(--mantine-color-default-border)'

function SearchPage() {
  const { t, i18n } = useTranslation()
  const { settings } = useAuth() // settings.threshold — действующий порог

  // Фильтры на панели. useState(emptyFilters) — функция вызовется
  // один раз, при первом показе экрана.
  const [filters, setFilters] = useState(emptyFilters)
  const [sort, setSort] = useState('time_desc')

  const directories = useDirectories()
  const search = useSearch()

  // Что видно на карте ({ bounds, zoom, center }) — сообщает сама карта.
  const [view, setView] = useState(null)
  // Точки и группы для карты — по фильтрам последнего поиска.
  // ?. и ?? — «если поиска ещё не было, то null».
  const mapData = useMapData(search.applied?.filters ?? null, view)

  // Выбранная точка { id, lat, lon } или null.
  const [selected, setSelected] = useState(null)

  // Режим кликов по карте (В4): вершины будущей области или null —
  // режим выключен.
  const [drawPoints, setDrawPoints] = useState(null)

  // «Показати всю сесію» (В11): номер сессии или null.
  const [sessionId, setSessionId] = useState(null)
  const session = useSessionTrack(sessionId)

  // Выгрузка CSV: идёт ли сейчас и была ли ошибка.
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)

  // «Пошук»: новый поиск, прежний выбор точки снимаем.
  function handleSearch() {
    setSelected(null)
    search.run(filters, sort)
  }

  // Сменили сортировку: если поиск уже был — повторить с новым порядком.
  function handleSort(value) {
    setSort(value)
    search.changeSort(value)
  }

  // ---- Режим кликов по карте (В4) ----
  function startDraw() {
    setSelected(null)
    setDrawPoints([])
  }
  function finishDraw() {
    setFilters({ ...filters, area: polygonArea(drawPoints) })
    setDrawPoints(null)
  }

  // ---- Выгрузка CSV (В12) ----
  // Выгружается ВЕСЬ результат последнего поиска, в порядке таблицы.
  async function handleExport() {
    setExporting(true)
    setExportError(false)
    try {
      await downloadFile(ENDPOINTS.MEASUREMENTS_EXPORT, {
        filters: search.applied.filters,
        sort: search.applied.sort,
      })
    } catch (err) {
      if (!err.isInvalidToken) setExportError(true)
    }
    setExporting(false)
  }

  // Число с разделением тысяч: 12345 -> «12 345».
  const formatCount = (n) => new Intl.NumberFormat(i18n.language).format(n)

  // Подпись маршрута сессии: «Сесія №123 · 08:02:10 – 16:07:00 · точок: 960».
  function sessionLabel() {
    const points = session.points
    const time = (p) => p.time.slice(11)
    const period = points.length ? ` · ${time(points[0])} – ${time(points.at(-1))}` : ''
    return `${t('search.session.title', { id: sessionId })}${period} · ${t('search.session.points', {
      count: formatCount(points.length),
    })}`
  }

  return (
    <Flex h="calc(100dvh - var(--app-shell-header-height))">
      {/* ---- Левая панель: фильтры ---- */}
      <ScrollArea w={340} p="md" style={{ borderRight: BORDER, flexShrink: 0 }}>
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          directories={directories}
          onSearch={handleSearch}
          searching={search.loading}
          mapCenter={view?.center ?? null}
          onStartDraw={startDraw}
          drawing={drawPoints != null}
        />
      </ScrollArea>

      {/* ---- Справа: карта сверху, результат снизу ---- */}
      <Flex direction="column" flex={1} miw={0}>
        {/* Карта занимает всё, что осталось над результатом.
            pos="relative" — чтобы панели поверх карты ставились от её угла.
            isolation: isolate — слои Leaflet (у них z-index до 1000) остаются
            «внутри» этого блока и не рисуются поверх диалогов Mantine. */}
        <Box flex={1} mih={250} pos="relative" style={{ isolation: 'isolate' }}>
          <SearchMap
            mapData={mapData}
            selected={selected}
            onSelect={setSelected}
            onView={setView}
            threshold={settings.threshold}
            area={filters.area}
            drawPoints={drawPoints}
            onDrawClick={(point) => setDrawPoints([...drawPoints, point])}
            session={session?.points ? session : null}
            onShowSession={(id) => {
              setSelected(null)
              setSessionId(id)
            }}
          />

          {/* Панели поверх карты — сверху по центру.
              zIndex 1000 — выше слоёв Leaflet (у них до 700). */}
          <Stack
            pos="absolute"
            top={10}
            left="50%"
            style={{ transform: 'translateX(-50%)', zIndex: 1000 }}
            gap={8}
            align="center"
          >
            {/* Режим кликов по карте (В4). */}
            {drawPoints != null && (
              <Paper shadow="md" p="sm" withBorder>
                <Stack gap={8}>
                  <Text size="sm">
                    {t('search.area.drawHelp', { count: drawPoints.length, min: MIN_VERTICES })}
                  </Text>
                  <Group gap={6} justify="flex-end">
                    <Button
                      size="xs"
                      variant="default"
                      leftSection={<IconArrowBackUp size={14} />}
                      disabled={drawPoints.length === 0}
                      onClick={() => setDrawPoints(drawPoints.slice(0, -1))}
                    >
                      {t('search.area.undo')}
                    </Button>
                    <Button size="xs" variant="default" onClick={() => setDrawPoints(null)}>
                      {t('search.area.cancel')}
                    </Button>
                    <Button
                      size="xs"
                      leftSection={<IconCheck size={14} />}
                      disabled={drawPoints.length < MIN_VERTICES}
                      onClick={finishDraw}
                    >
                      {t('search.area.done')}
                    </Button>
                  </Group>
                </Stack>
              </Paper>
            )}

            {/* Маршрут сессии (В11): что показано и кнопка «Сховати». */}
            {sessionId != null && (
              <Paper shadow="md" px="sm" py={6} withBorder>
                <Group gap="sm" wrap="nowrap">
                  {!session && <Loader size="xs" />}
                  <Text size="sm">
                    {!session && t('search.session.loading')}
                    {session?.error && t('search.session.error')}
                    {session?.points && sessionLabel()}
                  </Text>
                  <Button
                    size="compact-sm"
                    variant="subtle"
                    leftSection={<IconX size={14} />}
                    onClick={() => setSessionId(null)}
                  >
                    {t('search.session.hide')}
                  </Button>
                </Group>
              </Paper>
            )}
          </Stack>
        </Box>

        {/* Результат: 45% высоты, своя прокрутка таблицы. */}
        <Flex direction="column" h="45%" style={{ borderTop: BORDER }}>
          <Group justify="space-between" px="md" py="sm">
            <Text fw={500}>
              {search.total == null
                ? t('search.hint')
                : t('search.found', { count: formatCount(search.total) })}
            </Text>
            <Group gap="sm">
              {/* В9. Сортировка — селект «Опції» */}
              <Select
                w={260}
                aria-label={t('search.options')}
                value={sort}
                onChange={(value) => value && handleSort(value)}
                data={SORT_OPTIONS.map((value) => ({ value, label: t(`search.sort.${value}`) }))}
                allowDeselect={false}
              />
              {/* В12. Выгрузка всего результата в CSV — только после поиска. */}
              <Button
                variant="default"
                leftSection={<IconDownload size={16} />}
                onClick={handleExport}
                loading={exporting}
                disabled={!search.total}
              >
                {t('search.export')}
              </Button>
            </Group>
          </Group>

          {search.error && (
            <Alert color="red" icon={<IconAlertCircle size={18} />} mx="md" mb="sm">
              {t('search.errors.search')}
            </Alert>
          )}
          {exportError && (
            <Alert
              color="red"
              icon={<IconAlertCircle size={18} />}
              mx="md"
              mb="sm"
              withCloseButton
              onClose={() => setExportError(false)}
            >
              {t('search.errors.export')}
            </Alert>
          )}

          {/* mih={0} — без этого блок не сжимается и прокрутка не работает. */}
          <ScrollArea flex={1} mih={0} style={{ borderTop: BORDER }}>
            {search.total === 0 && (
              <Text c="dimmed" p="md">
                {t('search.nothing')}
              </Text>
            )}
            {search.items.length > 0 && (
              <>
                <ResultsTable
                  items={search.items}
                  users={directories.users}
                  threshold={settings.threshold}
                  selectedId={selected?.id ?? null}
                  onRowClick={(m) => setSelected({ id: m.id, lat: m.lat, lon: m.lon })}
                />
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
    </Flex>
  )
}

export default SearchPage