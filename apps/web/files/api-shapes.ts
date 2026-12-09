// Raw API rows are normalized into legacy page models at these adapter boundaries.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ApiRow = Record<string, any>;

export function mapApiRows(
  rows: ApiRow[],
  mapper: (row: ApiRow) => ApiRow,
): ApiRow[] {
  return rows.map(mapper);
}
