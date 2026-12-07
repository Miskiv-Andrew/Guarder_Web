// Стили Mantine подключаются один раз, в корне приложения
import '@mantine/core/styles.css'

import { MantineProvider, Container, Title, Text, Button } from '@mantine/core'

function App() {
  return (
    // MantineProvider даёт всем компонентам Mantine тему (цвета, шрифты).
    // defaultColorScheme="light" — светлая тема по умолчанию
    <MantineProvider defaultColorScheme="light">
      <Container py="xl">
        <Title order={1}>Guarder Viewer</Title>
        <Text c="dimmed" mt="sm">
          Mantine подключён. Здесь будет приложение.
        </Text>
        <Button mt="md">Проверка кнопки</Button>
      </Container>
    </MantineProvider>
  )
}

export default App