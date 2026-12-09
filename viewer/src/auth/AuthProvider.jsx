// =============================================================
// AuthProvider — хранит «кто вошёл» и управляет входом/выходом.
// Оборачивает всё приложение (см. App.jsx), поэтому любой
// компонент может узнать пользователя через useAuth().
//
// Что делает:
//  1. При запуске (в т.ч. после F5 и в новой вкладке) восстанавливает
//     вход без пароля: токен из sessionStorage или от другой
//     вкладки -> ping -> данные пользователя. Пока идёт проверка —
//     заставка загрузки.
//  2. login() / logout() для формы входа и кнопки «Вийти».
//  3. Пока пользователь вошёл — ping раз в 5 минут (продление токена).
//  4. Связь с другими вкладками: отдаёт им токен, выходит вместе с ними.
//  5. Ответ -2 на любой запрос любого экрана — выход на форму входа.
// =============================================================

import { useEffect, useState } from 'react'

import { AuthContext } from './AuthContext.js'
import { onTabMessage, postTabMessage, requestTokenFromOtherTabs } from './tabSync.js'
import { apiRequest, setInvalidTokenHandler } from '../api/client.js'
import { ENDPOINTS } from '../api/config.js'
import { getToken, saveToken, clearToken } from '../api/tokenStorage.js'
import LoadingScreen from '../components/LoadingScreen.jsx'

// Как часто отправлять ping, миллисекунды (5 минут).
const PING_INTERVAL_MS = 5 * 60 * 1000

// ---------------- Возможные состояния ----------------
// Всё состояние авторизации — один объект { status, user, settings }.
// status:
//   'checking'      — идёт проверка при запуске (заставка);
//   'offline'       — проверить не удалось: нет связи (кнопка «Повторити»);
//   'guest'         — не вошёл (форма входа);
//   'authenticated' — вошёл.
const CHECKING = { status: 'checking', user: null, settings: null }
const OFFLINE = { status: 'offline', user: null, settings: null }
const GUEST = { status: 'guest', user: null, settings: null }

// Состояние «вошёл» из ответа login или ping (там есть user и settings).
function authenticatedState(data) {
  return { status: 'authenticated', user: data.user, settings: data.settings }
}

// Забыть вход в этой вкладке и сказать другим вкладкам сделать то же.
function forgetSession() {
  clearToken()
  postTabMessage({ type: 'logout' })
}

// { children } — всё, что написано внутри <AuthProvider>...</AuthProvider>.
function AuthProvider({ children }) {
  const [auth, setAuth] = useState(CHECKING)

  // Номер попытки запуска. Кнопка «Повторити» увеличивает его,
  // и проверка при запуске (эффект ниже) выполняется заново.
  const [attempt, setAttempt] = useState(0)

  // ---------- 1. Проверка при запуске ----------
  // useEffect(функция, [зависимости]) — выполнить функцию ПОСЛЕ
  // отрисовки, и снова — когда изменится что-то из зависимостей.
  // Здесь зависимость одна — attempt.
  useEffect(() => {
    // Если компонент успел «размонтироваться» (или эффект перезапущен)
    // до прихода ответа — результат уже не нужен, игнорируем его.
    let cancelled = false

    async function start() {
      // Токен из своей вкладки, а если нет — спросить у других.
      // ?? — «если слева null, взять то, что справа».
      const token = getToken() ?? (await requestTokenFromOtherTabs())
      if (cancelled) return

      if (!token) {
        setAuth(GUEST)
        return
      }
      saveToken(token) // токен от другой вкладки — сохранить у себя

      try {
        const data = await apiRequest(ENDPOINTS.PING)
        if (!cancelled) setAuth(authenticatedState(data))
      } catch (error) {
        if (cancelled) return
        if (error.isInvalidToken) {
          // -2: токен истёк или отозван — на форму входа.
          clearToken()
          setAuth(GUEST)
        } else {
          // Нет связи или сбой сервера: токен НЕ стираем,
          // он может быть ещё жив. Показываем «Повторити».
          setAuth(OFFLINE)
        }
      }
    }

    start()

    // Функция, которую возвращает эффект, — «уборка»:
    // React вызывает её перед повтором эффекта и при удалении компонента.
    return () => {
      cancelled = true
    }
  }, [attempt])

  // ---------- 3. Ping раз в 5 минут ----------
  useEffect(() => {
    if (auth.status !== 'authenticated') return

    // setInterval — вызывать функцию каждые PING_INTERVAL_MS.
    const timerId = setInterval(async () => {
      try {
        const data = await apiRequest(ENDPOINTS.PING)
        // Обновляем и данные: порог или право могли измениться.
        setAuth(authenticatedState(data))
      } catch (error) {
        if (error.isInvalidToken) {
          forgetSession()
          setAuth(GUEST)
        }
        // Нет связи — ничего не делаем, попробуем при следующем ping.
      }
    }, PING_INTERVAL_MS)

    // Уборка: остановить таймер, когда пользователь вышел.
    return () => clearInterval(timerId)
  }, [auth.status])

  // ---------- 4. Сообщения от других вкладок ----------
  // [] — без зависимостей: подписаться один раз при запуске.
  // onTabMessage возвращает функцию отписки — она и есть «уборка».
  useEffect(() => {
    return onTabMessage((message) => {
      if (message.type === 'token-request') {
        // Новая вкладка просит токен. Отвечаем, если он у нас есть.
        const token = getToken()
        if (token) postTabMessage({ type: 'token-response', token })
      } else if (message.type === 'logout') {
        // В другой вкладке вышли — выходим и здесь.
        clearToken()
        setAuth(GUEST)
      }
    })
  }, [])

  // ---------- 5. Ответ -2 на любой запрос ----------
  // Сообщаем apiRequest, что делать при -2: забыть вход (во всех
  // вкладках) и показать форму входа. При удалении компонента — убираем.
  useEffect(() => {
    setInvalidTokenHandler(() => {
      forgetSession()
      setAuth(GUEST)
    })
    return () => setInvalidTokenHandler(null)
  }, [])


  // ---------- 2. Вход и выход ----------

  // Вход. При ошибке apiRequest бросит ApiError — её ловит
  // форма входа и показывает понятное сообщение.
  async function login(loginName, password) {
    const data = await apiRequest(
      ENDPOINTS.LOGIN,
      { login: loginName, password, client: 'web' },
      { withToken: false },
    )
    saveToken(data.token)
    setAuth(authenticatedState(data))
  }

  // Выход. Сообщаем серверу, но выходим при ЛЮБОМ ответе
  // (нет связи, -2 и т.п.) — пользователь нажал «Вийти».
  async function logout() {
    try {
      await apiRequest(ENDPOINTS.LOGOUT)
    } catch {
      // Ошибку не показываем.
    }
    forgetSession()
    setAuth(GUEST)
  }

  // Повторить проверку при запуске (кнопка «Повторити»).
  function retry() {
    setAuth(CHECKING)
    setAttempt((n) => n + 1) // (n) => n + 1 — «взять текущее значение и прибавить 1»
  }

  // ---------- Что показать ----------

  // Пока не знаем, вошёл ли пользователь, приложение не показываем:
  // иначе на долю секунды мелькнула бы форма входа.
  if (auth.status === 'checking') {
    return <LoadingScreen />
  }
  if (auth.status === 'offline') {
    return <LoadingScreen offline onRetry={retry} />
  }

  // Кладём в контекст состояние и функции входа/выхода.
  // { ...auth, login, logout } — поля status, user, settings плюс две функции.
  // В React 19 контекст используется прямо как компонент: <AuthContext value=...>.
  return <AuthContext value={{ ...auth, login, logout }}>{children}</AuthContext>
}

export default AuthProvider