// Корень приложения: здесь собираются тема и маршруты (какой экран по какому адресу).

// Стили Mantine подключаются один раз, в корне приложения
import '@mantine/core/styles.css'

import { MantineProvider, Container, Group, Button } from '@mantine/core'

// Из React Router берём:
// BrowserRouter — «следит» за адресом в строке браузера и сообщает его остальным частям;
// Routes        — список маршрутов: выбирает ОДИН подходящий под текущий адрес;
// Route         — один маршрут: «по такому адресу показывать такой экран»;
// Navigate      — перенаправление на другой адрес;
// Link          — ссылка, которая меняет адрес БЕЗ перезагрузки страницы.
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router'

import { theme, cssVariablesResolver } from './theme/theme.js'

// Наши экраны. Путь './pages/...' — относительно этого файла (App.jsx лежит в src)
import LoginPage from './pages/LoginPage.jsx'
import LivePage from './pages/LivePage.jsx'
import SearchPage from './pages/SearchPage.jsx'

function App() {
  return (
    // 1. Тема Mantine — снаружи всего, чтобы действовала на все экраны
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="light"
    >
      {/* 2. Роутер — внутри темы. Всё, что внутри BrowserRouter, может узнавать
             текущий адрес и переходить на другие адреса */}
      <BrowserRouter>

        {/* 3. ВРЕМЕННАЯ панель переходов, чтобы проверить маршруты.
               На следующем шаге её заменит настоящая шапка.
               Button component={Link} — кнопка Mantine, которая работает как Link:
               выглядит как кнопка, а по клику меняет адрес без перезагрузки.
               to="/live" — на какой адрес перейти */}
        <Container pt="md">
          <Group>
            <Button component={Link} to="/login" variant="light">Вход</Button>
            <Button component={Link} to="/live" variant="light">Live</Button>
            <Button component={Link} to="/search" variant="light">Поиск</Button>
          </Group>
        </Container>

        {/* 4. Маршруты. Routes смотрит на текущий адрес и показывает
               element первого подходящего Route. Остальные не показываются */}
        <Routes>
          {/* Адрес /login → экран входа */}
          <Route path="/login" element={<LoginPage />} />

          {/* Адрес /live → экран Live */}
          <Route path="/live" element={<LivePage />} />

          {/* Адрес /search → экран поиска */}
          <Route path="/search" element={<SearchPage />} />

          {/* Корень сайта "/" → сразу перенаправляем на /live.
              replace — заменить адрес в истории браузера, а не добавить новый:
              тогда кнопка «Назад» не вернёт на пустой "/" */}
          <Route path="/" element={<Navigate to="/live" replace />} />

          {/* path="*" — «любой другой адрес» (например, опечатка /lieve).
              Тоже отправляем на /live, чтобы пользователь не увидел пустую страницу */}
          <Route path="*" element={<Navigate to="/live" replace />} />
        </Routes>

      </BrowserRouter>
    </MantineProvider>
  )
}

export default App