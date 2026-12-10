// Панель фильтров экрана поиска (раздел В ТЗ) и кнопка «Пошук».
//
// Параметры (props):
//   filters    — объект фильтров (как в документе API, см. search/filters.js);
//   onChange   — функция, получает НОВЫЙ объект фильтров;
//   directories — справочники { users, devices, loading, error, reload };
//   onSearch   — нажали «Пошук»;
//   searching  — идёт поиск (кнопка показывает загрузку);
//   mapCenter  — центр карты [lat, lon] (для области-фигуры) или null;
//   onStartDraw — включить режим выбора области кликами по карте;
//   drawing    — этот режим сейчас включён.
//
// Здесь: период (В1), тип точек (В2), область (В3–В5),
// сотрудник (В6), прибор (В7).

import {
  Stack,
  Group,
  Text,
  Button,
  Select,
  SegmentedControl,
  Alert,
} from '@mantine/core'
import { DateTimePicker, DatesProvider } from '@mantine/dates'
import { IconSearch, IconRefresh, IconAlertCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

// Названия месяцев и дней недели в календаре — на украинском.
// (Английский в dayjs встроен, его подключать не нужно.)
import 'dayjs/locale/uk'

import { filtersError } from '../../search/filters.js'
import AreaSection from './AreaSection.jsx'

// Как показывать дату и время в полях периода — как в ТЗ (В1):
// «чч:мм:сс ГГ.ММ.ДД», например «08:00:00 26.12.01».
const PERIOD_FORMAT = 'HH:mm:ss YY.MM.DD'

function FilterPanel({
  filters,
  onChange,
  directories,
  onSearch,
  searching,
  mapCenter,
  onStartDraw,
  drawing,
}) {
  const { t, i18n } = useTranslation()

  // Изменить одно поле фильтров: { ...filters, [name]: value } —
  // копия всех полей, а поле name — с новым значением.
  function set(name, value) {
    onChange({ ...filters, [name]: value })
  }

  // Ошибка, которую видно сразу (например, «от» позже «до»).
  const errorKey = filtersError(filters)

  // Списки для выпадающих меню: Select работает со строками value/label.
  const userOptions = directories.users.map((u) => ({ value: String(u.id), label: u.name }))
  const deviceOptions = directories.devices.map((d) => ({
    value: d.serial,
    label: `${d.serial} · ${d.name}`,
  }))

  return (
    // DatesProvider — общие настройки календарей внутри: язык и первый
    // день недели (1 — понедельник).
    <DatesProvider settings={{ locale: i18n.language, firstDayOfWeek: 1 }}>
      <Stack gap="md">
        {/* ---- В1. Период ---- */}
        {/* Значение поля — строка «2026-12-01 08:00:00», ровно как в API. */}
        <DateTimePicker
          label={t('search.dateFrom')}
          value={filters.date_from}
          onChange={(value) => set('date_from', value)}
          valueFormat={PERIOD_FORMAT}
          withSeconds
        />
        <DateTimePicker
          label={t('search.dateTo')}
          value={filters.date_to}
          onChange={(value) => set('date_to', value)}
          valueFormat={PERIOD_FORMAT}
          withSeconds
        />

        {/* ---- В2. Тип точек ---- */}
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('search.pointsType')}
          </Text>
          <SegmentedControl
            fullWidth
            value={filters.only_exceed ? 'exceed' : 'all'}
            onChange={(value) => set('only_exceed', value === 'exceed')}
            data={[
              { value: 'all', label: t('search.allPoints') },
              { value: 'exceed', label: t('search.onlyExceed') },
            ]}
          />
        </Stack>

        {/* ---- В3–В5. Область поиска ---- */}
        <AreaSection
          area={filters.area}
          onChange={(area) => set('area', area)}
          mapCenter={mapCenter}
          onStartDraw={onStartDraw}
          drawing={drawing}
        />

        {/* ---- В6. Сотрудник, В7. Прибор ---- */}
        {/* clearable — крестик «очистить» (= все); searchable — поиск по буквам. */}
        <Select
          label={t('search.employee')}
          placeholder={t('search.allEmployees')}
          data={userOptions}
          value={filters.user_id == null ? null : String(filters.user_id)}
          onChange={(value) => set('user_id', value == null ? null : Number(value))}
          clearable
          searchable
          nothingFoundMessage={t('search.nothingFound')}
        />
        <Select
          label={t('search.device')}
          placeholder={t('search.allDevices')}
          data={deviceOptions}
          value={filters.serial}
          onChange={(value) => set('serial', value)}
          clearable
          searchable
          nothingFoundMessage={t('search.nothingFound')}
        />

        {/* Ручное обновление списков (по ТЗ сами не обновляются). */}
        <Group justify="flex-end">
          <Button
            variant="subtle"
            size="compact-sm"
            leftSection={<IconRefresh size={14} />}
            loading={directories.loading}
            onClick={directories.reload}
          >
            {t('search.reloadLists')}
          </Button>
        </Group>
        {directories.error && (
          <Alert color="red" icon={<IconAlertCircle size={18} />}>
            {t('search.errors.lists')}
          </Alert>
        )}

        {/* ---- В8. Пошук ---- */}
        {errorKey && (
          <Text c="red" size="sm">
            {t(errorKey)}
          </Text>
        )}
        <Button
          leftSection={<IconSearch size={18} />}
          onClick={onSearch}
          loading={searching}
          // Во время выбора области на карте искать нельзя:
          // сначала «Готово» или «Скасувати».
          disabled={errorKey != null || drawing}
        >
          {t('search.submit')}
        </Button>
      </Stack>
    </DatesProvider>
  )
}

export default FilterPanel