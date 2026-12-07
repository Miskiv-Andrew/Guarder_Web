// Каркас рабочих экранов: шапка сверху + место для содержимого экрана под ней.
// В него вкладываются экраны Live и Поиск. Экран входа — без каркаса.

// AppShell — компонент Mantine для каркаса приложения:
// AppShell.Header — шапка, закреплённая сверху; AppShell.Main — основная область.
import { AppShell } from '@mantine/core'

// Outlet — «окно», в которое React Router подставляет вложенный экран.
// По адресу /live сюда попадёт LivePage, по адресу /search — SearchPage.
import { Outlet } from 'react-router'

import Header from './Header.jsx'

function AppLayout() {
  return (
    // header={{ height: 60 }} — высота шапки 60 пикселей.
    // Двойные фигурные скобки: внешние — «здесь JavaScript», внутренние — объект {height: 60}.
    <AppShell header={{ height: 60 }}>
      <AppShell.Header>
        <Header />
      </AppShell.Header>

      {/* AppShell.Main сам делает отступ сверху на высоту шапки,
          чтобы содержимое не пряталось под ней */}
      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}

export default AppLayout