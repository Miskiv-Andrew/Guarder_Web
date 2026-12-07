// Экран входа (адрес /login).
// Пока это заготовка: только заголовок. Форму входа сделаем на этапе 3.

// Из Mantine берём компоненты для разметки:
// Container — блок по центру страницы с ограниченной шириной,
// Title — заголовок, Text — обычный текст.
import { Container, Title, Text } from '@mantine/core'

// Экран — это обычный компонент React: функция, которая возвращает разметку.
// Имя с заглавной буквы, чтобы React отличал его от HTML-тегов.
function LoginPage() {
  return (
    <Container py="xl">
      <Title order={2}>Вход</Title>
      <Text c="dimmed" mt="sm">
        Здесь будет форма входа: логин, пароль, выбор языка.
      </Text>
    </Container>
  )
}

// export default — «главная вещь этого файла».
// В App.jsx её подключат так: import LoginPage from './pages/LoginPage.jsx'
export default LoginPage