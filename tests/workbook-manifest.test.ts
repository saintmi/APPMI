import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { auditWorkbook } from '../scripts/audit-template.mjs';
import { klasifikasiSheet, sheetKeJenisPeristiwa } from '../src/import/detector.ts';
import { WORKBOOK_SHEET_NAMES, WORKBOOK_TABLE_HEADERS } from '../src/export/workbook-schema.ts';

const TEMPLATE = path.resolve('public/template/Form_Statistik_Umat.xlsx');

describe('manifest workbook template', () => {
  it('audits all 17 sheets and their structural metadata', async () => {
    const manifest = await auditWorkbook(await fs.readFile(TEMPLATE), 17);
    expect(manifest.sheetCount).toBe(17);
    expect(manifest.sheets).toHaveLength(17);
    expect(new Set(manifest.sheets.map((sheet) => sheet.name)).size).toBe(17);
    expect(manifest.sheets.every((sheet) => typeof sheet.part === 'string' && sheet.part.endsWith('.xml'))).toBe(true);
    expect(manifest.sheets.every((sheet) => sheet.dimension === null || typeof sheet.dimension === 'string')).toBe(true);
    expect(manifest.files).toContain('xl/workbook.xml');
  }, 30_000);

  it('maps all 17 template sheets to the correct import or non-import class', async () => {
    const manifest = await auditWorkbook(await fs.readFile(TEMPLATE), 17);
    const expected: Record<string, 'umat' | 'kk' | 'peristiwa' | 'unknown'> = {
      PETUNJUK: 'unknown',
      LIST: 'unknown',
      'DATA KK': 'kk',
      'DATA UMAT': 'umat',
      BAPTIS: 'peristiwa',
      'DITERIMA MASUK': 'peristiwa',
      MUTASI: 'peristiwa',
      'PINDAH AGAMA': 'peristiwa',
      'KOMUNI PERTAMA': 'peristiwa',
      'PERKAWINAN GEREJANI': 'peristiwa',
      PEMBUBARAN: 'peristiwa',
      'PERMINYAKAN SUCI': 'peristiwa',
      KEMATIAN: 'peristiwa',
      'SEMINARI BIARA': 'peristiwa',
      'REKAP LINGKUNGAN': 'unknown',
      'REKAP DETAIL': 'unknown',
      DASHBOARD: 'unknown',
    };
    expect(manifest.sheets.map((sheet) => sheet.name)).toEqual(Object.keys(expected));
    for (const sheet of manifest.sheets) {
      expect(klasifikasiSheet(sheet.name)).toBe(expected[sheet.name]);
      if (expected[sheet.name] === 'peristiwa') {
        expect(sheetKeJenisPeristiwa(sheet.name)).not.toBeNull();
      }
    }
  }, 30_000);

  it('exposes real header cells and table column names for mapping audits', async () => {
    const manifest = await auditWorkbook(await fs.readFile(TEMPLATE), 17);
    expect(manifest.sheets.every((sheet) => Array.isArray(sheet.previewRows))).toBe(true);
    const tabular = manifest.sheets.filter((sheet) => sheet.tables.length > 0);
    expect(tabular.length).toBeGreaterThanOrEqual(13);
    for (const sheet of tabular) {
      expect(sheet.tableDefinitions.length).toBe(sheet.tables.length);
      for (const table of sheet.tableDefinitions) {
        expect(table.ref).toMatch(/^[A-Z]+\d+:[A-Z]+\d+$/);
        expect(table.columns.length).toBeGreaterThan(0);
        expect(table.columns.every((column) => column.name.length > 0)).toBe(true);
      }
    }
    expect(manifest.sheets.find((sheet) => sheet.name === 'BAPTIS')?.previewRows.length).toBeGreaterThan(0);
  }, 30_000);

  it('matches every audited Excel Table column against the canonical export schema', async () => {
    const manifest = await auditWorkbook(await fs.readFile(TEMPLATE), 17);
    expect(manifest.sheets.map((sheet) => sheet.name)).toEqual(WORKBOOK_SHEET_NAMES);
    for (const [sheetName, expectedHeaders] of Object.entries(WORKBOOK_TABLE_HEADERS)) {
      const sheet = manifest.sheets.find((item) => item.name === sheetName);
      expect(sheet, sheetName + ' worksheet').toBeTruthy();
      expect(sheet!.tableDefinitions).toHaveLength(1);
      expect(sheet!.tableDefinitions[0].columns.map((column) => column.name)).toEqual(expectedHeaders);
    }
  }, 30_000);

  it('records formula, validation, table, drawing and named-range metadata', async () => {
    const manifest = await auditWorkbook(await fs.readFile(TEMPLATE), 17);
    expect(manifest.definedNames).toBeInstanceOf(Array);
    expect(manifest.tables).toBeInstanceOf(Array);
    expect(manifest.charts).toBeInstanceOf(Array);
    expect(manifest.drawings).toBeInstanceOf(Array);
    expect(manifest.sheets.every((sheet) =>
      Number.isInteger(sheet.formulas) &&
      Number.isInteger(sheet.dataValidationCount) &&
      Number.isInteger(sheet.mergeCellCount)
    )).toBe(true);
  }, 30_000);
});
