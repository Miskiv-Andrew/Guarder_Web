// Экран поиска по базе данных (адрес /search).
// Пока заготовка. Фильтры, таблицу и карту добавим на этапе 6.

import { Container, Title, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

function SearchPage() {
  const { t } = useTranslation()

  return (
    <Container py="xl">
      <Title order={2}>{t('pages.search.title')}</Title>
      <Text c="dimmed" mt="sm">
        {t('pages.search.description')}
      </Text>
    </Container>
  )
}

export default SearchPage