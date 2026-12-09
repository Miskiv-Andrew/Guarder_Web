// =============================================================
// Связь между вкладками Viewer через BroadcastChannel (задача Е).
//
// BroadcastChannel — «радиоканал» браузера: сообщение, отправленное
// в канал из одной вкладки, получают все ДРУГИЕ вкладки того же
// сайта, подписанные на канал с тем же именем.
//
// Наши сообщения:
//   { type: 'token-request' }         — новая вкладка: «у кого есть токен?»
//   { type: 'token-response', token } — открытая вкладка: «вот токен»
//   { type: 'logout' }                — «вышли, все на экран входа»
// =============================================================

const CHANNEL_NAME = 'gv-auth'

// Сколько новая вкладка ждёт ответа от других, миллисекунды.
// Открытые вкладки отвечают за единицы миллисекунд; 300 — с запасом.
const TOKEN_WAIT_MS = 300

// Один канал на вкладку. Создаём при первом обращении.
// Сообщение не приходит обратно в тот же объект канала,
// поэтому вкладка не получает собственных сообщений.
let channel = null

function getChannel() {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME)
  }
  // В очень старом браузере BroadcastChannel нет — вернём null,
  // и всё просто будет работать без связи между вкладками.
  return channel
}

// Отправить сообщение другим вкладкам.
// ?. — «если канал есть, вызвать postMessage; если null — ничего не делать».
export function postTabMessage(message) {
  getChannel()?.postMessage(message)
}

// Подписаться на сообщения. handler(message) вызывается на каждое.
// Возвращает функцию отписки — её вызывают, когда слушать больше не нужно.
export function onTabMessage(handler) {
  const ch = getChannel()
  if (!ch) return () => {}

  const listener = (event) => handler(event.data) // event.data — само сообщение
  ch.addEventListener('message', listener)
  return () => ch.removeEventListener('message', listener)
}

// Спросить токен у других вкладок.
// Возвращает Promise: токен (строка) или null, если никто не ответил
// за TOKEN_WAIT_MS.
export function requestTokenFromOtherTabs() {
  return new Promise((resolve) => {
    if (!getChannel()) {
      resolve(null)
      return
    }

    // Закончить ожидание: убрать таймер и подписку, отдать результат.
    // Вызывается либо по первому ответу, либо по таймеру — что раньше.
    function finish(token) {
      clearTimeout(timer)
      unsubscribe()
      resolve(token)
    }

    const unsubscribe = onTabMessage((message) => {
      if (message.type === 'token-response' && message.token) {
        finish(message.token)
      }
    })
    const timer = setTimeout(() => finish(null), TOKEN_WAIT_MS)

    postTabMessage({ type: 'token-request' })
  })
}