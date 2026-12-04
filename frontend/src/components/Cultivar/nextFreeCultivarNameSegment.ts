export function findNextFreeCultivarNameSegment(
  takenSegments: string[],
): string | null {
  for (let i = 1; i < 1000; i++) {
    const segment = i.toString().padStart(3, '0');
    if (!takenSegments.includes(segment)) {
      return segment;
    }
  }
  return null;
}
