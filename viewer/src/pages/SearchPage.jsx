// Экран поиска по базе данных (адрес /search).
// Пока заготовка. Фильтры, таблицу и карту добавим на этапе 6.

import { Container, Title, Text } from '@mantine/core'

function SearchPage() {
  return (
    <Container py="xl">
      <Title order={2}>Поиск по базе данных</Title>
      <Text c="dimmed" mt="sm">
        Здесь будут фильтры, кнопка «Пошук», таблица результатов и карта.
      </Text>
    </Container>
  )
}

export default SearchPage
