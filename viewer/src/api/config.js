// =============================================================
// Настройки слоя данных (всё, что касается связи с сервером).
// Собраны в одном файле, чтобы менять их в одном месте.
// =============================================================

// true  — запросы обрабатывает mock-сервер (поддельный сервер внутри браузера,
//         папка src/mock). Нужен, пока настоящих эндпойнтов Viewer нет.
// false — запросы уходят на настоящий сервер по адресу API_BASE_URL.
export const USE_MOCK = true

// Адрес настоящего сервера, например 'https://guarder.example.com'.
// Пустая строка — запрос уходит на тот же адрес, с которого открыт Viewer
// (так будет, если Viewer разместят на одном сервере с API).
// Точный адрес дадут разработчики сервера.
export const API_BASE_URL = ''

// Сколько ждать ответа сервера, в миллисекундах (15 секунд).
// Если сервер не ответил за это время — считаем, что связи нет.
export const REQUEST_TIMEOUT_MS = 15000

// Искусственная задержка ответа mock-сервера, в миллисекундах.
// Настоящий сервер отвечает не мгновенно; с задержкой мы увидим
// заставки загрузки так же, как будет в реальной работе.
export const MOCK_DELAY_MS = 300

// Адреса всех эндпойнтов Viewer — по документу info/Guarder_Viewer_API.docx.
// В коде пишем ENDPOINTS.LOGIN, а не строку '/api/user/login':
// опечатку в имени константы подсветит редактор, а опечатку в строке — нет.
export const ENDPOINTS = {
  LOGIN: '/api/user/login', // №1
  LOGOUT: '/api/user/logout', // №2
  DEVICE_LIST: '/api/device/list', // №3
  PING: '/api/user/ping', // №4
  USER_DIRECTORY: '/api/user/directory', // №5
  SESSION_ACTIVE: '/api/session/active', // №6
  LIVE_STREAM: '/api/live/stream', // №7
  SESSION_TRACK: '/api/session/track', // №8
  MEASUREMENTS_LIST: '/api/measurements/list', // №9
  MEASUREMENTS_MAP: '/api/measurements/map', // №10
  MEASUREMENTS_GET: '/api/measurements/get', // №11
  MEASUREMENTS_EXPORT: '/api/measurements/export', // №12
}

// Подложка карты (обе вкладки: Live и Поиск). Leaflet подставляет в адрес
// масштаб {z} и номер «плитки» {x}/{y}. Сменить поставщика карт —
// поменять эти две строки (адрес и подпись об авторстве).
// Сейчас — бесплатный сервер OpenStreetMap: для разработки достаточно,
// для рабочего использования поставщика выберет заказчик.
export const MAP_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const MAP_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

// Спутниковая подложка (Г5) — Esri World Imagery: без ключа, подпись
// об авторстве обязательна. Условия использования нужно проверить
// отдельно (так записано в ТЗ). Обратите внимание: в адресе у Esri
// сначала {y}, потом {x} — не наоборот, как у OpenStreetMap.
export const MAP_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
export const MAP_SATELLITE_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
