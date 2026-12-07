// Стили Mantine подключаются один раз, в корне приложения
import '@mantine/core/styles.css'

import { MantineProvider, Container, Title, Text, Group, Badge } from '@mantine/core'
import { theme, cssVariablesResolver } from './theme/theme.js'

function App() {
  return (
    // Передаём в MantineProvider нашу тему и наши CSS-переменные
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="light"
    >
      <Container py="xl">
        <Title order={1}>Guarder Viewer</Title>
        <Text c="dimmed" mt="sm">
          Проверка темы: цвета уровней радиации из CSS-переменных
        </Text>

        <Group mt="md">
          <Badge size="lg" color="var(--gv-level-normal)">Норма</Badge>
          <Badge size="lg" color="var(--gv-level-warning)">Повышенный</Badge>
          <Badge size="lg" color="var(--gv-level-danger)">Опасный</Badge>
          <Badge size="lg" color="var(--gv-operator-lost)">Нет данных</Badge>
        </Group>
      </Container>
    </MantineProvider>
  )
}

export default App