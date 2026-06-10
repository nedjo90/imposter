/**
 * A tiny, self-contained line diff (no external dependency).
 *
 * Computes a unified-style, line-oriented diff between two texts via the classic
 * Longest-Common-Subsequence DP. Output uses the familiar `-`/`+`/` ` prefixes:
 *   ` ` unchanged, `-` removed (only in A), `+` added (only in B).
 *
 * Two equal inputs produce an empty string (no changed lines), so callers can
 * cheaply test "are these revisions identical?". Kept deliberately minimal: it
 * compares whole lines, which is exactly what we need to show what changed
 * between two stored `configYaml` snapshots in the UI.
 */

/** Split into lines, dropping a single trailing newline so a trailing `\n`
 *  doesn't surface as a spurious empty changed line. */
function toLines(text: string): string[] {
  const normalised = text.replace(/\r\n/g, '\n');
  const lines = normalised.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/**
 * Return a line-oriented diff of `a` vs `b`. Empty string ⇔ the texts are
 * line-for-line identical (after newline normalisation).
 */
export function lineDiff(a: string, b: string): string {
  const A = toLines(a);
  const B = toLines(b);
  const n = A.length;
  const m = B.length;

  // LCS length table.
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      lcs[i][j] = A[i] === B[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      out.push(`  ${A[i]}`);
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push(`- ${A[i]}`);
      i += 1;
    } else {
      out.push(`+ ${B[j]}`);
      j += 1;
    }
  }
  while (i < n) {
    out.push(`- ${A[i]}`);
    i += 1;
  }
  while (j < m) {
    out.push(`+ ${B[j]}`);
    j += 1;
  }

  // No `-`/`+` lines ⇒ identical; collapse to empty so callers can test cheaply.
  const hasChange = out.some((l) => l.startsWith('- ') || l.startsWith('+ '));
  return hasChange ? out.join('\n') : '';
}
