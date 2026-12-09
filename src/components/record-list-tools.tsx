
import Link from "next/link";

export type ListParams = Record<
  string,
  string | string[] | undefined
>;

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] ?? "" : v ?? "";

function field(row: unknown, key: string): unknown {
  let value = row;

  for (const part of key.split(".")) {
    if (Array.isArray(value)) value = value[0];

    value =
      value && typeof value === "object"
        ? (value as Record<string, unknown>)[part]
        : undefined;
  }

  return value;
}

const str = (v: unknown) => v == null ? "" : String(v);

const label = (v: string) => v.replaceAll("_", " ");

const collator = new Intl.Collator("en-PH", {
  numeric: true,
  sensitivity: "base",
});

// LOAD ALL AUTHORIZED SUPABASE RECORDS

export async function allRows<T, E>(query: {
  range(from: number, to: number): PromiseLike<{
    data: T[] | null;
    error: E | null;
    count?: number | null;
  }>;
}): Promise<{
  data: T[];
  count: number;
  error: E | null;
}> {
  const data: T[] = [];

  for (let offset = 0;;) {
    const result = await query.range(offset, offset + 499);

    if (result.error) {
      if (
        offset > 0 &&
        (result.error as { code?: string }).code === "PGRST103"
      ) break;

      console.error("[GSO-PMS] Database query failed:", {
  offset,
  error: result.error,
});

throw new Error(
  "Unable to load records. Check the VS Code terminal for details."
);
    }

    const batch = result.data ?? [];

    if (!batch.length) break;

    data.push(...batch);
    offset += batch.length;

    if (result.count != null && offset >= result.count) break;
  }

  return {
    data,
    count: data.length,
    error: null,
  };
}

// SEARCH, FILTER, SORT AND PAGINATE

export function makeList<T>(
  source: T[] | null,
  params: ListParams,
  prefix: string,
  search: string[],
  filters: string[],
  sorts: string[],
  tab?: string
) {
  const all = source ?? [];

  const key = (name: string) => prefix + "_" + name;
  const get = (name: string) => first(params[key(name)]);

  const q = get("q");

  const size = [10, 25, 50, 100].includes(Number(get("size")))
    ? Number(get("size"))
    : 10;

  const filterOptions = filters.map((item, i) => {
    const [title, fieldName] = item.split("|");

    const values = Array.from(
      new Set(
        all.map(row => str(field(row, fieldName))).filter(Boolean)
      )
    ).sort(collator.compare);

    const selected = get("f" + i);

    return {
      title,
      fieldName,
      name: key("f" + i),
      values,
      selected: values.includes(selected) ? selected : "",
    };
  });

  const sortOptions = sorts.map(item => {
    const [title, fieldName] = item.split("|");
    return { title, fieldName };
  });

  const sort = get("sort");

  const words = q.trim()
    .toLowerCase()
    .replaceAll("_", " ")
    .split(/\s+/)
    .filter(Boolean);

  const matched = all.filter(row => {
    const text = search
      .map(name => str(field(row, name)))
      .join(" ")
      .replaceAll("_", " ")
      .toLowerCase();

    return (
      words.every(word => text.includes(word)) &&
      filterOptions.every(f =>
        !f.selected ||
        str(field(row, f.fieldName)) === f.selected
      )
    );
  });

  const [index, direction] = sort.split(":");
  const selectedSort = sortOptions[Number(index)];

  if (
    sort &&
    selectedSort &&
    (direction === "asc" || direction === "desc")
  ) {
    matched.sort((a, b) => {
      const x = field(a, selectedSort.fieldName);
      const y = field(b, selectedSort.fieldName);

      if (x == null || x === "") {
        return y == null || y === "" ? 0 : 1;
      }

      if (y == null || y === "") return -1;

      
let result: number;

if (selectedSort.fieldName === "docNo") {
  const docA = str(x).trim();
  const docB = str(y).trim();

  const matchA = docA.match(/(\d{4})-(\d+)$/);
  const matchB = docB.match(/(\d{4})-(\d+)$/);

  if (matchA && matchB) {
    const yearA = Number(matchA[1]);
    const yearB = Number(matchB[1]);

    const numberA = Number(matchA[2]);
    const numberB = Number(matchB[2]);

    result =
      yearA - yearB ||
      numberA - numberB ||
      collator.compare(docA, docB);
  } else {
    if (!matchA && matchB) return 1;
    if (matchA && !matchB) return -1;

    result = collator.compare(docA, docB);
  }
} else {
  result =
    typeof x === "number" && typeof y === "number"
      ? x - y
      : collator.compare(str(x), str(y));
}

return direction === "asc" ? result : -result;

    });
  }

  const total = matched.length;
  const pages = Math.max(1, Math.ceil(total / size));

  const page = Math.max(
    1,
    Math.min(pages, Math.floor(Number(get("page")) || 1))
  );

  const url = (next?: number, clear = false) => {
    const nextParams = new URLSearchParams();

    for (const [k, v] of Object.entries(params)) {
      if (
        (clear && k.startsWith(prefix + "_")) ||
        k === key("page") ||
        v === undefined
      ) continue;

      for (const value of Array.isArray(v) ? v : [v]) {
        nextParams.append(k, value);
      }
    }

    if (tab) nextParams.set("tab", tab);

    if (next) {
      nextParams.set(key("page"), String(next));
    }

    return "?" + nextParams.toString();
  };

  const hidden = Object.entries(params).filter(
    ([k]) =>
      !k.startsWith(prefix + "_") &&
      (!tab || k !== "tab")
  );

  return {
    rows: matched.slice((page - 1) * size, page * size),
    q,
    size,
    page,
    pages,
    total,
    allCount: all.length,
    key,
    sort,
    sortOptions,
    filterOptions,
    hidden,
    tab,
    url,
  };
}

// RESPONSIVE USER INTERFACE

type Model = ReturnType<typeof makeList<unknown>>;

const input =
  "min-h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm";

const button =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-input px-3 text-sm hover:bg-muted";

export function RecordListTools({ model: m }: { model: Model }) {
  return (
    <div className="my-4 min-w-0 space-y-3 rounded-lg border p-3 print:hidden">

      <form
        key={m.url(m.page)}
        method="get"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3"
      >
        {m.hidden.flatMap(([k, v]) =>
          (Array.isArray(v) ? v : [v]).map((value, i) => (
            <input
              key={k + i}
              type="hidden"
              name={k}
              value={value ?? ""}
            />
          ))
        )}

        {m.tab && (
          <input type="hidden" name="tab" value={m.tab} />
        )}

        <label className="space-y-1 text-xs font-medium">
          Search

          <input
            className={input}
            type="search"
            name={m.key("q")}
            defaultValue={m.q}
            placeholder="Search records..."
          />
        </label>

        <label className="space-y-1 text-xs font-medium">
          Sort by

          <select
            className={input}
            name={m.key("sort")}
            defaultValue={m.sort}
          >
            <option value="">Default order</option>

            {m.sortOptions.flatMap((s, i) => [
              <option key={i + "a"} value={i + ":asc"}>
                {s.title} (Ascending)
              </option>,

              <option key={i + "d"} value={i + ":desc"}>
                {s.title} (Descending)
              </option>,
            ])}
          </select>
        </label>

        {m.filterOptions.map(f => (
          <label
            key={f.name}
            className="space-y-1 text-xs font-medium"
          >
            {f.title}

            <select
              className={input}
              name={f.name}
              defaultValue={f.selected}
            >
              <option value="">All {f.title}</option>

              {f.values.map(v => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </select>
          </label>
        ))}

        <label className="space-y-1 text-xs font-medium">
          Records per page

          <select
            className={input}
            name={m.key("size")}
            defaultValue={m.size}
          >
            {[10, 25, 50, 100].map(n => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap items-end gap-2">

          <button
            type="submit"
            className="min-h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground"
          >
            Apply
          </button>

          <Link
            className={button}
            href={m.url(undefined, true)}
          >
            Reset
          </Link>

        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">

        <span className="text-muted-foreground">
          Showing {m.total ? (m.page - 1) * m.size + 1 : 0}
          ?{Math.min(m.page * m.size, m.total)} of {m.total} records

          {m.total !== m.allCount
            ? " (filtered from " + m.allCount + ")"
            : ""}
        </span>

        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center gap-2"
        >

          {m.page > 1 ? (
            <Link className={button} href={m.url(m.page - 1)}>
              Previous
            </Link>
          ) : (
            <span
              className={button + " opacity-50"}
              aria-disabled="true"
            >
              Previous
            </span>
          )}

          <span>Page {m.page} of {m.pages}</span>

          {m.page < m.pages ? (
            <Link className={button} href={m.url(m.page + 1)}>
              Next
            </Link>
          ) : (
            <span
              className={button + " opacity-50"}
              aria-disabled="true"
            >
              Next
            </span>
          )}

        </nav>
      </div>

      {!m.total && (
        <p className="text-sm text-muted-foreground">
          No matching records.
        </p>
      )}

    </div>
  );
}
