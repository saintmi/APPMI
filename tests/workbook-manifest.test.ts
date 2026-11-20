import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { auditWorkbook } from '../scripts/audit-template.mjs';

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
