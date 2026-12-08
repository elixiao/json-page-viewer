import { useEffect, useId, useRef, useState } from 'react'
import type { Theme } from '../core/settings'
import { usePopover } from '../hooks/usePopover'
import { languageOptions, languagePreference } from '../i18n'
import { catalogs } from '../i18n/catalogs'
import { changeLanguage } from '../i18n/preferences'
import { useTranslation } from '../i18n/react'
import { useTheme } from './ThemeProvider'

const themeLabels = {
  system: 'themeSystem',
  light: 'themeLight',
  dark: 'themeDark',
} as const

const themes: Theme[] = ['system', 'light', 'dark']

const iconPaths = {
  globe:
    'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0zm5 0a4 9 0 1 0 8 0 4 9 0 1 0-8 0zM3 12h18',
  system: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  light:
    'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19m7-11a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  dark: 'M20.8 15A9 9 0 0 1 9 3.2 9 9 0 1 0 20.8 15z',
  chevron: 'm6 9 6 6 6-6',
  check: 'm5 12 4 4L19 6',
}

type IconName = keyof typeof iconPaths

function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={iconPaths[name]} />
    </svg>
  )
}

function PreferenceMenu<Value extends string>({
  label,
  icon,
  title = label,
  value,
  options,
  onSelect,
}: {
  label: string
  icon: IconName
  title?: string
  value: Value
  options: ReadonlyArray<{
    value: Value
    label: string
    icon?: IconName
    lang?: string
  }>
  onSelect: (value: Value) => void
}) {
  const [open, setOpen] = useState(false)
  const control = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = usePopover(open, trigger)
  const id = useId()

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      const element = control.current
      if (element && !event.composedPath().includes(element)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  function close() {
    trigger.current?.focus()
    setOpen(false)
  }

  return (
    <div
      ref={control}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="preference-trigger"
        aria-label={label}
        title={title}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name={icon} />
        <Icon name="chevron" size={12} />
      </button>
      {open && (
        <div
          ref={panel}
          popover="manual"
          className="popover preference-options"
          id={id}
          role="group"
          aria-label={label}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={value === option.value}
              onClick={() => {
                onSelect(option.value)
                close()
              }}
            >
              {option.icon && <Icon name={option.icon} />}
              <span lang={option.lang}>{option.label}</span>
              {value === option.value && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function ViewerPreferences() {
  const t = useTranslation()
  const { theme, changeTheme } = useTheme()

  return (
    <div className="viewer-preferences">
      <PreferenceMenu
        label={t('language')}
        icon="globe"
        value={languagePreference()}
        options={[
          { value: 'auto', label: t('automaticLanguage') },
          ...languageOptions.map((locale) => ({
            value: locale,
            label: catalogs[locale]?.languageName?.message ?? locale,
            lang: locale,
          })),
        ]}
        onSelect={changeLanguage}
      />
      <PreferenceMenu
        label={t('theme')}
        icon={theme}
        title={t(themeLabels[theme])}
        value={theme}
        options={themes.map((value) => ({
          value,
          label: t(themeLabels[value]),
          icon: value,
        }))}
        onSelect={changeTheme}
      />
    </div>
  )
}
