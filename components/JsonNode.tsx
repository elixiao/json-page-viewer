import { useTranslation } from '../i18n/react'
import { NodeMenu } from './NodeMenu'
import { TimestampHint } from './TimestampHint'
import { isContainer, type JsonNode as Node } from '../core/types'
import type { TreeState } from '../hooks/useTreeState'
import type { NodeMenuState } from '../hooks/useNodeMenu'
import { PAGE_SIZE } from '../core/tree'
import { preview } from '../core/preview'

interface Props {
  node: Node
  path: string
  tree: TreeState
  menu: NodeMenuState
  property?: string
  comma?: string
  activePath?: string
}

export function JsonNode({
  node,
  path,
  tree,
  menu,
  property,
  comma = '',
  activePath,
}: Props) {
  const t = useTranslation()
  const prefix =
    property === undefined ? null : (
      <>
        <span className="key">{property}</span>
        {': '}
      </>
    )
  const actions = <NodeMenu path={path} menu={menu} label={property} />
  if (!isContainer(node)) {
    return (
      <div
        className={activePath === path ? 'row search-hit' : 'row'}
        data-node-path={path}
      >
        {prefix}
        {node.type === 'number' ? (
          <TimestampHint raw={node.raw} property={property} comma={comma} />
        ) : (
          <>
            <span className={node.type}>{node.raw}</span>
            {comma}
          </>
        )}
        {actions}
      </div>
    )
  }
  const [open, close] = node.type === 'object' ? ['{', '}'] : ['[', ']']
  if (!node.children.length)
    return (
      <div
        className={activePath === path ? 'row search-hit' : 'row'}
        data-node-path={path}
      >
        {prefix}
        {open}
        {close}
        {comma}
        {actions}
      </div>
    )
  const expanded = tree.isExpanded(path)
  const count = tree.pageSizes.get(path) ?? PAGE_SIZE
  // An edit can shorten a list while its previous reading page is retained.
  const start = Math.min(
    tree.pageStarts.get(path) ?? 0,
    Math.floor((node.children.length - 1) / PAGE_SIZE) * PAGE_SIZE,
  )
  const remaining = Math.max(0, node.children.length - start - count)
  const sample = expanded ? '' : preview(node)
  return (
    <details open={expanded}>
      <summary
        className={activePath === path ? 'search-hit' : undefined}
        data-node-path={path}
        onClick={(event) => {
          event.preventDefault()
          tree.toggle(path)
        }}
      >
        {prefix}
        {open}
        <span className="preview hint">{` ${t('items', node.children.length)}${sample && ` · ${sample}`} ${close}${comma}`}</span>
        {actions}
      </summary>
      {expanded && (
        <>
          <div className="children">
            {start > 0 && (
              <button type="button" onClick={() => tree.previousPage(path)}>
                {t('previousBatch', start)}
              </button>
            )}
            {start > 0 && (
              <div className="hint">{t('startingItem', start + 1)}</div>
            )}
            {node.children.slice(start, start + count).map((child, offset) => {
              const index = start + offset
              return (
                <JsonNode
                  key={index}
                  node={child.node}
                  property={child.key}
                  path={`${path}/${index}`}
                  tree={tree}
                  menu={menu}
                  activePath={activePath}
                  comma={index < node.children.length - 1 ? ',' : ''}
                />
              )
            })}
            {remaining > 0 && (
              <button type="button" onClick={() => tree.showMore(path)}>
                {t('showMore', remaining)}
              </button>
            )}
          </div>
          <div className="row">
            {close}
            {comma}
          </div>
        </>
      )}
    </details>
  )
}
