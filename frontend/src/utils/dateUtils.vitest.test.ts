import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLocalDate } from './dateUtils';

// Node reads TZ on each Date operation, so the user's time zone can be pinned here.
process.env.TZ = 'Europe/Zurich';

describe('getLocalDate', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the local date shortly after midnight in winter (UTC+1)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T23:30:00Z')); // 00:30 in Zurich

    expect(getLocalDate()).toBe('2026-11-29');
  });

  it('returns the local date shortly after midnight in summer (UTC+2)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-30T23:30:00Z')); // 01:30 in Zurich

    expect(getLocalDate()).toBe('2026-07-01');
  });
});
