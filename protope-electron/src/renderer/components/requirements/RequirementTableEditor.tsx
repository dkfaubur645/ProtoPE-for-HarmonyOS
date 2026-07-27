import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { createEmptyTable } from '@shared/requirements/requirementTableMarkdown'
import { isImeComposing } from '@renderer/utils/imeComposition'

interface RequirementTableEditorProps {
  table: string[][] | null
  onChange: (table: string[][] | null) => void
  disabled?: boolean
}

interface EditingCell {
  row: number
  col: number
}

interface TableContextMenuState {
  x: number
  y: number
  row: number
  col: number
}

function insertRowAt(table: string[][], rowIndex: number, position: 'above' | 'below'): string[][] {
  const columnCount = Math.max(...table.map((row) => row.length), 1)
  const newRow = Array.from({ length: columnCount }, () => '')
  const insertAt = position === 'above' ? rowIndex : rowIndex + 1
  return [...table.slice(0, insertAt), newRow, ...table.slice(insertAt)]
}

function insertColumnAt(
  table: string[][],
  colIndex: number,
  position: 'left' | 'right'
): string[][] {
  const insertAt = position === 'left' ? colIndex : colIndex + 1
  return table.map((row) => {
    const next = [...row]
    next.splice(insertAt, 0, '')
    return next
  })
}

function deleteRowAt(table: string[][], rowIndex: number): string[][] | null {
  if (table.length <= 1) return null
  return table.filter((_, index) => index !== rowIndex)
}

function deleteColumnAt(table: string[][], colIndex: number): string[][] | null {
  const columnCount = table[0]?.length ?? 0
  if (columnCount <= 1) return null
  return table.map((row) => row.filter((_, index) => index !== colIndex))
}

export function RequirementTableEditor({
  table,
  onChange,
  disabled = false
}: RequirementTableEditorProps) {
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null)
  const [contextMenu, setContextMenu] = useState<TableContextMenuState | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editingCell])

  useEffect(() => {
    if (!contextMenu) return

    const close = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (menuRef.current?.contains(target)) return
      setContextMenu(null)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setContextMenu(null)

    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', close)
    }, 0)
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [contextMenu])

  const updateCell = useCallback(
    (row: number, col: number, value: string) => {
      if (!table) return
      const next = table.map((cells, rowIndex) =>
        cells.map((cell, colIndex) => (rowIndex === row && colIndex === col ? value : cell))
      )
      onChange(next)
    },
    [onChange, table]
  )

  const handleAddTable = () => {
    onChange(createEmptyTable())
  }

  const handleRemoveTable = () => {
    onChange(null)
    setEditingCell(null)
    setContextMenu(null)
  }

  const handleAddRow = () => {
    if (!table) return
    onChange(insertRowAt(table, table.length - 1, 'below'))
  }

  const handleAddColumn = () => {
    if (!table) return
    const lastCol = Math.max(...table.map((row) => row.length), 1) - 1
    onChange(insertColumnAt(table, lastCol, 'right'))
  }

  const runContextAction = (action: () => void) => {
    action()
    setContextMenu(null)
    setEditingCell(null)
  }

  if (!table) {
    return (
      <div className="mt-2">
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddTable}
          className="text-[11px] px-2.5 py-1 rounded-lg border border-dashed border-border
                     text-foreground-muted hover:text-foreground hover:border-accent
                     hover:bg-accent/5 transition-colors disabled:opacity-50"
        >
          添加表格
        </button>
      </div>
    )
  }

  const canDeleteRow = table.length > 1
  const canDeleteCol = (table[0]?.length ?? 0) > 1

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] text-foreground-muted mr-1">表格</span>
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddRow}
          className="text-[10px] px-2 py-0.5 rounded border border-border-subtle
                     text-foreground-muted hover:text-foreground hover:border-border
                     disabled:opacity-50 transition-colors"
        >
          添加行
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddColumn}
          className="text-[10px] px-2 py-0.5 rounded border border-border-subtle
                     text-foreground-muted hover:text-foreground hover:border-border
                     disabled:opacity-50 transition-colors"
        >
          添加列
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={handleRemoveTable}
          className="text-[10px] px-2 py-0.5 rounded border border-border-subtle
                     text-foreground-subtle hover:text-danger hover:border-danger/40
                     disabled:opacity-50 transition-colors"
        >
          删除表格
        </button>
        <span className="text-[10px] text-foreground-subtle ml-auto">双击编辑 · 右键插入/删除</span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border-subtle">
        <table className="w-full border-collapse text-[12px]">
          <tbody>
            {table.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-border-subtle last:border-b-0">
                {row.map((cell, colIndex) => {
                  const isEditing =
                    editingCell?.row === rowIndex && editingCell?.col === colIndex
                  const isContextTarget =
                    contextMenu?.row === rowIndex && contextMenu?.col === colIndex

                  return (
                    <td
                      key={colIndex}
                      className={`
                        min-w-[72px] px-2 py-1.5 border-r border-border-subtle
                        last:border-r-0 align-top text-foreground transition-colors
                        ${isContextTarget ? 'bg-accent/10 ring-1 ring-inset ring-accent/30' : 'hover:bg-surface-elevated'}
                      `}
                      onDoubleClick={() => {
                        if (disabled) return
                        setEditingCell({ row: rowIndex, col: colIndex })
                      }}
                      onContextMenu={(event) => {
                        if (disabled) return
                        event.preventDefault()
                        setContextMenu({
                          x: event.clientX,
                          y: event.clientY,
                          row: rowIndex,
                          col: colIndex
                        })
                      }}
                    >
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          type="text"
                          defaultValue={cell}
                          disabled={disabled}
                          className="w-full bg-surface border border-accent rounded px-1 py-0.5
                                     text-[12px] outline-none"
                          onBlur={(event) => {
                            updateCell(rowIndex, colIndex, event.target.value)
                            setEditingCell(null)
                          }}
                          onKeyDown={(event) => {
                            if (isImeComposing(event)) return
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              updateCell(rowIndex, colIndex, event.currentTarget.value)
                              setEditingCell(null)
                            }
                            if (event.key === 'Escape') {
                              event.preventDefault()
                              setEditingCell(null)
                            }
                          }}
                        />
                      ) : (
                        <span className="block min-h-[18px] whitespace-pre-wrap break-words">
                          {cell || '\u00a0'}
                        </span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {contextMenu ? (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            className="fixed z-[200] min-w-[140px] py-1 rounded-lg
                       bg-surface-elevated border border-border shadow-panel backdrop-blur-xl"
            onMouseDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            {[
              {
                label: '上方添加行',
                action: () =>
                  runContextAction(() => onChange(insertRowAt(table, contextMenu.row, 'above')))
              },
              {
                label: '下方添加行',
                action: () =>
                  runContextAction(() => onChange(insertRowAt(table, contextMenu.row, 'below')))
              },
              {
                label: '左边添加列',
                action: () =>
                  runContextAction(() => onChange(insertColumnAt(table, contextMenu.col, 'left')))
              },
              {
                label: '右边添加列',
                action: () =>
                  runContextAction(() => onChange(insertColumnAt(table, contextMenu.col, 'right')))
              },
              { divider: true },
              {
                label: '删除所在行',
                disabled: !canDeleteRow,
                danger: true,
                action: () =>
                  runContextAction(() => {
                    const next = deleteRowAt(table, contextMenu.row)
                    if (next) onChange(next)
                  })
              },
              {
                label: '删除所在列',
                disabled: !canDeleteCol,
                danger: true,
                action: () =>
                  runContextAction(() => {
                    const next = deleteColumnAt(table, contextMenu.col)
                    if (next) onChange(next)
                  })
              }
            ].map((item, index) =>
              'divider' in item ? (
                <div key={`divider-${index}`} className="my-1 border-t border-border-subtle" />
              ) : (
                <button
                  key={item.label}
                  type="button"
                  disabled={item.disabled}
                  onClick={item.action}
                  className={`
                    w-full px-2.5 py-1.5 text-left text-xs transition-colors whitespace-nowrap
                    disabled:opacity-40 disabled:cursor-not-allowed
                    ${item.danger
                      ? 'text-danger hover:bg-danger/10'
                      : 'text-foreground hover:bg-border-subtle'}
                  `}
                >
                  {item.label}
                </button>
              )
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
