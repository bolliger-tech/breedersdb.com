import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BaseRelativeTime from './BaseRelativeTime.vue';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

const ONE_MINUTE = 60 * 1000;
const ONE_HOUR = 60 * ONE_MINUTE;
const ONE_DAY = 24 * ONE_HOUR;

function mountWithAge(age: number) {
  const setInterval = vi.spyOn(globalThis, 'setInterval');
  const wrapper = mount(BaseRelativeTime, {
    props: { timestamp: new Date(Date.now() - age) },
  });
  expect(setInterval).toHaveBeenCalledOnce();
  return { text: wrapper.text(), delay: setInterval.mock.calls[0]?.[1] };
}

describe('BaseRelativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-06-30T10:20:30Z') });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it.each([
    { age: 60 * ONE_DAY, expectedText: '2 mo. ago' },
    { age: 720 * ONE_DAY, expectedText: '2 yr. ago' },
  ])(
    'limits the refresh delay to one day for "$expectedText"',
    ({ age, expectedText }) => {
      const { text, delay } = mountWithAge(age);

      expect(text).toBe(expectedText);
      expect(delay).toBe(ONE_DAY);
    },
  );

  it.each([
    { age: 5 * ONE_MINUTE, expectedDelay: ONE_MINUTE },
    { age: 5 * ONE_HOUR, expectedDelay: ONE_HOUR },
    { age: 29 * ONE_DAY, expectedDelay: ONE_DAY },
  ])(
    'refreshes every $expectedDelay ms at an age of $age ms',
    ({ age, expectedDelay }) => {
      expect(mountWithAge(age).delay).toBe(expectedDelay);
    },
  );
});
