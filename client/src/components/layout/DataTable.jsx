// Layout: DataTable
// columns: [{ key, header, align?: 'right', render?: (row) => node }]
// En pantallas angostas cada fila pasa a ser una tarjeta (clase "rt" en layout.css);
// data-label lleva el título de la columna.
export default function DataTable({ columns, rows, rowKey = 'id', empty = 'Sin datos' }) {
  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
      <table className="rt w-full text-left">
        <thead className="border-b border-border text-muted">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className={`px-4 py-2.5 text-[11.5px] font-semibold whitespace-nowrap ${
                  c.align === 'right' ? 'text-right' : ''
                }`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="empty-row px-4 py-6 text-center text-muted">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr
              key={row[rowKey]}
              className="border-b border-border-soft transition-colors last:border-0 hover:bg-slate-50"
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.header || undefined}
                  className={`px-4 py-3 text-[12.8px] ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}
                >
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
