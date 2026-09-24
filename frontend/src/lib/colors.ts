// Deterministic color per subject name.
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function subjectBg(name: string): string {
  const hue = hash(name) % 360;
  return `hsl(${hue}, 70%, 88%)`;
}

export function subjectBgDark(name: string): string {
  const hue = hash(name) % 360;
  return `hsl(${hue}, 35%, 30%)`;
}

export function subjectFg(name: string): string {
  const hue = hash(name) % 360;
  return `hsl(${hue}, 60%, 25%)`;
}

export function subjectFgDark(name: string): string {
  const hue = hash(name) % 360;
  return `hsl(${hue}, 70%, 85%)`;
}
