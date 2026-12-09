// «Охранник» рабочих экранов (Live, Поиск).
// Не вошёл — отправляет на /login. Вошёл — показывает экран.
//
// Используется в App.jsx как маршрут-обёртка без адреса:
//   <Route element={<RequireAuth />}> ...рабочие экраны... </Route>
// Вложенный экран подставляется на место <Outlet />.

import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth.js'

function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status !== 'authenticated') {
    // state={{ from: ... }} — «записка» для экрана входа: откуда
    // нас выгнали. После входа он вернёт пользователя туда же
    // (например, на /search, а не на /live).
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export default RequireAuth