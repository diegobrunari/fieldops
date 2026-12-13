/**
 * Escapa curingas do LIKE/ILIKE (%, _ e a própria barra) para que o termo
 * digitado pelo usuário seja tratado literalmente. Postgres usa "\" como
 * caractere de escape padrão em LIKE.
 */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** "123", "OS-123" ou "OS-000123" → 123. Qualquer outra coisa → null (cabe em int4). */
export function parseOrderNumber(term: string): number | null {
  const m = /^(?:OS-?)?0*(\d{1,9})$/i.exec(term.trim());
  return m ? Number(m[1]) : null;
}
