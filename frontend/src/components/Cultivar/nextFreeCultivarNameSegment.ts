// The first unused number, so gaps left by deleted cultivars are filled.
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
