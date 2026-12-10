// Экран текущей обстановки (адрес /live).
// Слева — список операторов в работе и выбор периода маршрута,
// справа — карта.
//
// Данные приходят в реальном времени (хук useLiveData: снимок +
// поток). У выбранного оператора на карте — маршрут (хук useTrack).
//
// Превышения (Б5, Б11): эпизоды считает useLiveData, а экран передаёт
// их в хранилище exceedStore — оттуда их берёт колокольчик в шапке.
// Обратно из хранилища приходят: что уже просмотрено (у операторов
// с непросмотренным превышением на карте пульсирует кольцо) и
// выбранное в списке место (карта перелетает к нему).

import { useEffect, useState } from 'react'
import {
  Box,
  Flex,
  Group,
  Title,
  ActionIcon,
  Tooltip,
  Text,
  Loader,
  Center,
  Alert,
  ScrollArea,
  SegmentedControl,
} from '@mantine/core'
import { IconRefresh, IconAlertCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useAuth } from '../auth/useAuth.js'
import { operatorState, OPERATOR_STATE } from '../live/operators.js'
import { useLiveData } from '../live/useLiveData.js'
import {
  useExceeds,
  publishExceeds,
  resetExceeds,
  clearExceedFocus,
} from '../live/exceedStore.js'
import { useTrack } from '../live/useTrack.js'
import { useNow } from '../live/useNow.js'
import OperatorList from '../components/live/OperatorList.jsx'
import LiveMap from '../components/live/LiveMap.jsx'

// Порядок в списке: сначала то, что требует внимания.
const STATE_ORDER = {
  [OPERATOR_STATE.DANGER]: 0,
  [OPERATOR_STATE.WARNING]: 1,
  [OPERATOR_STATE.LOST]: 2,
  [OPERATOR_STATE.NORMAL]: 3,
  [OPERATOR_STATE.WAITING]: 4,
}

// Как часто пересчитывать «N хв тому» и «немає даних», миллисекунды.
const CLOCK_TICK_MS = 15 * 1000

function LivePage() {
  const { t } = useTranslation()
  const { settings } = useAuth() // settings.threshold — действующий порог

  // Данные в реальном времени (порог нужен для эпизодов превышений).
  const { sessions, trails, exceeds, offsetMs, error, loading, reload } = useLiveData(
    settings.threshold,
  )

  // Список превышений изменился — отдать его колокольчику в шапке.
  // publishExceeds — не setState React, а запись во внешнее хранилище,
  // поэтому вызывать её в useEffect можно.
  useEffect(() => {
    publishExceeds(exceeds)
  }, [exceeds])

  // Ушли с экрана Live — список превышений очистить.
  // Функция, которую возвращает useEffect, вызывается при уходе с экрана.
  useEffect(() => resetExceeds, [])

  // Что уже просмотрено и куда показать (клик по строке списка).
  const { list: exceedList, seen, focus } = useExceeds()
  // Сессии с непросмотренными превышениями: list.slice(seen) — эпизоды
  // после просмотренных. Set — «набор» без повторов, has() — есть ли в нём.
  const unseenIds = new Set(exceedList.slice(seen).map((e) => e.session_id))

  // Текущее время, обновляется каждые 15 секунд.
  const now = useNow(CLOCK_TICK_MS)

  const [selectedId, setSelectedId] = useState(null) // выбранный оператор
  const [period, setPeriod] = useState('1h') // период маршрута (Б2)

  // Маршрут выбранного: загруженный с сервера + новые точки из потока.
  const track = useTrack(selectedId, period, offsetMs)
  let trackPoints = null
  if (track) {
    const lastTime = track.points.at(-1)?.time ?? ''
    // Из потока берём только точки новее последней загруженной.
    const fresh = (trails[selectedId] ?? []).filter((p) => p.time > lastTime)
    trackPoints = [...track.points, ...fresh]
  }

  // Из сессий — операторы с вычисленным состоянием, по порядку.
  // now + offsetMs — «сейчас» по часам сервера.
  const operators = (sessions ?? [])
    .map((session) => ({
      session,
      ...operatorState(session, now + offsetMs, settings.threshold),
    }))
    .sort(
      (a, b) =>
        STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
        a.session.user_name.localeCompare(b.session.user_name),
    )

  return (
    // Высота — всё окно минус шапка (--app-shell-header-height задаёт AppShell).
    <Flex h="calc(100dvh - var(--app-shell-header-height))">
      {/* ---- Левая панель ---- */}
      <Flex
        direction="column"
        w={360}
        style={{ borderRight: '1px solid var(--mantine-color-default-border)' }}
      >
        <Group justify="space-between" px="md" pt="sm">
          <Title order={5}>
            {t('live.operators')}
            {sessions && ` (${operators.length})`}
          </Title>
          <Tooltip label={t('live.refresh')}>
            <ActionIcon variant="default" onClick={reload} loading={loading} aria-label={t('live.refresh')}>
              <IconRefresh size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>

        {/* Период маршрута выбранного оператора (Б2) */}
        <Group gap="xs" px="md" py="sm" wrap="nowrap">
          <Text size="sm" c="dimmed">
            {t('live.route')}:
          </Text>
          <SegmentedControl
            size="xs"
            value={period}
            onChange={setPeriod}
            data={[
              { value: '30m', label: t('live.period30m') },
              { value: '1h', label: t('live.period1h') },
              { value: 'all', label: t('live.periodAll') },
            ]}
          />
        </Group>

        {error && (
          <Alert color="red" icon={<IconAlertCircle size={18} />} mx="md" mb="sm">
            {t('live.loadError')}
          </Alert>
        )}

        {/* ScrollArea — своя прокрутка списка; flex={1} — занять остаток высоты */}
        <ScrollArea flex={1} style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          {!sessions && loading && (
            <Center py="xl">
              <Loader size="sm" />
            </Center>
          )}
          {sessions && operators.length === 0 && (
            <Text c="dimmed" size="sm" p="md">
              {t('live.empty')}
            </Text>
          )}
          <OperatorList
            operators={operators}
            selectedId={selectedId}
            onSelect={setSelectedId}
            threshold={settings.threshold}
          />
        </ScrollArea>
      </Flex>

      {/* ---- Справа: карта на всё оставшееся место ---- */}
      <Box flex={1}>
        <LiveMap
          operators={operators}
          selectedId={selectedId}
          onSelect={setSelectedId}
          track={trackPoints}
          threshold={settings.threshold}
          unseenIds={unseenIds}
          focus={focus}
          onClearFocus={clearExceedFocus}
        />
      </Box>
    </Flex>
  )
}

export default LivePage