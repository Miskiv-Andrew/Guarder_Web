// Заставка на весь экран: пока проверяется вход при запуске,
// или сообщение «нет связи» с кнопкой «Повторити».
//
// Параметры (props):
//   offline — true: показать «нет связи» вместо крутилки;
//   onRetry — что делать по кнопке «Повторити».

import { Center, Stack, Loader, Text, Button } from '@mantine/core'
import { IconWifiOff } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

// { offline = false, onRetry } — достаём параметры из props;
// = false — значение по умолчанию, если параметр не передали.
function LoadingScreen({ offline = false, onRetry }) {
  const { t } = useTranslation()

  return (
    // Center h="100vh" — по центру экрана; 100vh = вся высота окна.
    <Center h="100vh">
      <Stack align="center" gap="md">
        {/* <> ... </> — «пустая обёртка» (фрагмент): группирует элементы,
            не добавляя лишнего тега в HTML */}
        {offline ? (
          <>
            <IconWifiOff size={40} color="var(--gv-level-danger)" />
            <Text>{t('loading.noConnection')}</Text>
            <Button onClick={onRetry}>{t('loading.retry')}</Button>
          </>
        ) : (
          <>
            <Loader />
            <Text c="dimmed">{t('loading.checking')}</Text>
          </>
        )}
      </Stack>
    </Center>
  )
}

export default LoadingScreen