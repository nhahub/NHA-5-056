/**
 * src/lib/csv.ts
 * ------------------------------------------------------------------
 * Shared RFC 4180 CSV builder and browser download helper with formula-injection guard.
 */

export type CsvCell = string | number | boolean | null | undefined

const FORMULA_PREFIX = /^[=+\-@\t\r]/

export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '""'
  let str = String(value)
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`
  }
  const escaped = str.replaceAll('"', '""')
  return `"${escaped}"`
}

export function buildCsvContent(headers: string[], rows: CsvCell[][]): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',')
  const bodyLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
  return [headerLine, ...bodyLines].join('\r\n')
}

export function downloadCsv(filename: string, headers: string[], rows: CsvCell[][]): void {
  const content = buildCsvContent(headers, rows)
  // Include UTF-8 BOM so Arabic text renders properly in Excel
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
