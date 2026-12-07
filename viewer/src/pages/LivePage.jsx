// Экран текущей обстановки (адрес /live).
// Пока заготовка. Карту, операторов и поток данных добавим на этапе 5.

import { Container, Title, Text } from '@mantine/core'

function LivePage() {
  return (
    <Container py="xl">
      <Title order={2}>Live — текущая обстановка</Title>
      <Text c="dimmed" mt="sm">
        Здесь будут карта с работающими операторами, их маршруты и превышения.
      </Text>
    </Container>
  )
}

export default LivePage