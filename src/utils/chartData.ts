export interface ChartDataPoint {
  label: string;
  value: number;
}

export function transformQueryResultToChartData(
  rows: Record<string, unknown>[],
  numericColumn: string,
  labelColumn: string
): ChartDataPoint[] {
  const result: ChartDataPoint[] = [];

  for (const row of rows) {
    const rawLabel = row[labelColumn];
    const label = rawLabel !== undefined && rawLabel !== null ? String(rawLabel) : "";

    const rawValue = row[numericColumn];
    const numericValue = typeof rawValue === "number" ? rawValue : Number(rawValue);

    if (Number.isNaN(numericValue)) {
      continue;
    }

    result.push({ label, value: numericValue });
  }

  return result;
}
