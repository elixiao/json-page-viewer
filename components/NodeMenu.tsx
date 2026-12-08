import { t } from '../core/i18n'
import { useTranslation } from '../i18n/react'
import { usePopover } from '../hooks/usePopover'
import { useEffect, useId, useRef } from 'react'
import { format, minify } from '../core/formatter'
import {
  decodeJsonString,
  jqPath,
  jsPath,
  jsonPath,
  resolvePath,
  type PathSegment,
} from '../core/path'
import { isContainer, type JsonNode } from '../core/types'
import type { NodeMenuState } from '../hooks/useNodeMenu'

interface Action {
  readonly id: string
  readonly label: string
  /** Formatting is deferred so closed menus cost nothing. */
  readonly text: () => string
}

function valueActions(node: JsonNode): Action[] {
  const actions: Action[] = [
    { id: 'value', label: t('copyValue'), text: () => format(node) },
  ]
  if (isContainer(node))
    actions.push({
      id: 'minified',
      label: t('copyMinified'),
      text: () => minify(node),
    })
  else if (node.type === 'string')
    actions.push({
      id: 'text',
      label: t('copyText'),
      text: () => decodeJsonString(node.raw),
    })
  return actions
}

function pathActions(segments: readonly PathSegment[]): Action[] {
  return [
    {
      id: 'jsonpath',
      label: t('copyJsonPath'),
      text: () => jsonPath(segments),
    },
    { id: 'jq', label: t('copyJqPath'), text: () => jqPath(segments) },
    { id: 'js', label: t('copyJsPath'), text: () => jsPath(segments) },
  ]
}

interface Props {
  path: string
  menu: NodeMenuState
  label?: string
}

export function NodeMenu({ path, menu, label }: Props) {
  const t = useTranslation()
  const open = menu.path === path
  const anchor = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = usePopover(open, trigger)
  const id = useId()
  const { close } = menu
  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (anchor.current && !event.composedPath().includes(anchor.current))
        close()
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open, close])
  const resolved = open ? resolvePath(menu.root, path) : null
  function button(action: Action) {
    return (
      <button
        key={action.id}
        type="button"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void menu.run(action.id, action.text())
        }}
      >
        {menu.copiedAction === action.id ? t('copied') : action.label}
      </button>
    )
  }
  return (
    <span
      ref={anchor}
      className="row-menu popover-anchor"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        event.preventDefault()
        event.stopPropagation()
        trigger.current?.focus()
        close()
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="row-menu-trigger"
        aria-label={
          label === undefined ? t('nodeActions') : t('namedNodeActions', label)
        }
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        // Keep the click away from the summary toggle it sits inside.
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          menu.toggle(path)
        }}
      >
        ⋯
      </button>
      {resolved && (
        <div
          ref={panel}
          popover="manual"
          className="popover row-popover"
          id={`${id}-menu`}
          role="group"
          aria-label={t('nodeActions')}
        >
          <p className="row-path">{jsonPath(resolved.segments)}</p>
          {resolved.ambiguous && (
            <p className="row-note hint">{t('duplicateNote')}</p>
          )}
          {valueActions(resolved.node).map(button)}
          <div className="menu-separator" />
          {pathActions(resolved.segments).map(button)}
        </div>
      )}
    </span>
  )
}
