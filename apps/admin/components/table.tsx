import Link from 'next/link';

export interface SearchParams {
  [name: string]: string | string[] | undefined;
}

export const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/** The filters a list knows, taken from the address. */
export const pick = (params: SearchParams, ...names: string[]) =>
  Object.fromEntries(names.map((n) => [n, one(params[n]) || undefined]));

/** The API's lists only go forward, so the way back is to start again. */
export function Pager({
  path,
  params,
  next,
}: {
  path: string;
  params: SearchParams;
  next?: string;
}) {
  const { cursor, ...rest } = Object.fromEntries(
    Object.entries(params).flatMap(([k, v]) => (one(v) ? [[k, one(v)!]] : [])),
  );
  return cursor || next ? (
    <nav className="pager" aria-label="Pages">
      {cursor ? (
        <Link href={{ pathname: path, query: rest }}>First page</Link>
      ) : null}
      {next ? (
        <Link href={{ pathname: path, query: { ...rest, cursor: next } }}>
          Next page
        </Link>
      ) : null}
    </nav>
  ) : null;
}
