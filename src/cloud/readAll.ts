import type { PostgrestError } from '@supabase/supabase-js';

/**
 * Rows asked at a time: under the 1,000 the service gives at most in one answer, whatever is
 * asked (EV-73). A list cut there without saying so would look complete: an album missing from it
 * would be sent again over a more recent one.
 */
export const PAGE_ROWS = 500;

interface Page<Row> extends PromiseLike<{ data: Row[] | null; error: PostgrestError | null }> {
  gt(column: string, value: string): Page<Row>;
}
interface Query<Row> {
  order(column: string): { limit(count: number): Page<Row> };
}

/**
 * Every row of a table, page after page. Each page starts after the last key read, so a row
 * added or removed meanwhile never shifts the others out of the list.
 */
export async function readAll<Row>(query: () => unknown, key: keyof Row & string): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const page = (query() as Query<Row>).order(key).limit(PAGE_ROWS);
    const last = rows[rows.length - 1];
    const { data, error } = await (last ? page.gt(key, String(last[key])) : page);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE_ROWS) return rows;
  }
}
