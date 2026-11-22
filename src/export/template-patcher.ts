// ============================================================================
// Template Patcher — buka .xlsx sebagai ZIP, ubah hanya XML yang perlu.
// Fakta template (audit scripts/audit-template.mjs): 17 sheet, semua string
// memakai sharedStrings (t="s"). DATA UMAT=sheet4 TblDATAUMAT A1:Z2001.
// DATA KK=sheet3 TblDATAKK A1:K501 (A2 rumus). REKAP=sheet15 A5 kosong,
// B5=COUNTIF KK, C5=COUNTIF UMAT (diubah jadi COUNTIFS Status=Aktif).
// Kolom KUB baru: UMAT AA (id 27), KK L (id 12). REKAP A5 style s=18.
// Sel berumus TIDAK PERNAH ditimpa.
// ============================================================================

import JSZip from 'jszip';
import type { Umat, Kk, Settings, Peristiwa, RiwayatPindahAlamat } from '../engine/types.ts';
import { dateToExcelSerial, parseTanggalIndonesia } from './excel-serial.ts';
import { hitungUmur, terapkanStatus } from '../engine/status.ts';
import { isStatusAktif } from '../engine/types.ts';
import { EVENT_SHEET_TYPES, SUMMARY_ONLY_EVENT_TYPES, WORKBOOK_SHEET_NAMES, WORKBOOK_TABLE_HEADERS } from './workbook-schema.ts';

export interface CellWrite { ref: string; s: number; t: 's' | 'n'; v: string; }
export interface PatchPlan {
  sheet: string; cells: CellWrite[]; tableRef?: string; tableName?: string;
  newTableColumn?: { name: string; id: number }; setA5?: string; setFullCalcOnLoad?: boolean;
}

export const RUMUS_JIWA_AKTIF =
  'IF($A5="","",COUNTIFS(\'DATA UMAT\'!$H$2:$H$2001,$A5,\'DATA UMAT\'!$K$2:$K$2001,"Aktif"))';

export function columnLetterToIndex(letter: string): number {
  let idx = 0;
  for (let i = 0; i < letter.length; i++) idx = idx * 26 + (letter.charCodeAt(i) - 64);
  return idx;
}

export function parseRef(ref: string): { col: number; row: number } {
  const m = ref.match(/^([A-Z]+)(\d+)$/);
  if (!m) throw new Error('Invalid ref: ' + ref);
  return { col: columnLetterToIndex(m[1]), row: parseInt(m[2], 10) };
}

export function xmlEscape(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function xmlUnescape(t: string): string {
  return t.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<').replace(/&amp;/g, '&');
}

export function buildSharedCell(ref: string, s: number, idx: number): string {
  return `<c r="${ref}" s="${s}" t="s"><v>${idx}</v></c>`;
}

export function buildNumberCell(ref: string, s: number, v: string): string {
  return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
}

export function getRowXml(xml: string, row: number): string | null {
  const m = xml.match(new RegExp('<row\\b(?=[^>]*\\br="' + row + '")[^>]*(?:\\/>|>[\\s\\S]*?</row>)'));
  return m ? m[0] : null;
}
export interface ParsedCell {
  ref: string; full: string; hasFormula: boolean;
  formula?: string; value?: string; t?: string; s?: number;
}

export function extractCells(rowXml: string): ParsedCell[] {
  const out: ParsedCell[] = [];
  const re = /<c r="([^"]+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rowXml)) !== null) {
    const inner = m[3] ?? '';
    const fm = inner.match(/<f[^>]*>([\s\S]*?)<\/f>/);
    const vm = inner.match(/<v>([\s\S]*?)<\/v>/);
    const inline = inner.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/);
    const tm = m[2].match(/t="([^"]+)"/);
    const sm = m[2].match(/s="(\d+)"/);
    out.push({
      ref: m[1], full: m[0], hasFormula: inner.includes('<f'),
      formula: fm ? fm[1] : undefined, value: vm ? vm[1] : inline ? xmlUnescape(inline[1]) : undefined,
      t: tm ? tm[1] : undefined, s: sm ? parseInt(sm[1], 10) : undefined,
    });
  }
  return out;
}
export function parseSharedStrings(ssXml: string): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const re = /<si>([\s\S]*?)<\/si>/g;
  while ((m = re.exec(ssXml)) !== null) {
    const parts = [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => xmlUnescape(x[1]));
    out.push(parts.join(''));
  }
  return out;
}

export function getOrAddSharedString(ssXml: string, text: string): { xml: string; idx: number } {
  const arr = parseSharedStrings(ssXml);
  const ex = arr.indexOf(text);
  if (ex >= 0) return { xml: ssXml, idx: ex };
  const idx = arr.length;
  const siXml = `<si><t>${xmlEscape(text)}</t></si>`;
  let xml: string;
  if (/<\/sst\s*>/.test(ssXml)) xml = ssXml.replace(/<\/sst\s*>/, siXml + '</sst>');
  else xml = ssXml + siXml;
  xml = xml.replace(/count="(\d+)"/, (_a, c) => `count="${parseInt(c, 10) + 1}"`);
  xml = xml.replace(/uniqueCount="(\d+)"/, (_a, c) => `uniqueCount="${parseInt(c, 10) + 1}"`);
  return { xml, idx };
}

/** Isi cache <v> sel berumus tanpa mengubah <f>. Mengembalikan XML baru. */
export function setFormulaCache(sheetXml: string, ref: string, cacheValue: string): string {
  const p = parseRef(ref);
  const rowXml = getRowXml(sheetXml, p.row);
  if (!rowXml) return sheetXml;
  const cell = extractCells(rowXml).find((c) => c.ref === ref);
  if (!cell || !cell.hasFormula) return sheetXml;
  const newFull = cell.full.replace(/<v>[\s\S]*?<\/v>/, `<v>${cacheValue}</v>`);
  if (newFull === cell.full) {
    // tidak ada <v> (mis. stub tanpa nilai) -> selipkan sebelum </c> atau <f/>
    if (cell.full.endsWith('/>')) return sheetXml;
    return sheetXml.replace(cell.full, cell.full.replace(/<\/c>$/, `<v>${cacheValue}</v></c>`));
  }
  return sheetXml.replace(cell.full, newFull);
}

export function writeCellIntoSheetXml(
  sheetXml: string, cellXml: string, ref: string,
  opts?: { allowFormulaOverwrite?: boolean },
): string {
  const p = parseRef(ref);
  const rowXml = getRowXml(sheetXml, p.row);
  if (!rowXml) {
    const sheetData = sheetXml.match(/<sheetData>([\s\S]*?)<\/sheetData>/);
    if (!sheetData) return sheetXml;
    const newRow = '<row r="' + p.row + '">' + cellXml + '</row>';
    const rows = [...sheetData[1].matchAll(/<row\b[^>]*(?:\/>|>[\s\S]*?<\/row>)/g)];
    const nextRow = rows.find((match) => {
      const tag = match[0].match(/^<row\b[^>]*>/)?.[0] ?? '';
      return Number(xmlAttributes(tag).r) > p.row;
    });
    const body = nextRow
      ? sheetData[1].replace(nextRow[0], newRow + nextRow[0])
      : sheetData[1] + newRow;
    return sheetXml.replace(sheetData[0], '<sheetData>' + body + '</sheetData>');
  }
  if (rowXml.endsWith('/>')) {
    const expanded = rowXml.replace(/\/>$/, '>' + cellXml + '</row>');
    return sheetXml.replace(rowXml, expanded);
  }
  const cells = extractCells(rowXml);
  const ex = cells.find((c) => c.ref === ref);
  if (ex && ex.hasFormula && !opts?.allowFormulaOverwrite) return sheetXml;
  if (ex) return sheetXml.replace(ex.full, cellXml);
  const after = cells.find((c) => {
    const cm = c.ref.match(/^([A-Z]+)\d+$/);
    return cm ? columnLetterToIndex(cm[1]) > p.col : false;
  });
  if (after) return sheetXml.replace(after.full, cellXml + after.full);
  const ci = sheetXml.indexOf('</row>', sheetXml.indexOf(rowXml));
  if (ci < 0) return sheetXml;
  return sheetXml.slice(0, ci) + cellXml + sheetXml.slice(ci);
}

export function clearRowKeepFormulas(sheetXml: string, row: number): string {
  const rowXml = getRowXml(sheetXml, row);
  if (!rowXml) return sheetXml;
  let xml = sheetXml;
  for (const c of extractCells(rowXml)) {
    if (c.hasFormula) {
      if (/<v>[\s\S]*?<\/v>/.test(c.full)) {
        const emptied = c.full.replace(/<v>[\s\S]*?<\/v>/, '<v></v>');
        if (emptied !== c.full) xml = xml.replace(c.full, emptied);
      }
      continue;
    }
    const sAttr = c.s !== undefined ? ` s="${c.s}"` : '';
    xml = xml.replace(c.full, `<c r="${c.ref}"${sAttr}/>`);
  }
  return xml;
}

export function readCellText(xml: string, shared: string[], ref: string): string | null {
  const p = parseRef(ref);
  const rowXml = getRowXml(xml, p.row);
  if (!rowXml) return null;
  const c = extractCells(rowXml).find((x) => x.ref === ref);
  if (!c || c.value === undefined) return c?.formula ? '[rumus]' : null;
  if (c.t === 's') return shared[parseInt(c.value, 10)] ?? null;
  if (c.t === 'inlineStr') return c.value;
  return c.value;
}

/** ID tampilan yang dihasilkan rumus template untuk baris data. */
export function idUmatUntukBaris(row: number): string {
  return 'UM' + String(row - 1).padStart(5, '0');
}
export function idKkUntukBaris(row: number): string {
  return 'KK' + String(row - 1).padStart(4, '0');
}

export const MAKS_BARIS_UMAT = 2000;
export const MAKS_BARIS_KK = 500;

/**
 * Nomor urut rekaman dari ID-nya, mis. 'UM00012' → 12.
 * Dipakai untuk memetakan rekaman ke baris yang sama dengan ID-nya, sehingga
 * penghapusan di tengah TIDAK menggeser ID rekaman lain (asumsi A4).
 */
export function nomorBarisDariId(id: string): number | null {
  const m = /(\d+)$/.exec(id);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Susun peta baris → rekaman. Rekaman dengan ID yang tidak dapat diurai
 * (ID non-standar) ditempatkan setelah baris terisi terakhir, tidak dibuang.
 */
export function petakanBaris<T extends { id: string }>(
  daftar: T[],
  maksBaris: number,
): Map<number, T> {
  const peta = new Map<number, T>();
  const tanpaNomor: T[] = [];

  for (const rekam of daftar) {
    const n = nomorBarisDariId(rekam.id);
    if (n === null || n > maksBaris) {
      tanpaNomor.push(rekam);
      continue;
    }
    if (!peta.has(n)) peta.set(n, rekam);
  }

  if (tanpaNomor.length > 0) {
    let baris = Math.max(0, ...peta.keys());
    for (const rekam of tanpaNomor) {
      baris += 1;
      if (baris > maksBaris) break;
      peta.set(baris, rekam);
    }
  }
  return peta;
}

/** Perbarui cache <v> sel berumus TANPA menyentuh <f> (aman untuk pratinjau). */
export function setFormulaCacheValue(sheetXml: string, ref: string, cacheV: string): string {
  const p = parseRef(ref);
  const rowXml = getRowXml(sheetXml, p.row);
  if (!rowXml) return sheetXml;
  const cell = extractCells(rowXml).find((x) => x.ref === ref);
  if (!cell || !cell.hasFormula) return sheetXml;
  const safe = xmlEscape(cacheV);
  const next = /<v>[\s\S]*?<\/v>/.test(cell.full)
    ? cell.full.replace(/<v>[\s\S]*?<\/v>/, `<v>${safe}</v>`)
    : cell.full.replace(/<\/c>$/, `<v>${safe}</v></c>`);
  return sheetXml.replace(cell.full, next);
}

export interface TemplateStyles {
  umatHeader: number; umatText: number; umatTextCenter: number; umatDate: number;
  umatStatus: number; kkText: number; rekapNama: number; rekapAngka: number;
}

export const DEFAULT_STYLES: TemplateStyles = {
  umatHeader: 7, umatText: 8, umatTextCenter: 9, umatDate: 10,
  umatStatus: 8, kkText: 8, rekapNama: 18, rekapAngka: 19,
};

export function readStyleAt(xml: string, ref: string): number | null {
  const m = xml.match(new RegExp('<c r="' + ref + '"([^>]*)>'));
  if (!m) return null;
  const s = m[1].match(/s="(\d+)"/);
  return s ? parseInt(s[1], 10) : null;
}

export function expandSheetToColumn(xml: string, newCol: 'AA' | 'L'): string {
  if (newCol === 'AA') {
    if (!xml.match(/min="27"/)) {
      const z = xml.match(/<col[^>]*min="26"[^>]*>/);
      const wm = z ? z[0].match(/width="([^"]+)"/) : null;
      const w = wm ? wm[1] : '18.0';
      xml = xml.replace(/<\/cols>/, `<col customWidth="1" min="27" max="27" width="${w}"/></cols>`);
    }
    xml = xml.replace(/\$A\$1:\$Z\$2001/g, '$A$1:$AA$2001').replace(/ref="A1:Z2001"/g, 'ref="A1:AA2001"').replace(/ref="A1:Z2001"/g, 'ref="A1:AA2001"');
    xml = xml.replace(/<dimension([^>]*)ref="A1:Z2001"/, '<dimension$1ref="A1:AA2001"');
  } else {
    if (!xml.match(/min="12"/)) {
      const k = xml.match(/<col[^>]*min="11"[^>]*>/);
      const wm = k ? k[0].match(/width="([^"]+)"/) : null;
      const w = wm ? wm[1] : '18.0';
      xml = xml.replace(/<\/cols>/, `<col customWidth="1" min="12" max="12" width="${w}"/></cols>`);
    }
    xml = xml.replace(/\$A\$1:\$K\$501/g, '$A$1:$L$501').replace(/ref="A1:K501"/g, 'ref="A1:L501"');
    xml = xml.replace(/<dimension([^>]*)ref="A1:K501"/, '<dimension$1ref="A1:L501"');
  }
  return xml;
}


interface WorkbookTableInfo {
  part: string;
  ref: string;
  startRow: number;
  endRow: number;
  startColumn: number;
  headerRowCount: number;
  totalsRowCount: number;
  columns: string[];
}

function xmlAttributes(tag: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of tag.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) result[match[1]] = xmlUnescape(match[2]);
  return result;
}

function resolveZipPart(base: string, target: string): string {
  const parts = target.startsWith('/') ? [] : base.split('/');
  for (const part of target.replace(/^\/+/, '').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

function indexToColumnLetter(index: number): string {
  let value = index;
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

async function tableInfoForSheet(zip: JSZip, sheetPart: string): Promise<WorkbookTableInfo | null> {
  const slash = sheetPart.lastIndexOf('/');
  const directory = sheetPart.slice(0, slash);
  const basename = sheetPart.slice(slash + 1);
  const relPart = directory + '/_rels/' + basename + '.rels';
  const relXml = await zip.file(relPart)?.async('text') ?? '';
  let tablePart: string | null = null;
  for (const match of relXml.matchAll(/<Relationship\b[^>]*\/?>/g)) {
    const attrs = xmlAttributes(match[0]);
    if ((attrs.Type ?? '').endsWith('/table') && attrs.Target) {
      tablePart = resolveZipPart(directory, attrs.Target);
      break;
    }
  }
  if (!tablePart) return null;
  const tableXml = await zip.file(tablePart)?.async('text');
  if (!tableXml) throw new Error('Definisi tabel tidak ditemukan: ' + tablePart);
  const root = tableXml.match(/<table\b[^>]*>/)?.[0] ?? '';
  const attrs = xmlAttributes(root);
  const ref = attrs.ref ?? '';
  const range = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
  if (!range) throw new Error('Rentang tabel tidak valid pada ' + tablePart + ': ' + ref);
  const columns = [...tableXml.matchAll(/<tableColumn\b[^>]*>/g)]
    .map((match) => xmlAttributes(match[0]).name ?? '');
  if (!columns.length) throw new Error('Kolom tabel kosong pada ' + tablePart);
  return {
    part: tablePart,
    ref,
    startColumn: columnLetterToIndex(range[1]),
    startRow: Number(range[2]),
    endRow: Number(range[4]),
    headerRowCount: Number(attrs.headerRowCount ?? 1),
    totalsRowCount: Number(attrs.totalsRowCount ?? 0),
    columns,
  };
}

function assertTableSchema(sheetName: string, info: WorkbookTableInfo): void {
  const expected = WORKBOOK_TABLE_HEADERS[sheetName];
  if (!expected) return;
  if (expected.length !== info.columns.length || expected.some((header, index) => header !== info.columns[index])) {
    throw new Error(
      'Struktur kolom workbook berubah pada sheet ' + sheetName +
      '. Ekspor dibatalkan agar tidak salah menulis. Header aktual: ' + info.columns.join(' | ')
    );
  }
}

function ensureRowsExist(xml: string, firstRow: number, lastRow: number): string {
  if (lastRow < firstRow) return xml;
  const match = xml.match(/<sheetData>([\s\S]*?)<\/sheetData>/);
  if (!match) throw new Error('Elemen sheetData tidak ditemukan.');
  const rows = new Map<number, string>();
  for (const rowMatch of match[1].matchAll(/<row\b[^>]*(?:\/>|>[\s\S]*?<\/row>)/g)) {
    const tag = rowMatch[0].match(/^<row\b[^>]*\/?>/)?.[0] ?? '';
    const number = Number(xmlAttributes(tag).r);
    if (Number.isInteger(number)) rows.set(number, rowMatch[0]);
  }
  for (let row = firstRow; row <= lastRow; row++) {
    if (!rows.has(row)) rows.set(row, '<row r="' + row + '"></row>');
  }
  const body = [...rows.entries()].sort((a, b) => a[0] - b[0]).map((entry) => entry[1]).join('');
  return xml.replace(match[0], '<sheetData>' + body + '</sheetData>');
}

function applySampleRowStyles(xml: string, sampleRow: number, firstRow: number, lastRow: number): string {
  const sample = getRowXml(xml, sampleRow);
  if (!sample) return xml;
  const sampleCells = extractCells(sample).filter((cell) => !cell.hasFormula);
  for (let row = firstRow; row <= lastRow; row++) {
    const rowXml = getRowXml(xml, row);
    if (!rowXml) continue;
    const existing = new Set(extractCells(rowXml).map((cell) => cell.ref));
    for (const sampleCell of sampleCells) {
      const column = sampleCell.ref.match(/^([A-Z]+)/)?.[1];
      if (!column) continue;
      const ref = column + row;
      if (existing.has(ref)) continue;
      xml = writeCellIntoSheetXml(xml, '<c r="' + ref + '" s="' + (sampleCell.s ?? 0) + '"/>', ref);
    }
  }
  return xml;
}

function clearRowsPreservingFormulas(xml: string, firstRow: number, lastRow: number): string {
  return xml.replace(/<row\b[^>]*>[\s\S]*?<\/row>/g, (rowXml) => {
    const tag = rowXml.match(/^<row\b[^>]*>/)?.[0] ?? '';
    const rowNumber = Number(xmlAttributes(tag).r);
    if (!Number.isInteger(rowNumber) || rowNumber < firstRow || rowNumber > lastRow) return rowXml;
    return rowXml.replace(/<c\b[^>]*(?:\/>|>[\s\S]*?<\/c>)/g, (cellXml) => {
      const cellTag = cellXml.match(/^<c\b[^>]*\/?>/)?.[0] ?? '';
      const attrs = xmlAttributes(cellTag);
      if (cellXml.includes('<f')) {
        return cellXml.replace(/<v>[\s\S]*?<\/v>/, '<v></v>');
      }
      return '<c r="' + attrs.r + '"' + (attrs.s ? ' s="' + attrs.s + '"' : '') + '/>';
    });
  });
}

function styleForCell(xml: string, ref: string): number {
  const row = parseRef(ref).row;
  const rowXml = getRowXml(xml, row) ?? '';
  const cell = extractCells(rowXml).find((item) => item.ref === ref);
  return cell?.s ?? 0;
}

function writeTypedCell(
  xml: string,
  ref: string,
  style: number,
  value: unknown,
  intern: (value: string) => number,
  isDate = false,
): string {
  if (value === null || value === undefined || value === '') return xml;
  if (isDate) {
    const parsed = parseTanggalIndonesia(String(value));
    if (!parsed) throw new Error('Tanggal tidak valid untuk sel ' + ref + ': ' + String(value));
    return writeCellIntoSheetXml(xml, buildNumberCell(ref, style, String(dateToExcelSerial(parsed))), ref);
  }
  return writeCellIntoSheetXml(xml, buildSharedCell(ref, style, intern(String(value))), ref);
}

function updateTableReference(xml: string, oldRef: string, newRef: string): string {
  return xml.replaceAll('ref="' + oldRef + '"', 'ref="' + newRef + '"');
}

function addTableColumn(xml: string, id: number, name: string): string {
  if (xml.includes('name="' + name + '"')) return xml;
  xml = xml.replace(/(<tableColumns count=")(\d+)(")/, (_match, prefix, count, suffix) =>
    prefix + (Number(count) + 1) + suffix
  );
  return xml.replace('</tableColumns>', '<tableColumn id="' + id + '" name="' + name + '"/></tableColumns>');
}

function addListValidation(xml: string, sqref: string, formula: string): string {
  const tag = '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="' + sqref + '"><formula1>' + formula + '</formula1></dataValidation>';
  if (xml.includes('sqref="' + sqref + '"')) return xml;
  const root = xml.match(/<dataValidations\b[^>]*>/)?.[0];
  if (root) {
    const attrs = xmlAttributes(root);
    const count = Number(attrs.count ?? 0) + 1;
    const updatedRoot = root.replace(/count="\d+"/, 'count="' + count + '"');
    return xml.replace(root, updatedRoot).replace('</dataValidations>', tag + '</dataValidations>');
  }
  return xml.replace('</worksheet>', '<dataValidations count="1">' + tag + '</dataValidations></worksheet>');
}

function updateCalcProperties(xml: string): string {
  const tag = xml.match(/<calcPr\b[^>]*\/?>/)?.[0];
  const set = (attrs: string, name: string, value: string) => {
    const pattern = new RegExp('(?:^|\\s)' + name + '="[^"]*"');
    return pattern.test(attrs) ? attrs.replace(pattern, ' ' + name + '="' + value + '"') : attrs + ' ' + name + '="' + value + '"';
  };
  if (tag) {
    let attrs = tag.replace(/^<calcPr\b/, '').replace(/\/?>$/, '');
    attrs = set(attrs, 'calcMode', 'auto');
    attrs = set(attrs, 'fullCalcOnLoad', '1');
    attrs = set(attrs, 'forceFullCalc', '1');
    return xml.replace(tag, '<calcPr' + attrs + '/>');
  }
  return xml.replace('</workbook>', '<calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>');
}

function normalizeWorkbookGender(value: string): string {
  const normalized = value.trim().toLocaleLowerCase('id-ID');
  if (['l', 'laki', 'laki-laki', 'pria', 'pria/laki-laki'].includes(normalized)) return 'Pria/Laki-laki';
  if (['p', 'perempuan', 'wanita', 'wanita/perempuan'].includes(normalized)) return 'Wanita/Perempuan';
  return value;
}

const WORKBOOK_DATE_HEADERS: Record<string, Set<string>> = {
  'DATA KK': new Set(['Tanggal Input']),
  'DATA UMAT': new Set(['Tanggal Lahir', 'Tanggal Baptis', 'Tanggal Komuni I', 'Tanggal Krisma']),
  BAPTIS: new Set(['Tanggal Lahir', 'Tanggal Baptis']),
  'DITERIMA MASUK': new Set(['Tanggal Masuk']),
  MUTASI: new Set(['Tanggal Mutasi']),
  'PINDAH AGAMA': new Set(['Tanggal Pindah Agama']),
  'KOMUNI PERTAMA': new Set(['Tanggal Komuni I']),
  'PERKAWINAN GEREJANI': new Set(['Tanggal Perkawinan']),
  PEMBUBARAN: new Set(['Tanggal Pembubaran']),
  'PERMINYAKAN SUCI': new Set(['Tanggal Sakramen']),
  KEMATIAN: new Set(['Tanggal Lahir', 'Tanggal Meninggal']),
  'SEMINARI BIARA': new Set(['Tanggal Mulai/Status']),
};

function coupleReligionCategory(primary: Umat, partner: Umat, supplied?: string): string {
  const allowed = ['Keduanya Katolik', 'Katolik dan Katekumen', 'Katolik dan Kristen Lain', 'Katolik dan Non-Kristen'];
  if (supplied && allowed.includes(supplied)) return supplied;
  const a = primary.agama.trim().toLocaleLowerCase('id-ID');
  const b = partner.agama.trim().toLocaleLowerCase('id-ID');
  if (a === 'katolik' && b === 'katolik') return 'Keduanya Katolik';
  if (a === 'katekumen' || b === 'katekumen') return 'Katolik dan Katekumen';
  if ((a === 'katolik' && b === 'kristen lain') || (b === 'katolik' && a === 'kristen lain')) return 'Katolik dan Kristen Lain';
  if (a === 'katolik' || b === 'katolik') return 'Katolik dan Non-Kristen';
  return '';
}

function validateWorkbookDropdownValues(umat: Umat[], kkList: Kk[], peristiwa: Peristiwa[]): void {
  const genders = new Set(['Pria/Laki-laki', 'Wanita/Perempuan']);
  const religions = new Set(['Katolik', 'Kristen Lain', 'Islam', 'Hindu', 'Buddha', 'Konghucu', 'Lain-lain']);
  const statuses = new Set(['Aktif', 'Meninggal', 'Pindah Keluar', 'Pindah Agama']);
  const marriageCategories = new Set(['Keduanya Katolik', 'Katolik dan Katekumen', 'Katolik dan Kristen Lain', 'Katolik dan Non-Kristen']);
  const routes = new Set(['Paroki lain dalam keuskupan', 'Keuskupan lain']);
  const mutationKinds = new Set(['Masuk', 'Keluar', 'Pindah Alamat']);
  const religionsAfter = new Set(['Katolik', 'Kristen Lain', 'Islam', 'Hindu', 'Buddha', 'Konghucu', 'Lain-lain']);
  const dissolutionMethods = new Set(['Penguasa Gereja', 'Catatan Sipil saja', 'Lainnya']);
  const seminaryPaths = new Set(['Seminari Menengah', 'Seminari Tinggi/Frater', 'Biara/Novisiat Bruder', 'Biara/Novisiat Suster']);
  const seminaryStatuses = new Set(['Mulai masuk 2026', 'Sedang belajar 2026']);
  for (const person of umat) {
    if (!genders.has(normalizeWorkbookGender(person.jenisKelamin))) throw new Error('Jenis kelamin tidak sesuai dropdown workbook untuk ' + person.id + ': ' + person.jenisKelamin);
    if (!religions.has(person.agama)) throw new Error('Agama tidak sesuai dropdown workbook untuk ' + person.id + ': ' + person.agama);
    if (!statuses.has(person.status)) throw new Error('Status Umat tidak sesuai dropdown workbook untuk ' + person.id + ': ' + person.status);
  }
  for (const household of kkList) {
    if (household.statusPerkawinan && !marriageCategories.has(household.statusPerkawinan)) {
      throw new Error('Status Perkawinan DATA KK tidak sesuai dropdown workbook untuk ' + household.id + ': ' + household.statusPerkawinan);
    }
  }
  for (const event of peristiwa) {
    if (event.jenisMutasi && !mutationKinds.has(event.jenisMutasi)) throw new Error('Jenis Mutasi tidak sesuai dropdown workbook pada ' + event.id);
    if (event.ruteMutasi && !routes.has(event.ruteMutasi)) throw new Error('Rute Mutasi tidak sesuai dropdown workbook pada ' + event.id);
    if (event.agamaBaru && !religionsAfter.has(event.agamaBaru)) throw new Error('Agama Baru tidak sesuai dropdown workbook pada ' + event.id);
    if (event.agamaPasangan && !marriageCategories.has(event.agamaPasangan)) throw new Error('Kategori Agama Pasangan tidak sesuai dropdown workbook pada ' + event.id);
    if (event.pelaksanaanLewat && !dissolutionMethods.has(event.pelaksanaanLewat)) throw new Error('Pelaksanaan Lewat tidak sesuai dropdown workbook pada ' + event.id);
    if (event.jalurSeminariBiara && !seminaryPaths.has(event.jalurSeminariBiara)) throw new Error('Jalur Seminari/Biara tidak sesuai dropdown workbook pada ' + event.id);
    if (event.statusSeminari && !seminaryStatuses.has(event.statusSeminari)) throw new Error('Status Seminari tidak sesuai dropdown workbook pada ' + event.id);
  }
}

function validateExportInput(
  umat: Umat[],
  kkList: Kk[],
  peristiwa: Peristiwa[],
  riwayat: RiwayatPindahAlamat[],
): void {
  const umatIds = new Set<string>();
  const kkIds = new Set<string>();
  const kkSuffixes = new Set<number>();
  for (const kk of kkList) {
    if (!kk.id || kkIds.has(kk.id)) throw new Error('ID KK kosong atau duplikat: ' + (kk.id || '(kosong)'));
    const suffix = nomorBarisDariId(kk.id);
    if (suffix !== null && kkSuffixes.has(suffix)) throw new Error('Dua ID KK menunjuk nomor baris workbook yang sama: ' + suffix);
    if (suffix !== null) kkSuffixes.add(suffix);
    kkIds.add(kk.id);
  }
  const umatSuffixes = new Set<number>();
  for (const u of umat) {
    if (!u.id || umatIds.has(u.id)) throw new Error('ID Umat kosong atau duplikat: ' + (u.id || '(kosong)'));
    const suffix = nomorBarisDariId(u.id);
    if (suffix !== null && umatSuffixes.has(suffix)) throw new Error('Dua ID Umat menunjuk nomor baris workbook yang sama: ' + suffix);
    if (suffix !== null) umatSuffixes.add(suffix);
    umatIds.add(u.id);
    if (u.idKK && !kkIds.has(u.idKK)) throw new Error('Relasi DATA UMAT!ID KK tidak ditemukan: ' + u.id + ' → ' + u.idKK);
    if (u.tanggalLahir && !parseTanggalIndonesia(u.tanggalLahir)) throw new Error('Tanggal lahir tidak valid untuk ' + u.id + ': ' + u.tanggalLahir);
  }
  const umatRows = petakanBaris(umat, MAKS_BARIS_UMAT);
  for (const [number, u] of umatRows) {
    if (u.id !== idUmatUntukBaris(number + 1)) throw new Error('ID Umat ' + u.id + ' tidak sesuai ID baris workbook yang diharapkan (' + idUmatUntukBaris(number + 1) + ').');
  }
  const kkRows = petakanBaris(kkList, MAKS_BARIS_KK);
  for (const [number, kk] of kkRows) {
    if (kk.id !== idKkUntukBaris(number + 1)) throw new Error('ID KK ' + kk.id + ' tidak sesuai ID baris workbook yang diharapkan (' + idKkUntukBaris(number + 1) + ').');
  }
  if (umat.length > MAKS_BARIS_UMAT) throw new Error('Kapasitas DATA UMAT terlampaui: ' + umat.length + '/' + MAKS_BARIS_UMAT);
  if (kkList.length > MAKS_BARIS_KK) throw new Error('Kapasitas DATA KK terlampaui: ' + kkList.length + '/' + MAKS_BARIS_KK);

  const eventIds = new Set<string>();
  const summaryTypes = new Set(['BAPTIS', 'KOMUNI PERTAMA', 'KRISMA']);
  const summarySeen = new Set<string>();
  const allowedTypes = new Set([
    ...Object.values(EVENT_SHEET_TYPES).flat(),
    ...SUMMARY_ONLY_EVENT_TYPES,
  ]);
  for (const event of peristiwa) {
    if (!event.id || eventIds.has(event.id)) throw new Error('ID peristiwa kosong atau duplikat: ' + (event.id || '(kosong)'));
    eventIds.add(event.id);
    if (!allowedTypes.has(event.jenis)) throw new Error('Jenis peristiwa belum mempunyai pemetaan workbook: ' + event.jenis);
    if (!umatIds.has(event.idUmat)) throw new Error('Foreign key peristiwa yatim: ' + event.id + ' → ' + event.idUmat);
    if (event.idUmatPasangan && !umatIds.has(event.idUmatPasangan)) throw new Error('Foreign key pasangan yatim: ' + event.id + ' → ' + event.idUmatPasangan);
    if (event.idUmatPasangan && event.idUmatPasangan === event.idUmat) throw new Error('Umat tidak dapat menjadi pasangan bagi dirinya sendiri: ' + event.id);
    if (event.tanggal && !parseTanggalIndonesia(event.tanggal)) throw new Error('Tanggal peristiwa tidak valid: ' + event.id + ' → ' + event.tanggal);
    if (['PERKAWINAN GEREJANI', 'PEMBUBARAN'].includes(event.jenis)) {
      if (!event.idUmatPasangan) throw new Error('Peristiwa ' + event.jenis + ' ' + event.id + ' wajib memiliki ID Umat pasangan.');
      if (!umat.find((person) => person.id === event.idUmat)?.idKK) throw new Error('Peristiwa ' + event.jenis + ' ' + event.id + ' tidak memiliki ID KK pada Umat utama.');
    }
    if (summaryTypes.has(event.jenis)) {
      const key = event.jenis + ':' + event.idUmat;
      if (summarySeen.has(key)) throw new Error('Lebih dari satu peristiwa ' + event.jenis + ' untuk ' + event.idUmat + '; kolom ringkasan DATA UMAT hanya menampung satu catatan.');
      summarySeen.add(key);
    }
  }
  const historyIds = new Set<string>();
  for (const item of riwayat) {
    if (!item.id || historyIds.has(item.id)) throw new Error('ID riwayat alamat kosong atau duplikat: ' + (item.id || '(kosong)'));
    historyIds.add(item.id);
    if (!umatIds.has(item.idUmat)) throw new Error('Foreign key riwayat alamat yatim: ' + item.id + ' → ' + item.idUmat);
    if (!parseTanggalIndonesia(item.tanggal)) throw new Error('Tanggal riwayat alamat tidak valid: ' + item.id);
  }
}

function buildAddressEventRecords(
  peristiwa: Peristiwa[],
  riwayat: RiwayatPindahAlamat[],
  umatById: Map<string, Umat>,
  settings: Settings,
): Array<{ event: Peristiwa; addressHistory?: RiwayatPindahAlamat }> {
  const records: Array<{ event: Peristiwa; addressHistory?: RiwayatPindahAlamat }> = [];
  const matchedHistory = new Set<string>();
  for (const event of peristiwa) {
    if (event.jenis !== 'PINDAH ALAMAT') {
      records.push({ event });
      continue;
    }
    const history = riwayat.find((item) => item.idUmat === event.idUmat && item.tanggal === event.tanggal && !matchedHistory.has(item.id));
    if (history) matchedHistory.add(history.id);
    records.push({ event, addressHistory: history });
  }
  for (const history of riwayat) {
    if (matchedHistory.has(history.id)) continue;
    const person = umatById.get(history.idUmat);
    if (!person) continue;
    records.push({
      event: {
        id: 'ADDR-' + history.id,
        jenis: 'PINDAH ALAMAT',
        idUmat: history.idUmat,
        nama: person.nama,
        lingkungan: settings.namaLingkungan,
        jenisKelamin: person.jenisKelamin,
        tanggalLahir: person.tanggalLahir,
        tanggal: history.tanggal,
        keterangan: 'Riwayat perubahan alamat',
      },
      addressHistory: history,
    });
  }
  return records;
}

function eventCellValue(
  sheetName: string,
  header: string,
  event: Peristiwa,
  person: Umat,
  partner: Umat | undefined,
  addressHistory: RiwayatPindahAlamat | undefined,
  settings: Settings,
): unknown {
  const common: Record<string, unknown> = {
    'ID Umat': person.id,
    'Nama': person.nama,
    'Lingkungan': settings.namaLingkungan,
    'Jenis Kelamin': normalizeWorkbookGender(person.jenisKelamin),
    'Tanggal Lahir': person.tanggalLahir,
    'Keterangan': event.keterangan,
  };
  if (sheetName === 'BAPTIS') return ({
    ...common,
    'Tanggal Baptis': event.tanggal,
  } as Record<string, unknown>)[header];
  if (sheetName === 'DITERIMA MASUK') return ({
    ...common,
    'Tanggal Masuk': event.tanggal,
    'Asal Gereja Kristen': event.asalGerejaKristen,
    'Tanpa Baptis': event.tanpaBaptis === undefined ? '' : event.tanpaBaptis ? 'Ya' : 'Tidak',
  } as Record<string, unknown>)[header];
  if (sheetName === 'MUTASI') {
    const jenisMutasi = event.jenis === 'MUTASI_KELUAR' ? 'Keluar'
      : event.jenis === 'MUTASI_MASUK' ? 'Masuk'
      : event.jenis === 'PINDAH ALAMAT' ? 'Pindah Alamat'
      : event.jenisMutasi ?? '';
    const asalTujuan = addressHistory
      ? addressHistory.alamatLama + ' → ' + addressHistory.alamatBaru
      : event.asalTujuan ?? '';
    const note = addressHistory
      ? [event.keterangan, 'KUB lama: ' + (addressHistory.KUBLama || '—'), 'KUB baru: ' + (addressHistory.KUBBaru || '—')].filter(Boolean).join(' | ')
      : event.keterangan;
    return ({
      ...common,
      'Jenis Mutasi': jenisMutasi,
      'Tanggal Mutasi': event.tanggal,
      'Rute': event.ruteMutasi,
      'Asal/Tujuan': asalTujuan,
      'Paroki/Keuskupan': event.parokiKeuskupan,
      'Keterangan': note,
    } as Record<string, unknown>)[header];
  }
  if (sheetName === 'PINDAH AGAMA') return ({
    ...common,
    'Tanggal Pindah Agama': event.tanggal,
    'Agama Baru': event.agamaBaru,
  } as Record<string, unknown>)[header];
  if (sheetName === 'KOMUNI PERTAMA') return ({
    ...common,
    'Tanggal Komuni I': event.tanggal,
    'Paroki/Gereja': event.paroki ?? event.keterangan,
  } as Record<string, unknown>)[header];
  if (sheetName === 'PERKAWINAN GEREJANI') {
    const note = [event.keterangan, 'ID Umat: ' + person.id, 'ID Pasangan: ' + (partner?.id ?? '')].filter(Boolean).join(' | ');
    return ({
      'ID KK': person.idKK,
      'Nama Pasangan': partner?.nama ?? '',
      'Lingkungan': settings.namaLingkungan,
      'Tanggal Perkawinan': event.tanggal,
      'Agama Pasangan': partner ? coupleReligionCategory(person, partner, event.agamaPasangan) : '',
      'Keterangan': note,
    } as Record<string, unknown>)[header];
  }
  if (sheetName === 'PEMBUBARAN') {
    const note = [event.keterangan, 'ID Umat: ' + person.id, 'ID Pasangan: ' + (partner?.id ?? '')].filter(Boolean).join(' | ');
    return ({
      'ID KK': person.idKK,
      'Nama Pasangan': partner?.nama ?? '',
      'Lingkungan': settings.namaLingkungan,
      'Tanggal Pembubaran': event.tanggal,
      'Pelaksanaan Lewat': event.pelaksanaanLewat,
      'Keterangan': note,
    } as Record<string, unknown>)[header];
  }
  if (sheetName === 'PERMINYAKAN SUCI') return ({
    ...common,
    'Tanggal Sakramen': event.tanggal,
  } as Record<string, unknown>)[header];
  if (sheetName === 'KEMATIAN') return ({
    ...common,
    'Tanggal Meninggal': event.tanggal,
  } as Record<string, unknown>)[header];
  if (sheetName === 'SEMINARI BIARA') return ({
    ...common,
    'Jalur Seminari/Biara': event.jalurSeminariBiara,
    'Status': event.statusSeminari,
    'Tanggal Mulai/Status': event.tanggalMulaiStatus ?? event.tanggal,
  } as Record<string, unknown>)[header];
  return undefined;
}

export interface ExportSummary {
  umat: number;
  kk: number;
  sheets: Array<{ name: string; records: number }>;
  warnings: string[];
}

export function summarizeExport(
  umat: Umat[],
  kkList: Kk[],
  peristiwa: Peristiwa[],
  riwayat: RiwayatPindahAlamat[] = [],
): ExportSummary {
  const counts: Record<string, number> = {};
  for (const [sheet, types] of Object.entries(EVENT_SHEET_TYPES)) {
    counts[sheet] = peristiwa.filter((event) => types.includes(event.jenis)).length;
  }
  counts.MUTASI = (counts.MUTASI ?? 0) + riwayat.filter((item) =>
    !peristiwa.some((event) => event.jenis === 'PINDAH ALAMAT' && event.idUmat === item.idUmat && event.tanggal === item.tanggal)
  ).length;
  const warnings: string[] = [];
  const unmappedUmat = ['tempatLahir', 'statusPerkawinan', 'tanggalPerkawinan', 'statusHubunganKeluarga', 'kewarganegaraan', 'namaAyah', 'namaIbu'];
  const populatedUmat = unmappedUmat.filter((field) => umat.some((person) => Boolean((person as unknown as Record<string, unknown>)[field])));
  if (populatedUmat.length) warnings.push('DATA UMAT tidak memiliki kolom untuk: ' + populatedUmat.join(', ') + '.');
  const unmappedKk = ['rtRw', 'kodePos', 'kecamatan', 'kabupatenKota', 'provinsi', 'tanggalDikeluarkan'];
  const populatedKk = unmappedKk.filter((field) => kkList.some((household) => Boolean((household as unknown as Record<string, unknown>)[field])));
  if (populatedKk.length) warnings.push('DATA KK tidak memiliki kolom untuk: ' + populatedKk.join(', ') + '.');
  if (peristiwa.some((event) => event.jenis === 'MUTASI' && !event.jenisMutasi)) warnings.push('Sebagian peristiwa MUTASI belum memiliki arah Masuk/Keluar; tetap diekspor tanpa ikut dihitung sebagai mutasi masuk/keluar.');
  if (peristiwa.some((event) => event.jenis === 'PINDAH AGAMA' && !event.agamaBaru)) warnings.push('Agama Baru belum terisi pada sebagian peristiwa PINDAH AGAMA.');
  if (peristiwa.some((event) => event.jenis === 'DITERIMA MASUK' && (!event.asalGerejaKristen || event.tanpaBaptis === undefined))) warnings.push('Asal Gereja Kristen/Tanpa Baptis belum lengkap pada sebagian peristiwa DITERIMA MASUK.');
  if (peristiwa.some((event) => event.jenis === 'BAPTIS' && !event.nomorRegister)) warnings.push('Nomor Buku Baptis belum tersedia pada sebagian peristiwa BAPTIS.');
  if (peristiwa.some((event) => ['BAPTIS', 'KOMUNI PERTAMA', 'KRISMA'].includes(event.jenis) && !event.paroki && !event.keterangan)) warnings.push('Paroki/Gereja penerima sakramen belum tersedia pada sebagian data Baptis, Komuni, atau Krisma.');
  if (peristiwa.some((event) => event.jenis === 'PEMBUBARAN' && !event.pelaksanaanLewat)) warnings.push('Pelaksanaan Lewat belum diisi pada sebagian peristiwa PEMBUBARAN.');
  if (peristiwa.some((event) => event.jenis === 'SEMINARI BIARA' && (!event.jalurSeminariBiara || !event.statusSeminari))) warnings.push('Jalur atau status belum lengkap pada sebagian peristiwa SEMINARI BIARA.');
  if (peristiwa.some((event) => ['MUTASI', 'MUTASI_KELUAR', 'MUTASI_MASUK'].includes(event.jenis) && !event.ruteMutasi)) warnings.push('Rute mutasi belum lengkap pada sebagian peristiwa MUTASI.');
  return {
    umat: umat.length,
    kk: kkList.length,
    sheets: [
      { name: 'DATA UMAT', records: umat.length },
      { name: 'DATA KK', records: kkList.length },
      ...Object.entries(counts).map(([name, records]) => ({ name, records })),
      { name: 'KRISMA → DATA UMAT!Q:R', records: peristiwa.filter((event) => event.jenis === 'KRISMA').length },
    ],
    warnings,
  };
}

export async function patchTemplate(
  templateBuffer: ArrayBuffer,
  umatInput: Umat[],
  kkList: Kk[],
  settings: Settings,
  peristiwa: Peristiwa[] = [],
  riwayat: RiwayatPindahAlamat[] = [],
): Promise<Uint8Array> {
  const umat = terapkanStatus(umatInput, peristiwa, settings.tanggalAcuan || '31/12/' + settings.tahunStatistik);
  validateExportInput(umat, kkList, peristiwa, riwayat);
  validateWorkbookDropdownValues(umat, kkList, peristiwa);

  const zip = await JSZip.loadAsync(templateBuffer);
  const workbookXml = await zip.file('xl/workbook.xml')!.async('text');
  const workbookRels = await zip.file('xl/_rels/workbook.xml.rels')!.async('text');
  const relMap: Record<string, string> = {};
  for (const match of workbookRels.matchAll(/<Relationship Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap[match[1]] = match[2];
  const fileByName: Record<string, string> = {};
  for (const match of workbookXml.matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"[^>]*\/?>/g)) {
    const target = relMap[match[2]];
    if (target) fileByName[match[1]] = target.startsWith('xl/') ? target : 'xl/' + target;
  }
  const actualSheetNames = [...workbookXml.matchAll(/<sheet\b[^>]*name="([^"]+)"/g)].map((match) => xmlUnescape(match[1]));
  if (actualSheetNames.length !== WORKBOOK_SHEET_NAMES.length || actualSheetNames.some((name, index) => name !== WORKBOOK_SHEET_NAMES[index])) {
    throw new Error('Struktur workbook bukan template APPMI 17-sheet yang sudah diaudit.');
  }

  const tableInfos = new Map<string, WorkbookTableInfo>();
  for (const sheetName of Object.keys(WORKBOOK_TABLE_HEADERS)) {
    const part = fileByName[sheetName];
    if (!part) throw new Error('Worksheet wajib tidak ditemukan: ' + sheetName);
    const info = await tableInfoForSheet(zip, part);
    if (!info) throw new Error('Excel Table tidak ditemukan pada sheet ' + sheetName);
    assertTableSchema(sheetName, info);
    tableInfos.set(sheetName, info);
  }

  let sharedStringsXml = await zip.file('xl/sharedStrings.xml')!.async('text');
  const sharedValues = parseSharedStrings(sharedStringsXml);
  const sharedIndex = new Map<string, number>();
  sharedValues.forEach((value, index) => { if (!sharedIndex.has(value)) sharedIndex.set(value, index); });
  let nextSharedIndex = sharedValues.length;
  const sharedAdditions: string[] = [];
  const intern = (value: string): number => {
    const found = sharedIndex.get(value);
    if (found !== undefined) return found;
    const index = nextSharedIndex++;
    sharedIndex.set(value, index);
    const preserve = /^\s|\s$/.test(value) ? ' xml:space="preserve"' : '';
    sharedAdditions.push('<si><t' + preserve + '>' + xmlEscape(value) + '</t></si>');
    return index;
  };

  const kkById = new Map(kkList.map((item) => [item.id, item]));
  const umatById = new Map(umat.map((item) => [item.id, item]));
  const eventRecords = buildAddressEventRecords(peristiwa, riwayat, umatById, settings);
  const sacramentByUmat = new Map<string, Map<string, Peristiwa>>();
  for (const event of peristiwa) {
    if (!['BAPTIS', 'KOMUNI PERTAMA', 'KRISMA'].includes(event.jenis)) continue;
    const byType = sacramentByUmat.get(event.idUmat) ?? new Map<string, Peristiwa>();
    byType.set(event.jenis, event);
    sacramentByUmat.set(event.idUmat, byType);
  }

  const umatTable = tableInfos.get('DATA UMAT')!;
  const kkTable = tableInfos.get('DATA KK')!;
  const umatFile = fileByName['DATA UMAT']!;
  const kkFile = fileByName['DATA KK']!;
  const umatStart = umatTable.startRow + umatTable.headerRowCount;
  const kkStart = kkTable.startRow + kkTable.headerRowCount;
  let umatXml = await zip.file(umatFile)!.async('text');
  let kkXml = await zip.file(kkFile)!.async('text');
  umatXml = clearRowsPreservingFormulas(umatXml, umatStart, umatTable.endRow - umatTable.totalsRowCount);
  kkXml = clearRowsPreservingFormulas(kkXml, kkStart, kkTable.endRow - kkTable.totalsRowCount);

  const umatRows = petakanBaris(umat, MAKS_BARIS_UMAT);
  for (const [number, person] of umatRows) {
    const row = umatStart + number - 1;
    const household = kkById.get(person.idKK);
    const summary = sacramentByUmat.get(person.id) ?? new Map<string, Peristiwa>();
    const values: Record<string, unknown> = {
      'ID Umat': idUmatUntukBaris(row),
      'ID KK': person.idKK,
      'Nama Lengkap': person.nama,
      'Jenis Kelamin': normalizeWorkbookGender(person.jenisKelamin),
      'Tanggal Lahir': person.tanggalLahir,
      'Agama': person.agama,
      'Lingkungan': settings.namaLingkungan,
      'Basis/Stasi': person.basisStasi ?? household?.basisStasi ?? '',
      'Daerah/Desa': person.daerahDesa ?? person.alamat,
      'Status Umat': person.status,
      'Tanggal Baptis': summary.get('BAPTIS')?.tanggal ?? person.tanggalBaptis ?? '',
      'Paroki/Gereja Baptis': summary.get('BAPTIS')?.paroki ?? summary.get('BAPTIS')?.keterangan ?? person.parokiBaptis ?? '',
      'No Buku Baptis': summary.get('BAPTIS')?.nomorRegister ?? person.noBukuBaptis ?? '',
      'Tanggal Komuni I': summary.get('KOMUNI PERTAMA')?.tanggal ?? person.tanggalKomuniI ?? '',
      'Paroki/Gereja Komuni I': summary.get('KOMUNI PERTAMA')?.paroki ?? summary.get('KOMUNI PERTAMA')?.keterangan ?? person.parokiKomuniI ?? '',
      'Tanggal Krisma': summary.get('KRISMA')?.tanggal ?? person.tanggalKrisma ?? '',
      'Paroki/Gereja Krisma': summary.get('KRISMA')?.paroki ?? summary.get('KRISMA')?.keterangan ?? person.parokiKrisma ?? '',
      'Pendidikan Terakhir': person.pendidikan ?? '',
      'Profesi': person.pekerjaan ?? '',
      'Golongan Darah': person.golonganDarah ?? '',
      'NIK (opsional)': person.nik ?? '',
      'No KK (opsional)': household?.nomorKK ?? '',
      'Telp/HP': person.telp ?? '',
      'Email': person.email ?? '',
      'Keterangan': person.keterangan ?? '',
    };
    for (let index = 0; index < umatTable.columns.length; index++) {
      const header = umatTable.columns[index];
      const col = indexToColumnLetter(umatTable.startColumn + index);
      const ref = col + row;
      const rowXml = getRowXml(umatXml, row) ?? '';
      const cell = extractCells(rowXml).find((item) => item.ref === ref);
      if (cell?.hasFormula) {
        if (header === 'ID Umat') umatXml = setFormulaCacheValue(umatXml, ref, String(values[header] ?? ''));
        if (header === 'Umur 31/12/2026') {
          const age = hitungUmur(person.tanggalLahir, settings.tanggalAcuan || '31/12/' + settings.tahunStatistik);
          umatXml = setFormulaCacheValue(umatXml, ref, age === null ? '' : String(age));
        }
        continue;
      }
      const raw = values[header];
      const style = cell?.s ?? styleForCell(umatXml, col + umatStart);
      umatXml = writeTypedCell(umatXml, ref, style, raw, intern, WORKBOOK_DATE_HEADERS['DATA UMAT'].has(header));
    }
    const kubCol = indexToColumnLetter(umatTable.startColumn + umatTable.columns.length);
    const kubRef = kubCol + row;
    const kubStyle = styleForCell(umatXml, kubCol + umatStart) || styleForCell(umatXml, 'Z' + umatStart);
    umatXml = writeTypedCell(umatXml, kubRef, kubStyle, person.KUB || '', intern);
  }

  const kkRows = petakanBaris(kkList, MAKS_BARIS_KK);
  for (const [number, household] of kkRows) {
    const row = kkStart + number - 1;
    const values: Record<string, unknown> = {
      'ID KK': idKkUntukBaris(row),
      'Nama KK': household.namaKepalaKeluarga,
      'Alamat': household.alamat,
      'Kelurahan': household.desaKelurahan ?? '',
      'Lingkungan': settings.namaLingkungan,
      'Basis/Stasi': household.basisStasi ?? '',
      'Telp/HP': household.telp ?? '',
      'Email': household.email ?? '',
      'Status Perkawinan': household.statusPerkawinan ?? '',
      'Tanggal Input': household.tanggalInput ?? '',
      'Keterangan': household.keterangan ?? '',
    };
    for (let index = 0; index < kkTable.columns.length; index++) {
      const header = kkTable.columns[index];
      const col = indexToColumnLetter(kkTable.startColumn + index);
      const ref = col + row;
      const rowXml = getRowXml(kkXml, row) ?? '';
      const cell = extractCells(rowXml).find((item) => item.ref === ref);
      if (cell?.hasFormula) {
        if (header === 'ID KK') kkXml = setFormulaCacheValue(kkXml, ref, String(values[header] ?? ''));
        continue;
      }
      const style = cell?.s ?? styleForCell(kkXml, col + kkStart);
      kkXml = writeTypedCell(kkXml, ref, style, values[header], intern, WORKBOOK_DATE_HEADERS['DATA KK'].has(header));
    }
    const kubCol = indexToColumnLetter(kkTable.startColumn + kkTable.columns.length);
    const kubRef = kubCol + row;
    const kubStyle = styleForCell(kkXml, kubCol + kkStart) || styleForCell(kkXml, 'K' + kkStart);
    kkXml = writeTypedCell(kkXml, kubRef, kubStyle, household.KUB || '', intern);
  }

  const umatHeaderCol = indexToColumnLetter(umatTable.startColumn + umatTable.columns.length);
  const kkHeaderCol = indexToColumnLetter(kkTable.startColumn + kkTable.columns.length);
  umatXml = writeTypedCell(umatXml, umatHeaderCol + umatTable.startRow, styleForCell(umatXml, 'Z1'), 'KUB', intern);
  kkXml = writeTypedCell(kkXml, kkHeaderCol + kkTable.startRow, styleForCell(kkXml, 'K1'), 'KUB', intern);
  umatXml = expandSheetToColumn(umatXml, 'AA');
  kkXml = expandSheetToColumn(kkXml, 'L');
  zip.file(umatFile, umatXml);
  zip.file(kkFile, kkXml);

  const umatTableXml = await zip.file(umatTable.part)!.async('text');
  const kkTableXml = await zip.file(kkTable.part)!.async('text');
  zip.file(umatTable.part, addTableColumn(updateTableReference(umatTableXml, umatTable.ref, 'A1:AA2001'), 27, 'KUB'));
  zip.file(kkTable.part, addTableColumn(updateTableReference(kkTableXml, kkTable.ref, 'A1:L501'), 12, 'KUB'));

  // KRISMA has a canonical summary slot in DATA UMAT Q:R, but no standalone sheet.
  // All event worksheets are cleared before writing so the sample template values cannot leak.
  for (const sheetName of Object.keys(EVENT_SHEET_TYPES)) {
    const part = fileByName[sheetName];
    const info = tableInfos.get(sheetName);
    if (!part || !info) continue;
    let xml = await zip.file(part)!.async('text');
    const firstData = info.startRow + info.headerRowCount;
    const lastData = info.endRow - info.totalsRowCount;
    xml = clearRowsPreservingFormulas(xml, firstData, lastData);
    const records = eventRecords.filter((record) => EVENT_SHEET_TYPES[sheetName].includes(record.event.jenis));
    const capacity = Math.max(0, lastData - firstData + 1);
    if (records.length > capacity) throw new Error('Kapasitas sheet ' + sheetName + ' terlampaui: ' + records.length + '/' + capacity);
    if (records.length) {
      const lastRequiredRow = firstData + records.length - 1;
      xml = ensureRowsExist(xml, firstData, lastRequiredRow);
      xml = applySampleRowStyles(xml, firstData, firstData, lastRequiredRow);
    }
    for (let index = 0; index < records.length; index++) {
      const record = records[index];
      const event = record.event;
      const person = umatById.get(event.idUmat)!;
      const partner = event.idUmatPasangan ? umatById.get(event.idUmatPasangan) : undefined;
      const row = firstData + index;
      for (let columnIndex = 0; columnIndex < info.columns.length; columnIndex++) {
        const header = info.columns[columnIndex];
        const col = indexToColumnLetter(info.startColumn + columnIndex);
        const ref = col + row;
        const rowXml = getRowXml(xml, row) ?? '';
        const cell = extractCells(rowXml).find((item) => item.ref === ref);
        if (cell?.hasFormula) continue;
        const value = eventCellValue(sheetName, header, event, person, partner, record.addressHistory, settings);
        const style = cell?.s ?? styleForCell(xml, col + firstData);
        xml = writeTypedCell(xml, ref, style, value, intern, WORKBOOK_DATE_HEADERS[sheetName]?.has(header) ?? false);
      }
    }
    zip.file(part, xml);
  }

  // Extend the dropdowns to cover the full canonical table ranges and correct the
  // workbook's Status Perkawinan validation (it previously pointed to Agama).
  const umatValidationPart = fileByName['DATA UMAT']!;
  const kkValidationPart = fileByName['DATA KK']!;
  const mutasiPart = fileByName.MUTASI!;
  let umatValidationXml = await zip.file(umatValidationPart)!.async('text');
  umatValidationXml = umatValidationXml.replace('sqref="B2"', 'sqref="B2:B2001"').replace('sqref="H2"', 'sqref="H2:H2001"');
  if (environmentAdded) umatValidationXml = umatValidationXml.replace('LIST!$B$11:$B$27', 'LIST!$B$11:$B$28');
  zip.file(umatValidationPart, umatValidationXml);
  let kkValidationXml = await zip.file(kkValidationPart)!.async('text');
  kkValidationXml = kkValidationXml.replace('LIST!$B$2:$B$8', 'LIST!$F$2:$F$5');
  if (environmentAdded) kkValidationXml = kkValidationXml.replace('LIST!$B$11:$B$27', 'LIST!$B$11:$B$28');
  zip.file(kkValidationPart, kkValidationXml);
  let mutasiXml = await zip.file(mutasiPart)!.async('text');
  mutasiXml = mutasiXml.replace('LIST!$D$2:$D$3', 'LIST!$D$2:$D$4');
  zip.file(mutasiPart, mutasiXml);
  if (kubOptions.length) {
    umatValidationXml = addListValidation(umatValidationXml, 'AA2:AA2001', 'LIST!$J$2:$J
  const kubOptions = [...new Set(settings.daftarKUB.map((value) => value.trim()).filter(Boolean))];
  const usedKUB = [...umat.map((person) => person.KUB), ...kkList.map((household) => household.KUB)].filter(Boolean);
  const unknownKUB = [...new Set(usedKUB.filter((value) => !kubOptions.includes(value)))];
  if (unknownKUB.length) throw new Error('KUB pada DATA UMAT/DATA KK tidak ada dalam Settings.daftarKUB: ' + unknownKUB.join(', '));

  const listPart = fileByName.LIST!;
  let listXml = await zip.file(listPart)!.async('text');
  const listStyle = styleForCell(listXml, 'D3');
  listXml = writeTypedCell(listXml, 'D4', listStyle, 'Pindah Alamat', intern);
  if (kubOptions.length) {
    const lastKubRow = kubOptions.length + 1;
    listXml = ensureRowsExist(listXml, 1, lastKubRow);
    listXml = writeTypedCell(listXml, 'J1', styleForCell(listXml, 'I1'), 'Daftar KUB', intern);
    for (let index = 0; index < kubOptions.length; index++) {
      const row = index + 2;
      listXml = writeTypedCell(listXml, 'J' + row, styleForCell(listXml, 'I2'), kubOptions[index], intern);
    }
  }
  if (!settings.namaLingkungan.trim()) throw new Error('Nama Lingkungan wajib diisi sebelum ekspor.');
  const environmentNames = Array.from({ length: 17 }, (_, index) =>
    readCellText(listXml, sharedValues, 'B' + (index + 11))
  ).filter((value): value is string => Boolean(value));
  const environmentAdded = !environmentNames.includes(settings.namaLingkungan);
  if (environmentAdded) {
    listXml = ensureRowsExist(listXml, 28, 28);
    listXml = writeTypedCell(listXml, 'B28', styleForCell(listXml, 'B27'), settings.namaLingkungan, intern);
  }
  zip.file(listPart, listXml);

  const petunjukPart = fileByName.PETUNJUK!;
  let petunjukXml = await zip.file(petunjukPart)!.async('text');
  petunjukXml = writeTypedCell(
    petunjukXml, 'C4', styleForCell(petunjukXml, 'C4'),
    'Satu baris DATA UMAT = satu orang. Peristiwa tahunan dicatat pada sheet kejadian; Baptis, Komuni Pertama, dan Krisma juga diringkas pada DATA UMAT. Riwayat perubahan alamat dicatat pada MUTASI.',
    intern,
  );
  petunjukXml = writeTypedCell(
    petunjukXml, 'C10', styleForCell(petunjukXml, 'C10'),
    'Kejadian sakramen: Baptis, Komuni Pertama, Krisma, Perkawinan Gerejani, Pembubaran, Perminyakan Suci, Kematian, dan Seminari/Biara. Krisma tersimpan pada DATA UMAT kolom Tanggal Krisma/Paroki-Gereja Krisma.',
    intern,
  );
  zip.file(petunjukPart, petunjukXml);

  const rekapPart = fileByName['REKAP LINGKUNGAN'];
  if (rekapPart) {
    let rekapXml = await zip.file(rekapPart)!.async('text');
    rekapXml = writeTypedCell(rekapXml, 'A5', styleForCell(rekapXml, 'A5'), settings.namaLingkungan, intern);
    const formula = '<c r="C5" s="' + styleForCell(rekapXml, 'C5') + '" t="str"><f>' + xmlEscape(RUMUS_JIWA_AKTIF) + '</f><v></v></c>';
    rekapXml = writeCellIntoSheetXml(rekapXml, formula, 'C5', { allowFormulaOverwrite: true });
    const activeCount = umat.filter((person) => isStatusAktif(person.status)).length;
    rekapXml = setFormulaCacheValue(rekapXml, 'B5', String(Math.min(kkList.length, MAKS_BARIS_KK)));
    rekapXml = setFormulaCacheValue(rekapXml, 'C5', String(activeCount));
    zip.file(rekapPart, rekapXml);
  }

  let workbookOut = updateCalcProperties(workbookXml);
  workbookOut = workbookOut.split("'DATA UMAT'!$A$1:$Z$2001").join("'DATA UMAT'!$A$1:$AA$2001");
  workbookOut = workbookOut.split("'DATA KK'!$A$1:$K$501").join("'DATA KK'!$A$1:$L$501");
  zip.file('xl/workbook.xml', workbookOut);

  if (sharedAdditions.length) {
    const additionsXml = sharedAdditions.join('');
    sharedStringsXml = sharedStringsXml.replace('</sst>', additionsXml + '</sst>');
  }
  let sharedReferenceCount = 0;
  for (const name of Object.keys(zip.files)) {
    if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(name)) continue;
    const xml = await zip.file(name)!.async('text');
    sharedReferenceCount += [...xml.matchAll(/<c\b[^>]*\bt="s"/g)].length;
  }
  const uniqueCount = nextSharedIndex;
  sharedStringsXml = sharedStringsXml.replace(/count="\d+"/, 'count="' + sharedReferenceCount + '"');
  sharedStringsXml = sharedStringsXml.replace(/uniqueCount="\d+"/, 'uniqueCount="' + uniqueCount + '"');
  zip.file('xl/sharedStrings.xml', sharedStringsXml);
  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

 + (kubOptions.length + 1));
    kkValidationXml = addListValidation(kkValidationXml, 'L2:L501', 'LIST!$J$2:$J
  const kubOptions = [...new Set(settings.daftarKUB.map((value) => value.trim()).filter(Boolean))];
  const usedKUB = [...umat.map((person) => person.KUB), ...kkList.map((household) => household.KUB)].filter(Boolean);
  const unknownKUB = [...new Set(usedKUB.filter((value) => !kubOptions.includes(value)))];
  if (unknownKUB.length) throw new Error('KUB pada DATA UMAT/DATA KK tidak ada dalam Settings.daftarKUB: ' + unknownKUB.join(', '));

  const listPart = fileByName.LIST!;
  let listXml = await zip.file(listPart)!.async('text');
  const listStyle = styleForCell(listXml, 'D3');
  listXml = writeTypedCell(listXml, 'D4', listStyle, 'Pindah Alamat', intern);
  if (kubOptions.length) {
    const lastKubRow = kubOptions.length + 1;
    listXml = ensureRowsExist(listXml, 1, lastKubRow);
    listXml = writeTypedCell(listXml, 'J1', styleForCell(listXml, 'I1'), 'Daftar KUB', intern);
    for (let index = 0; index < kubOptions.length; index++) {
      const row = index + 2;
      listXml = writeTypedCell(listXml, 'J' + row, styleForCell(listXml, 'I2'), kubOptions[index], intern);
    }
  }
  zip.file(listPart, listXml);

  const petunjukPart = fileByName.PETUNJUK!;
  let petunjukXml = await zip.file(petunjukPart)!.async('text');
  petunjukXml = writeTypedCell(
    petunjukXml, 'C4', styleForCell(petunjukXml, 'C4'),
    'Satu baris DATA UMAT = satu orang. Peristiwa tahunan dicatat pada sheet kejadian; Baptis, Komuni Pertama, dan Krisma juga diringkas pada DATA UMAT. Riwayat perubahan alamat dicatat pada MUTASI.',
    intern,
  );
  petunjukXml = writeTypedCell(
    petunjukXml, 'C10', styleForCell(petunjukXml, 'C10'),
    'Kejadian sakramen: Baptis, Komuni Pertama, Krisma, Perkawinan Gerejani, Pembubaran, Perminyakan Suci, Kematian, dan Seminari/Biara. Krisma tersimpan pada DATA UMAT kolom Tanggal Krisma/Paroki-Gereja Krisma.',
    intern,
  );
  zip.file(petunjukPart, petunjukXml);

  const rekapPart = fileByName['REKAP LINGKUNGAN'];
  if (rekapPart) {
    let rekapXml = await zip.file(rekapPart)!.async('text');
    rekapXml = writeTypedCell(rekapXml, 'A5', styleForCell(rekapXml, 'A5'), settings.namaLingkungan, intern);
    const formula = '<c r="C5" s="' + styleForCell(rekapXml, 'C5') + '" t="str"><f>' + xmlEscape(RUMUS_JIWA_AKTIF) + '</f><v></v></c>';
    rekapXml = writeCellIntoSheetXml(rekapXml, formula, 'C5', { allowFormulaOverwrite: true });
    const activeCount = umat.filter((person) => isStatusAktif(person.status)).length;
    rekapXml = setFormulaCacheValue(rekapXml, 'B5', String(Math.min(kkList.length, MAKS_BARIS_KK)));
    rekapXml = setFormulaCacheValue(rekapXml, 'C5', String(activeCount));
    zip.file(rekapPart, rekapXml);
  }

  let workbookOut = updateCalcProperties(workbookXml);
  workbookOut = workbookOut.split("'DATA UMAT'!$A$1:$Z$2001").join("'DATA UMAT'!$A$1:$AA$2001");
  workbookOut = workbookOut.split("'DATA KK'!$A$1:$K$501").join("'DATA KK'!$A$1:$L$501");
  zip.file('xl/workbook.xml', workbookOut);

  if (sharedAdditions.length) {
    const additionsXml = sharedAdditions.join('');
    sharedStringsXml = sharedStringsXml.replace('</sst>', additionsXml + '</sst>');
  }
  let sharedReferenceCount = 0;
  for (const name of Object.keys(zip.files)) {
    if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(name)) continue;
    const xml = await zip.file(name)!.async('text');
    sharedReferenceCount += [...xml.matchAll(/<c\b[^>]*\bt="s"/g)].length;
  }
  const uniqueCount = nextSharedIndex;
  sharedStringsXml = sharedStringsXml.replace(/count="\d+"/, 'count="' + sharedReferenceCount + '"');
  sharedStringsXml = sharedStringsXml.replace(/uniqueCount="\d+"/, 'uniqueCount="' + uniqueCount + '"');
  zip.file('xl/sharedStrings.xml', sharedStringsXml);
  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

 + (kubOptions.length + 1));
    zip.file(umatValidationPart, umatValidationXml);
    zip.file(kkValidationPart, kkValidationXml);
  }
  const kubOptions = [...new Set(settings.daftarKUB.map((value) => value.trim()).filter(Boolean))];
  const usedKUB = [...umat.map((person) => person.KUB), ...kkList.map((household) => household.KUB)].filter(Boolean);
  const unknownKUB = [...new Set(usedKUB.filter((value) => !kubOptions.includes(value)))];
  if (unknownKUB.length) throw new Error('KUB pada DATA UMAT/DATA KK tidak ada dalam Settings.daftarKUB: ' + unknownKUB.join(', '));

  const listPart = fileByName.LIST!;
  let listXml = await zip.file(listPart)!.async('text');
  const listStyle = styleForCell(listXml, 'D3');
  listXml = writeTypedCell(listXml, 'D4', listStyle, 'Pindah Alamat', intern);
  if (kubOptions.length) {
    const lastKubRow = kubOptions.length + 1;
    listXml = ensureRowsExist(listXml, 1, lastKubRow);
    listXml = writeTypedCell(listXml, 'J1', styleForCell(listXml, 'I1'), 'Daftar KUB', intern);
    for (let index = 0; index < kubOptions.length; index++) {
      const row = index + 2;
      listXml = writeTypedCell(listXml, 'J' + row, styleForCell(listXml, 'I2'), kubOptions[index], intern);
    }
  }
  zip.file(listPart, listXml);

  const petunjukPart = fileByName.PETUNJUK!;
  let petunjukXml = await zip.file(petunjukPart)!.async('text');
  petunjukXml = writeTypedCell(
    petunjukXml, 'C4', styleForCell(petunjukXml, 'C4'),
    'Satu baris DATA UMAT = satu orang. Peristiwa tahunan dicatat pada sheet kejadian; Baptis, Komuni Pertama, dan Krisma juga diringkas pada DATA UMAT. Riwayat perubahan alamat dicatat pada MUTASI.',
    intern,
  );
  petunjukXml = writeTypedCell(
    petunjukXml, 'C10', styleForCell(petunjukXml, 'C10'),
    'Kejadian sakramen: Baptis, Komuni Pertama, Krisma, Perkawinan Gerejani, Pembubaran, Perminyakan Suci, Kematian, dan Seminari/Biara. Krisma tersimpan pada DATA UMAT kolom Tanggal Krisma/Paroki-Gereja Krisma.',
    intern,
  );
  zip.file(petunjukPart, petunjukXml);

  const rekapPart = fileByName['REKAP LINGKUNGAN'];
  if (rekapPart) {
    let rekapXml = await zip.file(rekapPart)!.async('text');
    rekapXml = writeTypedCell(rekapXml, 'A5', styleForCell(rekapXml, 'A5'), settings.namaLingkungan, intern);
    const formula = '<c r="C5" s="' + styleForCell(rekapXml, 'C5') + '" t="str"><f>' + xmlEscape(RUMUS_JIWA_AKTIF) + '</f><v></v></c>';
    rekapXml = writeCellIntoSheetXml(rekapXml, formula, 'C5', { allowFormulaOverwrite: true });
    const activeCount = umat.filter((person) => isStatusAktif(person.status)).length;
    rekapXml = setFormulaCacheValue(rekapXml, 'B5', String(Math.min(kkList.length, MAKS_BARIS_KK)));
    rekapXml = setFormulaCacheValue(rekapXml, 'C5', String(activeCount));
    zip.file(rekapPart, rekapXml);
  }

  let workbookOut = updateCalcProperties(workbookXml);
  workbookOut = workbookOut.split("'DATA UMAT'!$A$1:$Z$2001").join("'DATA UMAT'!$A$1:$AA$2001");
  workbookOut = workbookOut.split("'DATA KK'!$A$1:$K$501").join("'DATA KK'!$A$1:$L$501");
  zip.file('xl/workbook.xml', workbookOut);

  if (sharedAdditions.length) {
    const additionsXml = sharedAdditions.join('');
    sharedStringsXml = sharedStringsXml.replace('</sst>', additionsXml + '</sst>');
  }
  let sharedReferenceCount = 0;
  for (const name of Object.keys(zip.files)) {
    if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(name)) continue;
    const xml = await zip.file(name)!.async('text');
    sharedReferenceCount += [...xml.matchAll(/<c\b[^>]*\bt="s"/g)].length;
  }
  const uniqueCount = nextSharedIndex;
  sharedStringsXml = sharedStringsXml.replace(/count="\d+"/, 'count="' + sharedReferenceCount + '"');
  sharedStringsXml = sharedStringsXml.replace(/uniqueCount="\d+"/, 'uniqueCount="' + uniqueCount + '"');
  zip.file('xl/sharedStrings.xml', sharedStringsXml);
  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

