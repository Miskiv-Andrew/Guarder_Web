// =============================================================
// Mock: имитация обрыва связи с сервером.
//
// Включается и выключается кнопкой на странице /dev. Флаг хранится
// в localStorage, поэтому действует сразу во всех вкладках.
// Пока он включён:
//   - любой запрос получает ошибку «нет связи» (как при выключенном
//     сервере или пропавшем интернете);
//   - поток live обрывается.
// «Приборы» при этом продолжают работать (mock/live.js): после
// восстановления связи поток должен отдать пропущенные события.
// =============================================================

const STORAGE_KEY = 'gv-mock-offline'

export function isMockOffline() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function setMockOffline(offline) {
  try {
    if (offline) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Хранилище недоступно — имитация обрыва не работает.
  }
}