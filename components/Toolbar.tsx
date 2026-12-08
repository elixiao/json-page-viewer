import { ViewerPreferences } from './ViewerPreferences'
import { useTranslation } from '../i18n/react'
import { usePopover } from '../hooks/usePopover'
import { useEffect, useId, useRef, useState } from 'react'
import { EXPAND_DEPTHS } from '../core/tree'

interface Props {
  raw: boolean
  wrapSource: boolean
  onToggleSourceWrap: () => void
  fullWidth: boolean
  onToggleWidth: () => void
  searchOpen: boolean
  onSearch: () => void
  activeDepth: number
  customDepth: boolean
  onActiveDepthChange: (depth: number) => void
  copied: boolean
  onToggle: () => void
  onExpand: () => void
  onCollapse: () => void
  onCopyOriginal: () => void
  onCopyFormatted: () => void
}

export function Toolbar(props: Props) {
  const t = useTranslation()
  const [open, setOpen] = useState<'depth' | 'more' | null>(null)
  const nav = useRef<HTMLElement>(null)
  const depthTrigger = useRef<HTMLButtonElement>(null)
  const moreTrigger = useRef<HTMLButtonElement>(null)
  const depthPanel = usePopover(open === 'depth', depthTrigger)
  const morePanel = usePopover(open === 'more', moreTrigger)
  const id = useId()
  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (nav.current && !event.composedPath().includes(nav.current))
        setOpen(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])
  function action(callback: () => void) {
    callback()
    if (open) (open === 'depth' ? depthTrigger : moreTrigger).current?.focus()
    setOpen(null)
  }
  return (
    <nav
      ref={nav}
      aria-label={t('jsonActions')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          ;(open === 'depth' ? depthTrigger : moreTrigger).current?.focus()
          setOpen(null)
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null)
      }}
    >
      {props.raw ? (
        <>
          <button
            type="button"
            aria-pressed={props.wrapSource}
            onClick={() => action(props.onToggleSourceWrap)}
          >
            {t('wrapLines')}
          </button>
          <button type="button" onClick={() => action(props.onToggle)}>
            {t('backToTree')}
          </button>
        </>
      ) : (
        <div className="popover-anchor">
          <button
            ref={depthTrigger}
            type="button"
            aria-label={t('expandDepth')}
            aria-expanded={open === 'depth'}
            aria-controls={`${id}-depth`}
            onClick={() => setOpen(open === 'depth' ? null : 'depth')}
          >
            {props.customDepth
              ? t('expandDepth')
              : props.activeDepth === 0
                ? t('collapseAll')
                : props.activeDepth === Infinity
                  ? t('expandAll')
                  : t('expandLevels', props.activeDepth)}{' '}
            ▾
          </button>
          {open === 'depth' && (
            <div
              ref={depthPanel}
              popover="manual"
              className="popover"
              id={`${id}-depth`}
              role="group"
              aria-label={t('expandOptions')}
            >
              {EXPAND_DEPTHS.map((depth) => (
                <button
                  key={depth}
                  type="button"
                  aria-pressed={
                    !props.customDepth && props.activeDepth === depth
                  }
                  onClick={() => action(() => props.onActiveDepthChange(depth))}
                >
                  {t('expandLevels', depth)}
                </button>
              ))}
              <div className="menu-separator" />
              <button type="button" onClick={() => action(props.onExpand)}>
                {t('expandAll')}
              </button>
              <button type="button" onClick={() => action(props.onCollapse)}>
                {t('collapseAll')}
              </button>
            </div>
          )}
        </div>
      )}
      {!props.raw && (
        <button
          type="button"
          data-search-trigger
          aria-label={t('search')}
          title={t('searchShortcut')}
          aria-expanded={props.searchOpen}
          onClick={() => action(props.onSearch)}
        >
          {t('search')}
        </button>
      )}
      <button
        type="button"
        className="copy-primary"
        title={props.raw ? t('copyOriginal') : t('copyFormatted')}
        onClick={() =>
          action(props.raw ? props.onCopyOriginal : props.onCopyFormatted)
        }
      >
        {props.copied ? t('copied') : t('copy')}
      </button>
      <div className="popover-anchor">
        <button
          ref={moreTrigger}
          type="button"
          className="more-trigger"
          aria-label={t('moreActions')}
          aria-expanded={open === 'more'}
          aria-controls={`${id}-more`}
          onClick={() => setOpen(open === 'more' ? null : 'more')}
        >
          ⋯
        </button>
        {open === 'more' && (
          <div
            className="popover"
            ref={morePanel}
            popover="manual"
            id={`${id}-more`}
            role="group"
            aria-label={t('moreActions')}
          >
            <ViewerPreferences />
            {!props.raw && (
              <button type="button" onClick={() => action(props.onToggle)}>
                {t('viewOriginal')}
              </button>
            )}
            <button type="button" onClick={() => action(props.onCopyOriginal)}>
              {t('copyOriginal')}
            </button>
            <button
              type="button"
              aria-pressed={props.fullWidth}
              onClick={() => action(props.onToggleWidth)}
            >
              {t('fullWidth')}
            </button>
          </div>
        )}
      </div>
    </nav>
  )
}
