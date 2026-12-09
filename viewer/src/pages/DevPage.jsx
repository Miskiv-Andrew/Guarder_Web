// Временная страница для проверки слоя данных (адрес /dev).
// Кнопки вызывают эндпойнты через apiRequest() — ту же функцию,
// которой будут пользоваться настоящие экраны, — и показывают ответ.
//
// Страница нужна только разработчику: тексты не переводим (i18n),
// а в App.jsx она подключается только в режиме разработки
// (npm run dev). В сборку для пользователей (npm run build) не попадает.
// Когда появятся настоящие экраны, удалим её.

// useState — хук «состояние компонента»: значение, которое компонент
// помнит между перерисовками. Когда его меняют через set-функцию,
// React перерисовывает компонент с новым значением.
import { useState } from 'react'

import {
  Container,
  Title,
  Text,
  Group,
  Stack,
  Paper,
  Button,
  TextInput,
  PasswordInput,
  Badge,
  Code,
} from '@mantine/core'

import { apiRequest, ApiError } from '../api/client.js'
import { ENDPOINTS, USE_MOCK } from '../api/config.js'
import { getToken, saveToken, clearToken } from '../api/tokenStorage.js'
import { isMockOffline, setMockOffline } from '../mock/offline.js'

function DevPage() {
  // Поля формы входа. Сразу заполнены учётной записью руководителя.
  const [login, setLogin] = useState('leader')
  const [password, setPassword] = useState('leader')

  // Текущий токен — чтобы показывать его на странице.
  // useState(getToken()) — начальное значение берём из sessionStorage,
  // поэтому после F5 токен снова виден.
  const [token, setToken] = useState(getToken())

  // true, пока ждём ответ: кнопки в это время неактивны.
  const [loading, setLoading] = useState(false)

    // Включён ли в mock «обрыв связи».
  const [offline, setOffline] = useState(isMockOffline())

  // Переключить «обрыв связи» (действует сразу во всех вкладках).
  function toggleOffline() {
    setMockOffline(!offline)
    setOffline(!offline)
  }

  // Результат последнего запроса (что показать в нижнем блоке).
  // null — ещё ничего не вызывали.
  const [result, setResult] = useState(null)

  // -------------------------------------------------------------
  // Вызвать эндпойнт и запомнить результат для показа.
  // Возвращает данные ответа или null, если была ошибка.
  // -------------------------------------------------------------
  async function call(endpoint, body = {}, options = {}) {
    setLoading(true)
    // performance.now() — текущее время в миллисекундах с дробной частью;
    // разница «после минус до» — сколько шёл запрос.
    const startedAt = performance.now()

    try {
      const data = await apiRequest(endpoint, body, options)
      setResult({ endpoint, ok: true, ms: performance.now() - startedAt, data })
      return data
    } catch (error) {
      // ApiError — наша ошибка с видом и кодом; показываем её поля.
      // Любая другая — непредвиденная (ошибка в нашем коде).
      const shown =
        error instanceof ApiError
          ? {
              kind: error.kind,
              status: error.status,
              httpStatus: error.httpStatus,
              message: error.message,
              isInvalidToken: error.isInvalidToken,
            }
          : { kind: 'unexpected', message: String(error) }
      setResult({ endpoint, ok: false, ms: performance.now() - startedAt, data: shown })
      return null
    } finally {
      // finally выполняется в любом случае — и после успеха, и после ошибки.
      setLoading(false)
    }
  }

  // Вход: токена ещё нет, поэтому withToken: false.
  // При успехе сохраняем полученный токен.
  async function handleLogin() {
    const data = await call(ENDPOINTS.LOGIN, { login, password, client: 'web' }, { withToken: false })
    if (data) {
      saveToken(data.token)
      setToken(data.token)
    }
  }

  // Выход: стираем токен независимо от ответа (как договорились в документе).
  async function handleLogout() {
    await call(ENDPOINTS.LOGOUT)
    clearToken()
    setToken(null)
  }

  // Стереть токен только у себя, не сообщая серверу.
  // После этого любой запрос получит -2 — так можно увидеть эту ошибку.
  function handleForgetToken() {
    clearToken()
    setToken(null)
  }

  return (
    <Container py="xl">
      <Stack>
        <Group justify="space-between">
          <Title order={2}>Перевірка слою даних</Title>
          {/* Режим из config.js: куда уходят запросы */}
          <Badge color={USE_MOCK ? 'orange' : 'green'} size="lg">
            {USE_MOCK ? 'MOCK' : 'SERVER'}
          </Badge>
        </Group>

        {/* ---- Имитация обрыва связи (только mock) ---- */}
        <Paper withBorder p="md">
          <Group>
            <Button color={offline ? 'green' : 'red'} onClick={toggleOffline}>
              {offline ? 'Відновити зв\'язок' : 'Обірвати зв\'язок'}
            </Button>
            <Text size="sm">
              Mock: зв'язок із сервером — <b>{offline ? 'НЕМАЄ' : 'є'}</b>
            </Text>
          </Group>
        </Paper>


        {/* ---- Вход ---- */}
        <Paper withBorder p="md">
          <Group align="flex-end">
            {/* value — что показывать в поле;
                onChange — что делать при вводе: event.currentTarget.value — новый текст */}
            <TextInput
              label="Логін"
              value={login}
              onChange={(event) => setLogin(event.currentTarget.value)}
            />
            <PasswordInput
              label="Пароль"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              w={200}
            />
            <Button onClick={handleLogin} loading={loading}>
              login
            </Button>
          </Group>
          <Text size="sm" c="dimmed" mt="xs">
            Облікові записи mock: leader, admin, customs (пароль = логін)
          </Text>
        </Paper>

        {/* ---- Токен и остальные эндпойнты ---- */}
        <Paper withBorder p="md">
          <Text size="sm">
            Токен у sessionStorage: <Code>{token ?? 'немає'}</Code>
          </Text>

          {/* disabled={loading} — пока ждём ответ, кнопки не нажимаются */}
          <Group mt="md">
            <Button variant="light" disabled={loading} onClick={() => call(ENDPOINTS.PING)}>
              ping
            </Button>
            <Button variant="light" disabled={loading} onClick={() => call(ENDPOINTS.DEVICE_LIST)}>
              device/list
            </Button>
            <Button variant="light" disabled={loading} onClick={() => call(ENDPOINTS.USER_DIRECTORY)}>
              user/directory
            </Button>
            <Button variant="light" disabled={loading} onClick={() => call(ENDPOINTS.SESSION_ACTIVE)}>
              session/active
            </Button>
            <Button variant="light" color="red" disabled={loading} onClick={handleLogout}>
              logout
            </Button>
            <Button variant="subtle" color="gray" disabled={loading} onClick={handleForgetToken}>
              Стерти токен (без logout)
            </Button>
          </Group>
        </Paper>

        {/* ---- Результат последнего запроса ----
            {result && (...)} — показать блок, только если result не null */}
        {result && (
          <Paper withBorder p="md">
            <Group>
              <Badge color={result.ok ? 'green' : 'red'}>{result.ok ? 'OK' : 'ПОМИЛКА'}</Badge>
              <Code>{result.endpoint}</Code>
              {/* toFixed(0) — округлить до целого: 312.4 -> "312" */}
              <Text size="sm" c="dimmed">
                {result.ms.toFixed(0)} мс
              </Text>
            </Group>
            {/* JSON.stringify(..., null, 2) — превратить объект в текст
                с отступами в 2 пробела, чтобы его было удобно читать */}
            <Code block mt="sm" style={{ maxHeight: 400, overflow: 'auto' }}>
              {JSON.stringify(result.data, null, 2)}
            </Code>
          </Paper>
        )}
      </Stack>
    </Container>
  )
}

export default DevPage