import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { splitSqlStatements } from '../scripts/sql-splitter.js';

describe('SQL migration statement parser', () => {
  it('keeps PL/pgSQL dollar-quoted function bodies as one statement', () => {
    const source = `CREATE TABLE sample(id integer);
CREATE FUNCTION audit_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only; do not mutate';
END;
$$;
CREATE TRIGGER audit_guard BEFORE UPDATE OR DELETE ON sample
FOR EACH ROW EXECUTE FUNCTION audit_guard();`;
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(3);
    expect(statements[1]).toContain("RAISE EXCEPTION 'append-only; do not mutate'");
    expect(statements[1]).toContain('END;');
  });

  it('does not split semicolons inside quoted strings or comments', () => {
    const statements = splitSqlStatements(`INSERT INTO x VALUES ('a;b'); -- ; comment
/* ; block */ UPDATE x SET value = "semi;colon";`);
    expect(statements).toHaveLength(2);
    expect(statements[0]).toContain("'a;b'");
    expect(statements[1]).toContain('"semi;colon"');
  });

  it('parses the real immutable-audit migration into complete executable statements', () => {
    const source = readFileSync('db/migrations/0008_marriage_link_and_immutable_review_audit.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(5);
    expect(statements[2]).toContain('RAISE EXCEPTION');
    expect(statements[2]).toContain('END;');
    expect(statements[4]).toContain('EXECUTE FUNCTION prevent_dokumen_review_audit_mutation()');
  });

  it('rejects unterminated quoted migration bodies', () => {
    expect(() => splitSqlStatements('CREATE FUNCTION x() RETURNS void AS $$ BEGIN;')).toThrow(/tidak tertutup/);
  });
});
