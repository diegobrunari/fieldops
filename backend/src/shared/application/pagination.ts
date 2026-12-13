export interface PageQuery {
  page: number;
  pageSize: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function mapPage<A, B>(
  page: Paginated<A>,
  fn: (item: A) => B,
): Paginated<B> {
  return { ...page, items: page.items.map(fn) };
}
