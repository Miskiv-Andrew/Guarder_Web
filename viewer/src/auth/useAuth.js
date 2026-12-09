// =============================================================
// Хук useAuth — прочитать из контекста, кто вошёл.
//
// Пример в любом компоненте:
//   const { status, user, settings, login, logout } = useAuth()
//
//   status   — 'guest' (не вошёл) или 'authenticated' (вошёл);
//   user     — { id, name, role } или null;
//   settings — { threshold, can_edit_threshold } или null;
//   login(логин, пароль) — войти (при ошибке бросает ApiError);
//   logout() — выйти.
// =============================================================

import { useContext } from 'react'
import { AuthContext } from './AuthContext.js'

export function useAuth() {
  const auth = useContext(AuthContext)

  // Подсказка самому себе: если забыли обернуть приложение
  // в AuthProvider, сразу увидим понятную ошибку в консоли.
  if (!auth) {
    throw new Error('useAuth() вызван вне <AuthProvider>')
  }
  return auth
}