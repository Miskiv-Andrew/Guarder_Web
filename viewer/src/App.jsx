// Корень приложения: здесь собираются тема, авторизация и маршруты
// (какой экран по какому адресу).

// Стили Mantine подключаются один раз, в корне приложения
import '@mantine/core/styles.css'

// Стили календарей (поля периода на экране поиска)
import '@mantine/dates/styles.css'

import { MantineProvider } from '@mantine/core'

// Из React Router берём:
// BrowserRouter — «следит» за адресом в строке браузера и сообщает его остальным частям;
// Routes        — список маршрутов: выбирает ОДИН подходящий под текущий адрес;
// Route         — один маршрут: «по такому адресу показывать такой экран»;
// Navigate      — перенаправление на другой адрес.
import { BrowserRouter, Routes, Route, Navigate } from 'react-router'

import { theme, cssVariablesResolver } from './theme/theme.js'

// Авторизация: AuthProvider — «кто вошёл» для всего приложения,
// RequireAuth — не пускает на рабочие экраны без входа
import AuthProvider from './auth/AuthProvider.jsx'
import RequireAuth from './components/RequireAuth.jsx'

// Каркас с шапкой для рабочих экранов
import AppLayout from './components/AppLayout.jsx'

// Наши экраны. Путь './pages/...' — относительно этого файла (App.jsx лежит в src)
import LoginPage from './pages/LoginPage.jsx'
import LivePage from './pages/LivePage.jsx'
import SearchPage from './pages/SearchPage.jsx'

// Временная страница проверки слоя данных (только для разработки)
import DevPage from './pages/DevPage.jsx'

function App() {
  return (
    // 1. Тема Mantine — снаружи всего, чтобы действовала на все экраны
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="light"
    >
      {/* 2. Авторизация — внутри темы (её заставке нужны стили Mantine)
             и снаружи роутера: пока не ясно, вошёл ли пользователь,
             маршруты вообще не показываются, только заставка */}
      <AuthProvider>
        {/* 3. Роутер. Всё, что внутри BrowserRouter, может узнавать
               текущий адрес и переходить на другие адреса */}
        <BrowserRouter>
          <Routes>
            {/* Экран входа — БЕЗ шапки, поэтому стоит отдельно */}
            <Route path="/login" element={<LoginPage />} />

            {/* Страница /dev — только в режиме разработки.
                import.meta.env.DEV — true при npm run dev и false в сборке
                npm run build. Запись {условие && <Route ... />} значит:
                «добавить маршрут, только если условие истинно».
                В сборке для пользователей адреса /dev не будет. */}
            {import.meta.env.DEV && <Route path="/dev" element={<DevPage />} />}

            {/* ВЛОЖЕННЫЕ маршруты — рабочие экраны. Два уровня обёрток без path:
                1) RequireAuth — проверка входа: не вошёл -> на /login;
                2) AppLayout — шапка; сам экран подставляется в его <Outlet />.
                Так проверка и шапка пишутся один раз, а не в каждом экране. */}
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                {/* Адрес /live → шапка + экран Live */}
                <Route path="/live" element={<LivePage />} />

                {/* Адрес /search → шапка + экран поиска */}
                <Route path="/search" element={<SearchPage />} />
              </Route>
            </Route>

            {/* Корень сайта "/" → сразу перенаправляем на /live.
                replace — заменить адрес в истории браузера, а не добавить новый:
                тогда кнопка «Назад» не вернёт на пустой "/" */}
            <Route path="/" element={<Navigate to="/live" replace />} />

            {/* path="*" — «любой другой адрес» (например, опечатка /lieve).
                Тоже отправляем на /live, чтобы пользователь не увидел пустую страницу */}
            <Route path="*" element={<Navigate to="/live" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </MantineProvider>
  )
}

export default App