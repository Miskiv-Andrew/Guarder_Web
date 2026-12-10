// Колокольчик превышений в шапке (Б5, Б11). Показывается только на Live.
//
// Число на колокольчике — непросмотренные превышения (эпизоды, которые
// появились после последнего открытия списка). Клик по колокольчику
// открывает список превышений: кто, где, когда, какой уровень
// (новые — сверху). Открыли список — число сбрасывается.
// Клик по строке — список закрывается, карта Live перелетает к месту
// и выделяет его кольцом.
//
// Данные — из хранилища src/live/exceedStore.js (их кладёт туда LivePage).

import { useState } from 'react'
import {
  Popover,
  Indicator,
  Tooltip,
  ActionIcon,
  ScrollArea,
  UnstyledButton,
  Group,
  Text,
} from '@mantine/core'
import { IconBell } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useExceeds, markExceedsSeen, focusExceed } from '../live/exceedStore.js'
import { LEVEL_COLOR, formatLevel } from '../map/levels.js'

// Граница между строками списка.
const BORDER = '1px solid var(--mantine-color-default-border)'

function ExceedBell() {
  const { t, i18n } = useTranslation()
  const { list, seen } = useExceeds()

  // Открыт ли список.
  const [opened, setOpened] = useState(false)

  // Непросмотренные — всё, что появилось после просмотренных.
  const unread = list.length - seen

  // Новые — сверху: [...list] — копия (reverse меняет массив «на месте»).
  const rows = [...list].reverse()

  // Клик по строке: закрыть список и показать место на карте.
  function pick(episode) {
    setOpened(false)
    focusExceed(episode)
  }

  return (
    // Popover — всплывающее окно у кнопки. Открывается по КЛИКУ (не наведению).
    //   opened / onChange — открыто ли; Popover сам зовёт onChange при клике
    //     мимо окна и клавише Esc (закрыть). Открывает и закрывает список
    //     клик по колокольчику — onClick у ActionIcon ниже: когда opened
    //     задан нами («управляемый» Popover), Popover.Target свой обработчик
    //     клика не ставит;
    //   onOpen / onClose — открыли / закрыли: всё в списке — просмотрено
    //     (и то, что пришло, пока список был открыт);
    //   position="bottom-end" — под кнопкой, по правому краю.
    <Popover
      opened={opened}
      onChange={setOpened}
      onOpen={markExceedsSeen}
      onClose={markExceedsSeen}
      position="bottom-end"
      width={380}
      shadow="md"
      withArrow
    >
      {/* Popover.Target — то, к чему «привязано» окно (рядом с ним появится). */}
      <Popover.Target>
        {/* Indicator с label — красный кружок с числом в углу колокольчика.
            disabled — непросмотренных нет: кружок не показывать. */}
        <Indicator
          label={unread}
          size={18}
          color="var(--gv-level-danger)"
          disabled={unread === 0}
        >
          {/* Подсказка при наведении; пока список открыт — не нужна. */}
          <Tooltip label={t('header.exceedances')} disabled={opened}>
            {/* Клик: открыть список, если закрыт, и закрыть, если открыт. */}
            <ActionIcon
              variant="default"
              size="lg"
              aria-label={t('header.exceedances')}
              onClick={() => setOpened((o) => !o)}
            >
              <IconBell size={20} />
            </ActionIcon>
          </Tooltip>
        </Indicator>
      </Popover.Target>

      <Popover.Dropdown p={0}>
        <Text fw={600} px="sm" py="xs" style={{ borderBottom: BORDER }}>
          {t('header.exceedances')}
        </Text>

        {rows.length === 0 && (
          <Text size="sm" c="dimmed" p="sm">
            {t('header.noExceedances')}
          </Text>
        )}

        {/* ScrollArea.Autosize — высота по содержимому, но не больше mah;
            дальше — своя прокрутка. */}
        <ScrollArea.Autosize mah={360}>
          {rows.map((episode) => (
            // UnstyledButton — кнопка без оформления: вся строка кликабельна.
            <UnstyledButton
              key={episode.id}
              display="block"
              w="100%"
              px="sm"
              py={6}
              style={{ borderBottom: BORDER }}
              onClick={() => pick(episode)}
            >
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  {/* Кто */}
                  <Text size="sm" fw={600}>
                    {episode.user_name}
                  </Text>
                  {/* Прибор и когда началось превышение */}
                  <Text size="xs" c="dimmed">
                    {episode.serial} · {episode.time}
                  </Text>
                  {/* Где — место максимума (или «немає GPS») */}
                  <Text size="xs" c="dimmed">
                    {episode.lat != null
                      ? `${episode.lat.toFixed(5)}, ${episode.lon.toFixed(5)}`
                      : t('live.noGps')}
                  </Text>
                </div>
                {/* Какой уровень — максимум за эпизод */}
                <Text size="sm" fw={700} c={LEVEL_COLOR.danger} style={{ whiteSpace: 'nowrap' }}>
                  {formatLevel(episode.max, i18n.language)} {t('live.unit')}
                </Text>
              </Group>
            </UnstyledButton>
          ))}
        </ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  )
}

export default ExceedBell