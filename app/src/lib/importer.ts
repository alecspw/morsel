
export type ImportFormat = 'morsel-json' | 'csv';
export type ImportResult = { imported: Record<string, number>; skipped: number; errors: { row: number | string; message: string }[] };
export type Preview = { format: ImportFormat; counts: { name: string; n: number }[]; sample: string[]; total: number };

export const formatOf = (name: string): ImportFormat | null => (/\.json$/i.test(name) ? 'morsel-json' : /\.csv$/i.test(name) ? 'csv' : null);

/** Cheap local look at the file before uploading. Throws on unparseable JSON or an empty CSV. */
export function previewImport(format: ImportFormat, text: string): Preview {
  if (format === 'csv') {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error('empty');
    return { format, counts: [{ name: 'rows', n: lines.length - 1 }], sample: lines.slice(0, 4), total: lines.length - 1 };
  }
  const j = JSON.parse(text) as Record<string, unknown>;
  const counts = Object.entries(j).filter(([, v]) => Array.isArray(v)).map(([name, v]) => ({ name, n: (v as unknown[]).length })).filter((c) => c.n);
  if (!counts.length) throw new Error('empty');
  const first = Object.values(j).find((v) => Array.isArray(v) && v.length) as Record<string, unknown>[];
  const sample = first.slice(0, 3).map((r) => String(r.name ?? r.date ?? r.id ?? JSON.stringify(r)).slice(0, 80));
  return { format, counts, sample, total: counts.reduce((a, c) => a + c.n, 0) };
}

