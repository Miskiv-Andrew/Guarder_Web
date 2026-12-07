import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Настройка языков. Подключаем ДО App, чтобы переводы были готовы
// к моменту, когда начнут рисоваться экраны.
import './i18n/index.js'

import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)