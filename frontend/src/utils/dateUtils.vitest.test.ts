import { afterEach, describe, expect, it, vi } from 'vitest';
import { getFileNameDateTime, getLocalDate } from './dateUtils';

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

describe('getFileNameDateTime', () => {
  it('returns the local date and time in the 2 h before the switch to winter time', () => {
    // 01:30:05 in Zurich (UTC+2), the switch is at 03:00
    expect(getFileNameDateTime('2026-10-24T23:30:05Z')).toBe(
      '2026-10-25T01:30:05',
    );
  });
});
