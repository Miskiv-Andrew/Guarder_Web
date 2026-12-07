// Экран текущей обстановки (адрес /live).
// Пока заготовка. Карту, операторов и поток данных добавим на этапе 5.

import { Container, Title, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

function LivePage() {
  const { t } = useTranslation()

  return (
    <Container py="xl">
      <Title order={2}>{t('pages.live.title')}</Title>
      <Text c="dimmed" mt="sm">
        {t('pages.live.description')}
      </Text>
    </Container>
  )
}

export default LivePage