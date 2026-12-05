// Deterministic color per subject name. Lightness and saturation come from
// CSS variables (--subj-*), so the same hue reads well in light and dark themes.
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function subjectHue(name: string): number {
  return hash(name) % 360;
}

export function subjectBg(name: string): string {
  return `hsl(${subjectHue(name)} var(--subj-bg-s) var(--subj-bg-l))`;
}

export function subjectFg(name: string): string {
  return `hsl(${subjectHue(name)} var(--subj-fg-s) var(--subj-fg-l))`;
}

// Kept for backwards compatibility; both themes now resolve through CSS vars.
export const subjectBgDark = subjectBg;
export const subjectFgDark = subjectFg;

/** Tone for a grade or average on the Romanian 1–10 scale (5 = pass). */
export function gradeTone(v: number | null | undefined): 'fail' | 'edge' | 'ok' | 'none' {
  if (v == null || Number.isNaN(v) || v === 0) return 'none';
  if (v < 5) return 'fail';
  if (v < 7) return 'edge';
  return 'ok';
}
