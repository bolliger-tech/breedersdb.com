import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createHash } from 'node:crypto';
import { useSystemPrint } from './useSystemPrint';

// the hash that the CSP allows, see dev-nginx.conf
const CSP_SCRIPT_HASH = 'xXBPON3hjTOVP/8KvyQ1lQW5OfG8rQHtN8CBgD/v9jw=';

describe('useSystemPrint', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function printAndParseFrame(str: string) {
    let systemPrint!: ReturnType<typeof useSystemPrint>;
    const wrapper = mount({
      setup() {
        systemPrint = useSystemPrint();
        return () => null;
      },
    });
    void systemPrint.print(str);
    const src = document.querySelector('iframe')!.src;
    wrapper.unmount();

    const html = decodeURIComponent(src.slice(src.indexOf(',') + 1));
    return new DOMParser().parseFromString(html, 'text/html');
  }

  it.each(['A<B & C>D', 'A&lt;B', '</body><b>x</b>', "$& $$ $'"])(
    'prints the string unchanged inside the passthrough marker: %s',
    (str) => {
      expect(printAndParseFrame(str).body.textContent).toBe('${' + str + '}$');
    },
  );

  it('keeps the inline script that the CSP allows', () => {
    const script = printAndParseFrame('^XA^XZ').querySelector('script')!;

    expect(
      createHash('sha256').update(script.textContent).digest('base64'),
    ).toBe(CSP_SCRIPT_HASH);
  });
});
