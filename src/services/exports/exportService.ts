interface HisaablyNativeBridge {
  printPage?: (jobName: string) => boolean;
  saveFile?: (filename: string, content: string, mimeType: string) => boolean;
}

function getNativeBridge(): HisaablyNativeBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { HisaablyNative?: HisaablyNativeBridge };
  return w.HisaablyNative ?? null;
}

export function downloadFile(filename: string, content: string, mimeType: string): boolean {
  const native = getNativeBridge();
  if (native?.saveFile) {
    return native.saveFile(filename, content, mimeType);
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const str = val === undefined || val === null ? '' : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCSV(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM for Excel compatibility with Somali & Arabic characters
  downloadFile(filename.endsWith('.csv') ? filename : `${filename}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8;');
}

function escapeXml(val: string | number | undefined | null): string {
  const str = val === undefined || val === null ? '' : String(val);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports a clean Excel-compatible SpreadsheetML (.xls) workbook.
 */
export function exportToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const headerXml = `<Row>${headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('')}</Row>`;

  const rowsXml = rows
    .map(
      (r) =>
        `<Row>${r
          .map((cell) => {
            const type = typeof cell === 'number' ? 'Number' : 'String';
            return `<Cell><Data ss:Type="${type}">${escapeXml(cell)}</Data></Cell>`;
          })
          .join('')}</Row>`
    )
    .join('');

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 31))}">
  <Table>
   ${headerXml}
   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  downloadFile(
    filename.endsWith('.xls') ? filename : `${filename}.xls`,
    xml,
    'application/vnd.ms-excel;charset=utf-8;'
  );
}

export function triggerPrintPDF(title?: unknown): void {
  const jobTitle = typeof title === 'string' && title.trim() ? title.trim() : 'Hisaably Statement';
  const native = getNativeBridge();
  if (native?.printPage) {
    native.printPage(jobTitle);
    return;
  }
  window.print();
}

export async function shareDocument(title: string, text: string): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // fall through to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(`${title}\n\n${text}`);
  }
  return 'copied';
}

export function normalizePhoneForWhatsApp(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function openWhatsAppMessage(phone: string, text: string): void {
  const digits = normalizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(text);
  const url = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openSmsMessage(phone: string, text: string): void {
  const clean = phone.trim();
  const encoded = encodeURIComponent(text);
  window.open(`sms:${clean}?body=${encoded}`, '_self');
}
