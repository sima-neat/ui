// What an HTTP `Range` header asks of a file: shared by the static servers that serve a map's
// `.pmtiles` file, which is read by ranges (the docs capture's and the bench harness's).

/**
 * The bytes a `Range` header asks of a file of `size` bytes, first and last included: null for the
 * whole file (no header, or one this server does not read, as several ranges), or `unsatisfiable`
 * for a range that starts past the end. A map's `.pmtiles` file is read by ranges.
 */
export function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  const last = size - 1;
  if (!match[1]) {
    const length = Number(match[2]);
    return length > 0 && size > 0
      ? { start: Math.max(0, size - length), end: last }
      : 'unsatisfiable';
  }
  const start = Number(match[1]);
  if (start > last) return 'unsatisfiable';
  const end = match[2] ? Number(match[2]) : last;
  return end < start ? null : { start, end: Math.min(end, last) };
}
