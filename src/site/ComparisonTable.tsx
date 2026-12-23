import type { ComparisonTableData } from "../shared/types";

export function ComparisonTable({ label, columns, rows, emptyMessage }: ComparisonTableData) {
  const archive = emptyMessage !== undefined;
  return (
    <>
      <p className="comparison-table-hint">{archive ? "可左右滑動查看完整欄位" : "可左右滑動查看完整比較"}</p>
      <div className="comparison-table-scroll" data-document-archive={archive || undefined} role="region" aria-label={label} tabIndex={0}>
        <table aria-label={label}>
          <thead>
            <tr>
              {columns.map((column, index) => <th key={index} scope="col">{column}</th>)}
            </tr>
          </thead>
          <tbody>
            {archive && rows.length === 0 && (
              <tr><td className="document-archive-empty" colSpan={columns.length}><span>{emptyMessage}</span></td></tr>
            )}
            {rows.map((row, index) => (
              <tr key={index}>
                <th scope="row">{row[0]}</th>
                {columns.slice(1).map((_, column) => <td key={column}>{row[column + 1]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
