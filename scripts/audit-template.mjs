import JSZip from 'jszip';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function decodeXml(value = '') {
  return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function attributes(tag) {
  const result = {};
  for (const match of tag.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) {
    result[match[1]] = decodeXml(match[2]);
  }
  return result;
}

function rels(xml = '') {
  const result = new Map();
  for (const match of xml.matchAll(/<Relationship\b[^>]*\/?\s*>/g)) {
    const a = attributes(match[0]);
    if (a.Id && a.Target) result.set(a.Id, { target: a.Target, type: a.Type, mode: a.TargetMode });
  }
  return result;
}

function resolvePart(baseDir, target) {
  if (target.startsWith('/')) return target.slice(1);
  return path.posix.normalize(path.posix.join(baseDir, target));
}

function countMatches(xml, pattern) {
  return [...xml.matchAll(pattern)].length;
}


function sharedStrings(xml = '') {
  return [...xml.matchAll(/<si>([\\s\\S]*?)<\\/si>/g)].map((match) =>
    [...match[1].matchAll(/<t[^>]*>([\\s\\S]*?)<\\/t>/g)]
      .map((part) => decodeXml(part[1])).join('')
  );
}

function cellValue(cellXml, strings) {
  const tag = cellXml.match(/^<c\\b[^>]*>/)?.[0] ?? '';
  const attrs = attributes(tag);
  const value = cellXml.match(/<v>([\\s\\S]*?)<\\/v>/)?.[1];
  if (attrs.t === 's' && value !== undefined) return strings[Number(value)] ?? null;
  if (attrs.t === 'inlineStr') {
    return [...cellXml.matchAll(/<t[^>]*>([\\s\\S]*?)<\\/t>/g)]
      .map((part) => decodeXml(part[1])).join('');
  }
  return value === undefined ? null : decodeXml(value);
}

function rowPreview(xml, strings, maxRows = 20) {
  const result = [];
  for (const match of xml.matchAll(/<row\\b[^>]*>[\\s\\S]*?<\\/row>/g)) {
    const rowTag = match[0].match(/^<row\\b[^>]*>/)?.[0] ?? '';
    const rowNumber = Number(attributes(rowTag).r);
    if (!Number.isInteger(rowNumber) || rowNumber > maxRows) continue;
    const cells = [];
    for (const cell of match[0].matchAll(/<c\\b[^>]*(?:\\/>|>[\\s\\S]*?<\\/c>)/g)) {
      const tag = cell[0].match(/^<c\\b[^>]*>/)?.[0] ?? '';
      const ref = attributes(tag).r;
      const value = cellValue(cell[0], strings);
      const formula = cell[0].match(/<f[^>]*>([\\s\\S]*?)<\\/f>/)?.[1] ?? null;
      if (value !== null || formula !== null) cells.push({ ref, value, formula });
    }
    if (cells.length) result.push({ row: rowNumber, cells });
  }
  return result;
}

function tableDefinition(xml = '', part = '') {
  const root = xml.match(/<table\\b[^>]*>/)?.[0] ?? '';
  const attrs = attributes(root);
  const columns = [...xml.matchAll(/<tableColumn\\b[^>]*\\/?\\s*>/g)]
    .map((match) => attributes(match[0]))
    .map((column) => ({ id: Number(column.id), name: column.name ?? '' }));
  return {
    part, name: attrs.name ?? null, displayName: attrs.displayName ?? null,
    ref: attrs.ref ?? null, headerRowCount: Number(attrs.headerRowCount ?? 1),
    totalsRowCount: Number(attrs.totalsRowCount ?? 0), columns,
    autoFilter: xml.match(/<autoFilter\\b[^>]*>/)?.[0] ?? null,
  };
}

export async function auditWorkbook(input, expectedSheets = null) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const zip = await JSZip.loadAsync(buffer);
  const workbookFile = zip.file('xl/workbook.xml');
  if (!workbookFile) throw new Error('xl/workbook.xml tidak ditemukan; file bukan workbook OOXML yang valid.');
  const workbookXml = await workbookFile.async('text');
  const shared = sharedStrings(await zip.file('xl/sharedStrings.xml')?.async('text') ?? '');
  const workbookRels = rels(await zip.file('xl/_rels/workbook.xml.rels')?.async('text') ?? '');
  const sheetTags = [...workbookXml.matchAll(/<sheet\b[^>]*\/?\s*>/g)];
  const sheetNames = new Set();
  const sheets = [];

  for (const match of sheetTags) {
    const a = attributes(match[0]);
    const relId = a['r:id'];
    const relation = workbookRels.get(relId);
    if (!a.name || !relation) throw new Error('Definisi sheet tidak lengkap: nama atau relationship tidak ditemukan.');
    if (sheetNames.has(a.name)) throw new Error('Nama sheet duplikat: ' + a.name);
    sheetNames.add(a.name);
    const part = resolvePart('xl', relation.target);
    const file = zip.file(part);
    if (!file) throw new Error('Worksheet XML tidak ditemukan: ' + part);
    const xml = await file.async('text');
    const relPath = path.posix.join(path.posix.dirname(part), '_rels', path.posix.basename(part) + '.rels');
    const worksheetRels = rels(await zip.file(relPath)?.async('text') ?? '');
    const tables = [];
    const tableDefinitions = [];
    const drawings = [];
    const hyperlinks = [];
    for (const [id, rel] of worksheetRels) {
      const target = resolvePart(path.posix.dirname(part), rel.target);
      const item = { id, target, type: rel.type?.split('/').pop() ?? '' };
      if (item.type === 'table') {
        tables.push(item);
        tableDefinitions.push(tableDefinition(await zip.file(target)?.async('text') ?? '', target));
      }
      if (item.type === 'drawing') drawings.push(item);
      if (item.type === 'hyperlink') hyperlinks.push(item);
    }
    const dim = xml.match(/<dimension\b[^>]*\bref="([^"]+)"/);
    const validations = xml.match(/<dataValidations\b[^>]*\bcount="(\d+)"/);
    const merges = xml.match(/<mergeCells\b[^>]*\bcount="(\d+)"/);
    const cols = xml.match(/<cols\b[\s\S]*?<\/cols>/);
    sheets.push({
      name: a.name,
      sheetId: Number(a.sheetId),
      state: a.state ?? 'visible',
      part,
      dimension: dim?.[1] ?? null,
      previewRows: rowPreview(xml, shared, 20),
      tableDefinitions,
      rows: countMatches(xml, /<row\b/g),
      cells: countMatches(xml, /<c\b/g),
      formulas: countMatches(xml, /<f(?:\s|>)/g),
      dataValidationCount: Number(validations?.[1] ?? 0),
      mergeCellCount: Number(merges?.[1] ?? 0),
      conditionalFormattingBlocks: countMatches(xml, /<conditionalFormatting\b/g),
      hyperlinks,
      tables,
      drawings,
      hasColumnDefinitions: Boolean(cols),
      hasAutoFilter: /<autoFilter\b/.test(xml),
      hasSheetProtection: /<sheetProtection\b/.test(xml),
      hasPageSetup: /<pageSetup\b/.test(xml),
      hasPrintOptions: /<printOptions\b/.test(xml),
      hasLegacyDrawing: /<legacyDrawing\b/.test(xml),
    });
  }

  const definedNames = [];
  for (const match of workbookXml.matchAll(/<definedName\b([^>]*)>([\s\S]*?)<\/definedName>/g)) {
    const a = attributes('<definedName ' + match[1] + '>');
    definedNames.push({ name: a.name ?? '', localSheetId: a.localSheetId == null ? null : Number(a.localSheetId), formula: decodeXml(match[2]) });
  }
  const files = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  const manifest = {
    format: 'appmi-ooxml-workbook-manifest-v1',
    source: 'repository workbook fixture',
    sheetCount: sheets.length,
    visibleSheetCount: sheets.filter((s) => s.state === 'visible').length,
    hiddenSheetCount: sheets.filter((s) => s.state !== 'visible').length,
    definedNames,
    workbookCalculation: (workbookXml.match(/<calcPr\b[^>]*\/?\s*>/) ?? [null])[0],
    charts: files.filter((name) => /^xl\/charts\/chart\d+\.xml$/.test(name)),
    drawings: files.filter((name) => /^xl\/drawings\/drawing\d+\.xml$/.test(name)),
    tables: files.filter((name) => /^xl\/tables\/table\d+\.xml$/.test(name)),
    pivotTables: files.filter((name) => /^xl\/pivotTables\//.test(name)),
    externalLinks: files.filter((name) => /^xl\/externalLinks\//.test(name)),
    files,
    sheets,
  };
  if (expectedSheets !== null && manifest.sheetCount !== expectedSheets) {
    throw new Error(`Jumlah sheet tidak sesuai: diharapkan ${expectedSheets}, ditemukan ${manifest.sheetCount}.`);
  }
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const inputPath = process.argv[2];
  const expectedArg = process.argv.find((arg) => arg.startsWith('--expected-sheets='));
  const expected = expectedArg ? Number(expectedArg.split('=')[1]) : null;
  if (!inputPath) {
    process.stderr.write('Usage: node scripts/audit-template.mjs <workbook.xlsx> [--expected-sheets=17] [--out=manifest.json]\\n');
    process.exit(2);
  }
  try {
    const manifest = await auditWorkbook(await fs.readFile(inputPath), expected);
    const output = JSON.stringify(manifest, null, 2);
    const outArg = process.argv.find((arg) => arg.startsWith('--out='));
    if (outArg) await fs.writeFile(outArg.slice('--out='.length), output + '\\n');
    else process.stdout.write(output + '\\n');
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.message : String(error)) + '\\n');
    process.exit(1);
  }
}
