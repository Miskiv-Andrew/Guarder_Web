// Общая шапка приложения. Показывается на экранах Live и Поиск (на экране входа её нет).
// Все тексты берутся из файлов переводов через функцию t('ключ').

import { Group, Title, Text, Button, ActionIcon, Indicator, Tooltip, ColorSwatch } from '@mantine/core'

// Значки из библиотеки Tabler Icons. Каждый значок — это React-компонент.
import { IconBell, IconLogout, IconExternalLink, IconRadar } from '@tabler/icons-react'

// useLocation — «хук» React Router: возвращает текущий адрес.
// Хук — специальная функция React, имя всегда начинается с use.
// Вызывать хуки можно только внутри компонента, в самом его начале.
// useNavigate — хук, который даёт функцию для перехода на другой адрес из кода.
// import { useLocation, useNavigate } from 'react-router'

// useLocation — «хук» React Router: возвращает текущий адрес.
// Хук — специальная функция React, имя всегда начинается с use.
// Вызывать хуки можно только внутри компонента, в самом его начале.
import { useLocation } from 'react-router'

// useTranslation — хук react-i18next, даёт функцию t для перевода по ключу
import { useTranslation } from 'react-i18next'

import LanguageSwitcher from './LanguageSwitcher.jsx'


// useAuth — кто вошёл и функция выхода (см. src/auth)
import { useAuth } from '../auth/useAuth.js'

function Header() {
  // location.pathname — путь текущего адреса, например "/live" или "/search"
  const location = useLocation()

  // navigate("/login") — перейти на экран входа (как клик по ссылке, но из кода)
  // const navigate = useNavigate()
  
  // user — кто вошёл ({ id, name, role }), logout — функция выхода
  const { user, logout } = useAuth()

  // t('header.logout') вернёт «Вийти» или «Log out» — в зависимости от языка.
  // Когда язык меняется, React сам перерисует шапку с новыми текстами.
  const { t } = useTranslation()

  // Мы на экране Live? От этого зависит, какую кнопку показывать:
  // на Live — «Відкрити пошук», на Поиске — «Відкрити Live» (задача Е2).
  const isLive = location.pathname === '/live'
  const otherPath = isLive ? '/search' : '/live'
  const otherLabel = isLive ? t('header.openSearch') : t('header.openLive')

  // ВРЕМЕННЫЕ данные-заглушки. Настоящие появятся на этапе 3 (вход) и 5 (Live).
  // const userName = 'Петренко'
  // const isConnected = true      // есть ли связь с сервером (Б6)
  // const exceedCount = 3         // сколько новых превышений (Б5)

  // Что делать по кнопке «Вийти». Пока просто переходим на экран входа.
  // На этапе 3 здесь добавится запрос logout к серверу и очистка токена.
  // function handleLogout() {
  //   navigate('/login')
  // }

  // ВРЕМЕННЫЕ данные-заглушки. Настоящие появятся на этапе Live.
  const isConnected = true      // есть ли связь с сервером (Б6)
  const exceedCount = 3         // сколько новых превышений (Б5)

  // Кнопка «Вийти»: logout() сообщает серверу, стирает токен
  // и выводит из всех вкладок. На экран входа переводить не нужно:
  // RequireAuth увидит, что пользователь вышел, и сделает это сам.
  function handleLogout() {
    logout()
  }


  return (
    // Group — ставит элементы в ряд.
    // h="100%" — на всю высоту шапки, px="md" — отступы слева и справа,
    // justify="space-between" — левую и правую части разнести к краям.
    <Group h="100%" px="md" justify="space-between">

      {/* ЛЕВАЯ ЧАСТЬ: значок и название приложения */}
      <Group gap="xs">
        <IconRadar size={28} color="var(--mantine-primary-color-filled)" />
        <Title order={3}>{t('app.title')}</Title>
      </Group>

      {/* ПРАВАЯ ЧАСТЬ: связь, превышения, переход в другую вкладку, пользователь, выход */}
      <Group gap="md">

        {/* Индикатор связи с сервером (Б6).
            Если isConnected — зелёная точка и «есть связь», иначе красная и «нет связи».
            Запись  условие ? А : Б  — «если условие верно, то А, иначе Б».
            ColorSwatch — просто цветной кружок заданного размера. */}
        <Group gap={6}>
          <ColorSwatch
            color={isConnected ? 'var(--gv-level-normal)' : 'var(--gv-level-danger)'}
            size={10}
            withShadow={false}
          />
          <Text size="sm" c="dimmed">
            {isConnected ? t('header.connected') : t('header.disconnected')}
          </Text>
        </Group>

        {/* Колокольчик превышений (Б5, Б11).
            Indicator с label — красный кружок с числом в углу колокольчика.
            disabled={exceedCount === 0} — если превышений нет, кружок не показывать.
            Tooltip — подсказка при наведении мыши. */}
        <Tooltip label={t('header.exceedances')}>
          <Indicator
            label={exceedCount}
            size={18}
            color="var(--gv-level-danger)"
            disabled={exceedCount === 0}
          >
            {/* ActionIcon — кнопка-значок. variant="default" — с рамкой.
                Пока по клику ничего не происходит: список превышений сделаем на этапе 5 */}
            <ActionIcon variant="default" size="lg" aria-label={t('header.exceedances')}>
              <IconBell size={20} />
            </ActionIcon>
          </Indicator>
        </Tooltip>

        {/* Кнопка открытия другого режима В НОВОЙ ВКЛАДКЕ (Е2).
            component="a" — кнопка Mantine работает как обычная HTML-ссылка <a>.
            target="_blank" — открыть в новой вкладке.
            Здесь нужен обычный <a>, а не Link из React Router: Link меняет экран
            в ТОЙ ЖЕ вкладке, а нам нужна новая. */}
        <Button
          component="a"
          href={otherPath}
          target="_blank"
          variant="light"
          leftSection={<IconExternalLink size={16} />}
        >
          {otherLabel}
        </Button>

        {/* Переключатель языка UA / EN (А5) */}
        <LanguageSwitcher />

        {/* Имя вошедшего пользователя */}
        {/* <Text size="sm" fw={500}>{userName}</Text> */}
        <Text size="sm" fw={500}>{user.name}</Text>

        {/* Кнопка выхода (А2). onClick — что выполнить по клику.
            Передаём саму функцию handleLogout, без скобок: React вызовет её при клике.
            Если написать handleLogout() со скобками, она выполнилась бы сразу при отрисовке. */}
        <Tooltip label={t('header.logout')}>
          <ActionIcon variant="default" size="lg" onClick={handleLogout} aria-label={t('header.logout')}>
            <IconLogout size={20} />
          </ActionIcon>
        </Tooltip>

      </Group>
    </Group>
  )
}

export default Header