// Настройка языков интерфейса (i18n — сокращение от internationalization:
// между буквами i и n стоит 18 букв).
//
// Как это работает:
// - все тексты интерфейса лежат в файлах переводов locales/uk.json и locales/en.json;
// - в коде вместо текста пишем КЛЮЧ, например t('header.logout');
// - i18next подставляет текст на выбранном языке: «Вийти» или «Log out».
// Новый язык = новый файл перевода + одна строка в SUPPORTED_LANGUAGES ниже.

import i18n from 'i18next'

// initReactI18next — «мостик» между i18next и React:
// после него в компонентах можно пользоваться хуком useTranslation()
import { initReactI18next } from 'react-i18next'

// Файлы переводов. Vite умеет подключать JSON как обычный объект JavaScript.
import uk from './locales/uk.json'
import en from './locales/en.json'

// Список языков, которые есть в приложении.
// code — код языка, label — как он подписан на переключателе.
export const SUPPORTED_LANGUAGES = [
  { code: 'uk', label: 'UA' },
  { code: 'en', label: 'EN' },
]

// Язык по умолчанию — украинский
const DEFAULT_LANGUAGE = 'uk'

// Под этим именем выбранный язык запоминается в браузере (localStorage).
// Язык — личное удобство пользователя, на сервер он не передаётся.
const STORAGE_KEY = 'gv-language'

// Прочитать сохранённый язык. try/catch — потому что в некоторых режимах браузера
// (например, с запретом сохранения данных) обращение к localStorage вызывает ошибку.
// Тогда просто берём язык по умолчанию.
function loadSavedLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    // .some(...) — «есть ли в списке хотя бы один язык с таким кодом».
    // Защита от мусора в хранилище: незнакомый код не используем.
    if (SUPPORTED_LANGUAGES.some((lang) => lang.code === saved)) {
      return saved
    }
  } catch {
    // ничего не делаем: вернём язык по умолчанию
  }
  return DEFAULT_LANGUAGE
}

i18n
  .use(initReactI18next)     // подключаем i18next к React
  .init({
    // resources — все переводы. translation — стандартное имя набора текстов.
    resources: {
      uk: { translation: uk },
      en: { translation: en },
    },
    lng: loadSavedLanguage(),        // с какого языка начать
    fallbackLng: DEFAULT_LANGUAGE,   // если в каком-то языке нет ключа — взять из украинского
    interpolation: {
      // React сам защищает вывод текста от вставки HTML, поэтому
      // дополнительное экранирование в i18next не нужно
      escapeValue: false,
    },
  })

// Событие «язык сменился». Срабатывает при каждом переключении.
i18n.on('languageChanged', (lng) => {
  // 1. Запомнить выбор в браузере
  try {
    localStorage.setItem(STORAGE_KEY, lng)
  } catch {
    // не получилось сохранить — не страшно, язык просто не запомнится
  }
  // 2. Обновить атрибут lang у страницы (<html lang="uk">):
  //    по нему браузер выбирает правила переносов, озвучку для незрячих и т.п.
  document.documentElement.lang = lng
})

// При запуске тоже выставляем lang под стартовый язык
document.documentElement.lang = i18n.language

export default i18n