// Переключатель языка UA / EN (задача А5).
// Используется в шапке и на экране входа.

// SegmentedControl — компонент Mantine: несколько вариантов в одной полосе,
// выбран всегда ровно один (как переключатель режимов).
import { SegmentedControl } from '@mantine/core'

// useTranslation — хук react-i18next. Даёт:
// t    — функцию перевода (здесь не нужна),
// i18n — объект i18next: текущий язык и функция смены языка.
import { useTranslation } from 'react-i18next'

import { SUPPORTED_LANGUAGES } from '../i18n/index.js'

function LanguageSwitcher() {
  const { i18n } = useTranslation()

  return (
    <SegmentedControl
      size="xs"
      // value — какой вариант сейчас выбран: текущий язык
      value={i18n.language}
      // onChange — что делать, когда пользователь выбрал другой вариант.
      // (code) => i18n.changeLanguage(code) — короткая запись функции («стрелочная функция»):
      // получить code и сменить язык на него. Все тексты на экране обновятся сами.
      onChange={(code) => i18n.changeLanguage(code)}
      // data — список вариантов. .map превращает каждый язык из нашего списка
      // в объект { value, label }, который ожидает SegmentedControl.
      data={SUPPORTED_LANGUAGES.map((lang) => ({ value: lang.code, label: lang.label }))}
    />
  )
}

export default LanguageSwitcher