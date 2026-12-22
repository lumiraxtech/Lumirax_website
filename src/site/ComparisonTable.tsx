import type { ComparisonTableData } from "../shared/types";

export function ComparisonTable({ label, columns, rows }: ComparisonTableData) {
  return (
    <>
      <p className="comparison-table-hint">可左右滑動查看完整比較</p>
      <div className="comparison-table-scroll" role="region" aria-label={label} tabIndex={0}>
        <table aria-label={label}>
          <thead>
            <tr>
              {columns.map((column, index) => <th key={index} scope="col">{column}</th>)}
            </tr>
          </thead>
          <tbody>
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
