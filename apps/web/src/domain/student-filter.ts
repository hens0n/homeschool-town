/** null means All Students */
export function parseStudentFilter(
  value: string | string[] | undefined,
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || raw === "all") return null;
  return raw;
}

export function appendStudentParam(
  path: string,
  studentId: string | null,
): string {
  if (!studentId) return path;
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}student=${encodeURIComponent(studentId)}`;
}
