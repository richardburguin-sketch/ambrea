/**
 * Answer of the simulated service to `select()`: awaited as it is, or read page after page
 * (`order`, `limit`, `gt`), like the real one.
 */
export function pages<Row>(rows: Row[], asked: string[] = []) {
  let shown = rows;
  let key: keyof Row;
  const answer = {
    order(column: string) {
      key = column as keyof Row;
      shown = [...rows].sort((a, b) => (String(a[key]) < String(b[key]) ? -1 : 1));
      return answer;
    },
    gt(column: string, value: string) {
      asked.push(value);
      shown = shown.filter((row) => String(row[column as keyof Row]) > value);
      return answer;
    },
    limit(count: number) {
      limit = count;
      return answer;
    },
    then<T>(done: (result: { data: Row[]; error: null }) => T) {
      // Never more than 1,000 rows at once, as set on the service
      return Promise.resolve({ data: shown.slice(0, Math.min(limit, 1000)), error: null }).then(
        done,
      );
    },
  };
  let limit = Infinity;
  return answer;
}
