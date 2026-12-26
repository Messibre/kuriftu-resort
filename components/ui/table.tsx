import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

export type Column<Row> = {
  key: string
  header: string
  render: (row: Row) => ReactNode
  /** Numbers go right. */
  align?: 'left' | 'right'
  /** Buttons: no label in front of them on a phone. */
  bare?: boolean
}
type TableProps<Row> = {
  /** Read out by screen readers. */
  caption: string
  /** The first column is the heading of each row. */
  columns: Column<Row>[]
  rows: Row[]
  rowKey: (row: Row) => string | number
  /** list: each row becomes a short block on a phone. scroll: the table scrolls inside itself. */
  phone?: 'list' | 'scroll'
}

export function Table<Row>({ caption, columns, rows, rowKey, phone = 'list' }: TableProps<Row>) {
  const right = (column: Column<Row>) => column.align === 'right' && 'text-right'
  const list = phone === 'list'
  // The roles are written out because a table that is shown as blocks loses them in some browsers.
  return (
    <div
      className={cx(!list && 'overflow-x-auto')}
      {...(list ? {} : { role: 'region', 'aria-label': caption, tabIndex: 0 })}
    >
      <table role="table" className={cx('w-full border-collapse', list && 'table-list')}>
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row" className="border-b border-ink">
            {columns.map((column) => (
              <th key={column.key} role="columnheader" scope="col" className={cx('py-2 pr-4 text-left align-bottom text-small font-semibold last:pr-0', right(column))}>
                {column.bare ? <span className="sr-only">{column.header}</span> : column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row" className="border-b border-line">
              {columns.map((column, index) =>
                index === 0 ? (
                  <th key={column.key} role="rowheader" scope="row" className={cx('py-3 pr-4 text-left align-top font-semibold', right(column))}>
                    {column.render(row)}
                  </th>
                ) : (
                  <td key={column.key} role="cell" data-label={column.bare ? undefined : column.header} className={cx('py-3 pr-4 align-top last:pr-0', right(column))}>
                    <div>{column.render(row)}</div>
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
