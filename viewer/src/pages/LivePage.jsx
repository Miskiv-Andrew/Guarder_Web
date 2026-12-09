// Экран текущей обстановки (адрес /live).
// Слева — список операторов в работе, справа — карта.
//
// Данные: запрос session/active (кто сейчас в работе и где).
// Пока они загружаются при открытии экрана и по кнопке «Оновити».
// Обновление в реальном времени (поток live) — во второй части этапа.

import { useEffect, useState } from 'react'
import { Box, Flex, Group, Title, ActionIcon, Tooltip, Text, Loader, Center, Alert, ScrollArea } from '@mantine/core'
import { IconRefresh, IconAlertCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { apiRequest } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'
import { useAuth } from '../auth/useAuth.js'
import { operatorState, OPERATOR_STATE } from '../live/operators.js'
import OperatorList from '../components/live/OperatorList.jsx'
import LiveMap from '../components/live/LiveMap.jsx'

// Порядок в списке: сначала то, что требует внимания.
const STATE_ORDER = {
  [OPERATOR_STATE.DANGER]: 0,
  [OPERATOR_STATE.LOST]: 1,
  [OPERATOR_STATE.NORMAL]: 2,
  [OPERATOR_STATE.WAITING]: 3,
}

function LivePage() {
  const { t } = useTranslation()
  const { settings } = useAuth() // settings.threshold — действующий порог

  const [data, setData] = useState(null) // ответ session/active
  const [error, setError] = useState(null) // ошибка загрузки или null
  const [loading, setLoading] = useState(true) // идёт загрузка
  const [reloadKey, setReloadKey] = useState(0) // +1 — загрузить заново
  const [selectedId, setSelectedId] = useState(null) // выбранный оператор

  // Загрузка данных: при открытии экрана и при каждом изменении reloadKey.
  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const response = await apiRequest(ENDPOINTS.SESSION_ACTIVE)
        if (cancelled) return
        setData(response)
        setError(null)
      } catch (err) {
        // -2 обрабатывает AuthProvider (выход на вход) — здесь не показываем.
        if (!cancelled && !err.isInvalidToken) setError(err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // Кнопка «Оновити».
  function reload() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  // Из «сырых» сессий — операторы с вычисленным состоянием, по порядку.
  // ...operatorState(...) добавляет поля state и minutesAgo.
  const operators = (data?.sessions ?? [])
    .map((session) => ({
      session,
      ...operatorState(session, data.server_time, settings.threshold),
    }))
    .sort(
      (a, b) =>
        STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
        a.session.user_name.localeCompare(b.session.user_name),
    )

  return (
    // Высота — всё окно минус шапка (--app-shell-header-height задаёт AppShell).
    <Flex h="calc(100dvh - var(--app-shell-header-height))">
      {/* ---- Левая панель: список ---- */}
      <Flex
        direction="column"
        w={360}
        style={{ borderRight: '1px solid var(--mantine-color-default-border)' }}
      >
        <Group justify="space-between" px="md" py="sm">
          <Title order={5}>
            {t('live.operators')}
            {data && ` (${operators.length})`}
          </Title>
          <Tooltip label={t('live.refresh')}>
            <ActionIcon variant="default" onClick={reload} loading={loading} aria-label={t('live.refresh')}>
              <IconRefresh size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>

        {error && (
          <Alert color="red" icon={<IconAlertCircle size={18} />} mx="md" mb="sm">
            {t('live.loadError')}
          </Alert>
        )}

        {/* ScrollArea — своя прокрутка списка; flex={1} — занять остаток высоты */}
        <ScrollArea flex={1}>
          {!data && loading && (
            <Center py="xl">
              <Loader size="sm" />
            </Center>
          )}
          {data && operators.length === 0 && (
            <Text c="dimmed" size="sm" px="md">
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
        <LiveMap operators={operators} selectedId={selectedId} onSelect={setSelectedId} />
      </Box>
    </Flex>
  )
}

export default LivePage