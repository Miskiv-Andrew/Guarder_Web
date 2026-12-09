// Экран входа (адрес /login): логин, пароль, кнопка «Увійти»,
// переключатель языка (язык выбирают ещё до входа — А5).

import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import {
  Container,
  Paper,
  Title,
  Group,
  Stack,
  TextInput,
  PasswordInput,
  Button,
  Alert,
} from '@mantine/core'
import { IconRadar, IconAlertCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import { useAuth } from '../auth/useAuth.js'
import { ERROR_KIND } from '../api/client.js'

// Какое сообщение показать для ошибки входа.
// Возвращаем не готовый текст, а КЛЮЧ перевода (и параметры):
// тогда при смене языка сообщение тоже переведётся.
function loginErrorMessage(error) {
  if (error.kind === ERROR_KIND.API && error.status === -4) {
    return { key: 'login.errors.wrongCredentials' }
  }
  if (error.kind === ERROR_KIND.API && error.status === -5) {
    return { key: 'login.errors.noAccess' }
  }
  if (error.kind === ERROR_KIND.NETWORK || error.kind === ERROR_KIND.TIMEOUT) {
    return { key: 'login.errors.noConnection' }
  }
  // Всё остальное — показываем код, чтобы было что сообщить разработчикам.
  return {
    key: 'login.errors.unknown',
    params: { code: error.status ?? error.httpStatus ?? error.kind ?? '?' },
  }
}

function LoginPage() {
  const { t } = useTranslation()
  const { status, login } = useAuth()
  const location = useLocation()

  // Поля формы.
  const [loginName, setLoginName] = useState('')
  const [password, setPassword] = useState('')

  // true — запрос отправлен, ждём ответ (кнопка с крутилкой).
  const [submitting, setSubmitting] = useState(false)

  // Сообщение об ошибке { key, params } или null.
  const [error, setError] = useState(null)

  // Отправка формы (кнопка «Увійти» или Enter в поле).
  async function handleSubmit(event) {
    // Без этого браузер по-старому перезагрузил бы страницу,
    // отправив форму сам. Нам это не нужно — отправляем через login().
    event.preventDefault()

    setSubmitting(true)
    setError(null)
    try {
      // trim() — убрать случайные пробелы по краям логина.
      await login(loginName.trim(), password)
      // При успехе ничего делать не нужно: AuthProvider сменит status
      // на 'authenticated', экран перерисуется и сработает <Navigate> ниже.
    } catch (err) {
      setError(loginErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  // Уже вошёл — на экран, откуда пришли (записка от RequireAuth),
  // или на /live. ?. и ?? — на случай, если записки нет.
  if (status === 'authenticated') {
    return <Navigate to={location.state?.from ?? '/live'} replace />
  }

  return (
    // size={420} — ширина колонки 420 пикселей; py={80} — отступ сверху и снизу.
    <Container size={420} py={80}>
      {/* Название приложения слева, язык справа */}
      <Group justify="space-between" mb="lg">
        <Group gap="xs">
          <IconRadar size={28} color="var(--mantine-primary-color-filled)" />
          <Title order={3}>{t('app.title')}</Title>
        </Group>
        <LanguageSwitcher />
      </Group>

      {/* Paper — «карточка» с рамкой и тенью */}
      <Paper withBorder shadow="sm" p="xl">
        {/* onSubmit — срабатывает по кнопке type="submit" и по Enter */}
        <form onSubmit={handleSubmit}>
          <Stack>
            <Title order={2}>{t('login.title')}</Title>

            {/* Ошибка — только если она есть */}
            {error && (
              <Alert color="red" icon={<IconAlertCircle size={18} />}>
                {t(error.key, error.params)}
              </Alert>
            )}

            {/* autoComplete — подсказка браузеру: это логин и пароль,
                можно предложить сохранённые данные */}
            <TextInput
              label={t('login.login')}
              value={loginName}
              onChange={(event) => setLoginName(event.currentTarget.value)}
              autoComplete="username"
              autoFocus
            />
            <PasswordInput
              label={t('login.password')}
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              autoComplete="current-password"
            />

            {/* Кнопка неактивна, пока поля пустые */}
            <Button
              type="submit"
              fullWidth
              mt="sm"
              loading={submitting}
              disabled={!loginName.trim() || !password}
            >
              {t('login.submit')}
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  )
}

export default LoginPage