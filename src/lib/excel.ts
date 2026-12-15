export type ExcelCellValue = string | number | null | undefined;
export type ExcelRow = Record<string, ExcelCellValue>;

export async function descargarWorkbookExcel(
  fileName: string,
  sheets: {
    name: string;
    rows: ExcelRow[];
    emptyColumns?: string[];
  }[]
) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  for (const sheet of sheets) {
    let ws;
    if (sheet.rows.length > 0) {
      ws = XLSX.utils.json_to_sheet(sheet.rows);
      const headers = Object.keys(sheet.rows[0]);
      ws["!cols"] = headers.map((key) => {
        let maxLen = key.length;
        for (const r of sheet.rows) {
          const val = r[key];
          const str = val !== null && val !== undefined ? String(val) : "";
          if (str.length > maxLen) maxLen = str.length;
        }
        return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
      });
    } else {
      const headers = sheet.emptyColumns || ["Sin registros"];
      ws = XLSX.utils.aoa_to_sheet([headers]);
      ws["!cols"] = headers.map((h) => ({ wch: Math.max(h.length + 4, 16) }));
    }

    const safeName = sheet.name.slice(0, 31).replace(/[\\/?*[\]:]/g, " ");
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }

  XLSX.writeFile(wb, fileName);
}
