// Экран входа (адрес /login).
// Пока это заготовка: заголовок и переключатель языка. Форму входа сделаем на этапе 3.

// Из Mantine берём компоненты для разметки:
// Container — блок по центру страницы с ограниченной шириной,
// Title — заголовок, Text — обычный текст, Group — элементы в ряд.
import { Container, Title, Text, Group } from '@mantine/core'

// useTranslation — хук для перевода текстов по ключу
import { useTranslation } from 'react-i18next'

import LanguageSwitcher from '../components/LanguageSwitcher.jsx'

// Экран — это обычный компонент React: функция, которая возвращает разметку.
// Имя с заглавной буквы, чтобы React отличал его от HTML-тегов.
function LoginPage() {
  const { t } = useTranslation()

  return (
    <Container py="xl">
      {/* Заголовок слева, переключатель языка справа (язык выбирают ещё до входа — А5) */}
      <Group justify="space-between">
        <Title order={2}>{t('pages.login.title')}</Title>
        <LanguageSwitcher />
      </Group>
      <Text c="dimmed" mt="sm">
        {t('pages.login.description')}
      </Text>
    </Container>
  )
}

// export default — «главная вещь этого файла».
// В App.jsx её подключают так: import LoginPage from './pages/LoginPage.jsx'
export default LoginPage