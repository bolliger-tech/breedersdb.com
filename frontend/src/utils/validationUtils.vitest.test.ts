import { describe, expect, it } from 'vitest';
import {
  isValidDate,
  isValidDateTime,
  isValidEmail,
  isValidFloat,
  isValidInteger,
  isValidPassword,
  isValidString,
  isValidTime,
} from './validationUtils';

describe('isValidInteger', () => {
  const validation = { min: 1, max: 9, step: 1 };

  it.each([1, 5, 9, '5', '5.0'])('accepts %j', (value) => {
    expect(isValidInteger({ value, validation })).toBe(true);
  });

  it.each([0, 10, 1.5, '1.5', '', 'abc'])('rejects %j', (value) => {
    expect(isValidInteger({ value, validation })).toBe(false);
  });

  it.each(['12abc', '3abc', '1,5', '5 6', '0x10', '1e2'])(
    'rejects %j, which is not a whole number in digits',
    (value) => {
      const validation = { min: 0, max: 100, step: 1 };

      expect(isValidInteger({ value, validation })).toBe(false);
    },
  );

  it('counts the steps from the minimum', () => {
    const validation = { min: -3, max: 9, step: 5 };

    expect(
      [-3, 0, 2, 5, 7].filter((value) => isValidInteger({ value, validation })),
    ).toEqual([-3, 2, 7]);
  });
});

describe('isValidFloat', () => {
  it.each([
    // the remainder of these divisions is not 0 in float arithmetic
    { value: 0.3, min: 0, max: 1, step: 0.1 },
    { value: 0.7, min: 0, max: 1, step: 0.1 },
    { value: '0.7', min: 0, max: 1, step: 0.1 },
    { value: 1.15, min: 0, max: 2, step: 0.05 },
    // steps count from the minimum
    { value: 0.35, min: 0.05, max: 1, step: 0.1 },
    { value: -0.2, min: -0.5, max: 0.5, step: 0.3 },
    { value: 0, min: 0, max: 1, step: 0.1 },
    { value: 1, min: 0, max: 1, step: 0.1 },
    // JavaScript writes numbers below 1e-6 in scientific notation
    { value: 3e-7, min: 0, max: 1, step: 1e-7 },
    { value: '3e-7', min: 0, max: 1, step: 1e-7 },
    { value: '1.5', min: 0, max: 100, step: 0.1 },
    { value: '1e2', min: 0, max: 100, step: 0.1 },
    { value: '-.5', min: -1, max: 1, step: 0.1 },
  ])(
    'accepts $value from $min to $max in steps of $step',
    ({ value, ...validation }) => {
      expect(isValidFloat({ value, validation })).toBe(true);
    },
  );

  it.each([
    { value: 0.35, min: 0, max: 1, step: 0.1 },
    { value: 0.3, min: 0.05, max: 1, step: 0.1 },
    { value: 1.5e-7, min: 0, max: 1, step: 1e-7 },
    { value: -0.1, min: 0, max: 1, step: 0.1 },
    { value: 1.1, min: 0, max: 1, step: 0.1 },
    { value: '', min: 0, max: 1, step: 0.1 },
    { value: 'abc', min: 0, max: 1, step: 0.1 },
    { value: '1.5abc', min: 0, max: 100, step: 0.1 },
    { value: '1,5', min: 0, max: 100, step: 0.1 },
  ])(
    'rejects $value from $min to $max in steps of $step',
    ({ value, ...validation }) => {
      expect(isValidFloat({ value, validation })).toBe(false);
    },
  );
});

describe('isValidEmail', () => {
  it.each([
    'jane@example.com',
    'jane.doe+trees@mail.example-farm.ch',
    'jane@example.photography',
    `${'a'.repeat(242)}@example.com`, // 254 characters
  ])('accepts %s', (value) => {
    expect(isValidEmail(value)).toBe(true);
  });

  it.each([
    '',
    'jane',
    'jane@example.c',
    'jane@example',
    'admin@localhost',
    '@example.com',
    'jane doe@example.com',
    'jane..doe@example.com',
    'jane@example.com, joe@example.com',
    `${'a'.repeat(243)}@example.com`, // 255 characters
  ])('rejects %j', (value) => {
    expect(isValidEmail(value)).toBe(false);
  });
});

describe('isValidPassword', () => {
  it.each([
    ['8 characters of all 4 kinds', 'Abcdef1!'],
    ['12 characters without a special character', 'Abcdefghijk1'],
    ['32 characters of any kind', 'a'.repeat(32)],
  ])('accepts %s', (_, value) => {
    expect(isValidPassword(value)).toBe(true);
  });

  it.each([
    ['an empty password', ''],
    ['7 characters of all 4 kinds', 'Abcde1!'],
    ['11 characters without a special character', 'Abcdefghij1'],
    ['no uppercase letter', 'abcdefghijk1!'],
    ['no lowercase letter', 'ABCDEFGHIJK1!'],
    ['no number', 'Abcdefghijkl!'],
    ['31 characters of one kind', 'a'.repeat(31)],
  ])('rejects %s', (_, value) => {
    expect(isValidPassword(value)).toBe(false);
  });
});

describe('isValidString', () => {
  it('limits the length', () => {
    const validation = { maxLen: 3, pattern: null };

    expect(isValidString({ value: 'abc', validation })).toBe(true);
    expect(isValidString({ value: 'abcd', validation })).toBe(false);
  });

  it('checks the pattern', () => {
    const validation = { maxLen: null, pattern: '^\\d\\d[A-Z]$' };

    expect(isValidString({ value: '24A', validation })).toBe(true);
    expect(isValidString({ value: '24a', validation })).toBe(false);
  });

  it('checks the length and the pattern together', () => {
    const validation = { maxLen: 3, pattern: '^a+$' };

    expect(isValidString({ value: 'aaa', validation })).toBe(true);
    expect(isValidString({ value: 'aaaa', validation })).toBe(false);
    expect(isValidString({ value: 'aab', validation })).toBe(false);
  });

  it('accepts every string without a limit and a pattern', () => {
    const validation = { maxLen: null, pattern: null };

    expect(isValidString({ value: '', validation })).toBe(true);
    expect(isValidString({ value: 'a\nb', validation })).toBe(true);
  });
});

describe('isValidDate', () => {
  it.each(['2025-01-31', '2024-02-29'])('accepts %s', (value) => {
    expect(isValidDate({ value })).toBe(true);
  });

  it.each([
    '',
    'abc',
    '2025-13-01',
    '2025-01-32',
    '31.01.2025',
    '2025-02-31',
    '2025-02-29',
    '2025-04-31',
    '2025',
    '2025-02',
  ])('rejects %j', (value) => {
    expect(isValidDate({ value })).toBe(false);
  });
});

describe('isValidDateTime', () => {
  it.each([
    '2025-01-31T13:45',
    '2025-01-31T13:45:30',
    '2025-01-31T13:45:30.123Z',
    '2025-01-31T13:45:30+02:00',
  ])('accepts %s', (value) => {
    expect(isValidDateTime({ value })).toBe(true);
  });

  it.each([
    '',
    '2025-01-31',
    '2025-01-31T25:00',
    '2025-13-01T13:45',
    '13:45',
    '2025-02-31T10:00',
    '2025-01-31T10:00abc',
  ])('rejects %j', (value) => {
    expect(isValidDateTime({ value })).toBe(false);
  });
});

describe('isValidTime', () => {
  it.each(['00:00', '23:59', '13:45:30'])('accepts %s', (value) => {
    expect(isValidTime({ value })).toBe(true);
  });

  it.each(['', '25:00', '13:60', 'abc'])('rejects %j', (value) => {
    expect(isValidTime({ value })).toBe(false);
  });
});
