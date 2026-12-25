import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { installQuasarPlugin } from '@quasar/quasar-app-extension-testing-unit-vitest';
import { Dialog, LocalStorage, Notify } from 'quasar';
import { mount, mountComposable } from 'src/utils/testHelpers';
import { useBridgePrint } from './usePrintBridge';

installQuasarPlugin({ plugins: { Dialog, LocalStorage, Notify } });

const BRIDGE_URL = 'http://localhost:9000';
const SELECTED_PRINTER_KEY = 'breedersdb-selected-printer-id';
const LABEL = '^XA^FDapple^FS^XZ';

function makePrinter(id: string) {
  return { id, status: 'online', description: id, connectionType: 'usb' };
}

describe('useBridgePrint', () => {
  // the bridge as the user's machine runs it; null: no answer
  let bridge: Record<string, (() => Response) | null>;
  const fetchMock = vi.fn<
    (url: string, init?: RequestInit) => Promise<Response>
  >((url) => {
    const respond = bridge[url.slice(BRIDGE_URL.length)];
    return respond
      ? Promise.resolve(respond())
      : Promise.reject(new TypeError('Failed to fetch'));
  });
  let notify: MockInstance<typeof Notify.create>;
  let wrapper: VueWrapper;

  // Quasar installs its plugins with the first mount
  beforeAll(() => mount({ render: () => null }).unmount());

  beforeEach(() => {
    bridge = {
      '/printers': () => Response.json([makePrinter('A'), makePrinter('B')]),
      '/print': () => new Response('ok'),
      '/health': () => new Response('ok'),
    };
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    wrapper.unmount();
    document.body.innerHTML = '';
    LocalStorage.clear();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function mountBridgePrint(url = BRIDGE_URL) {
    const mounted = mountComposable(() => useBridgePrint(url));
    wrapper = mounted.wrapper;
    // each mount installs Notify again, which removes an earlier spy
    notify = vi.spyOn(Notify, 'create');
    return mounted.result;
  }

  async function choosePrinter(label: string) {
    await flushPromises();
    getByText('.q-radio', label).click();
    await flushPromises();
    clickButton('OK');
  }

  function clickButton(label: string) {
    getByText('.q-dialog button', label).click();
  }

  function getByText(selector: string, text: string) {
    const element = [...document.querySelectorAll<HTMLElement>(selector)].find(
      (el) => el.textContent?.trim() === text,
    );
    if (!element) throw new Error(`No ${selector} with text: ${text}`);
    return element;
  }

  function getPrintJobs() {
    return fetchMock.mock.calls
      .filter(([url]) => url === `${BRIDGE_URL}/print`)
      .map(([, init]) => ({
        printer: new Headers(init?.headers).get('X-Printer-Id'),
        body: init?.body,
      }));
  }

  function getNotifications() {
    return notify.mock.calls.map(([options]) => options);
  }

  it('asks for the printer once and then prints on it', async () => {
    const { print } = mountBridgePrint();

    const printed = print(LABEL);
    await choosePrinter('B (online)');
    await printed;
    await print('second label');

    expect(getPrintJobs()).toEqual([
      { printer: 'B', body: LABEL },
      { printer: 'B', body: 'second label' },
    ]);
    expect(getNotifications()).toEqual([
      { type: 'positive', message: 'Print job sent to queue: B' },
      { type: 'positive', message: 'Print job sent to queue: B' },
    ]);
  });

  it('remembers the printer after a reload of the app', async () => {
    const selected = mountBridgePrint().selectPrinter();
    await choosePrinter('B (online)');
    await selected;
    wrapper.unmount();

    await mountBridgePrint().print(LABEL);

    expect(getPrintJobs()).toEqual([{ printer: 'B', body: LABEL }]);
  });

  it('asks again if the bridge no longer has the selected printer', async () => {
    LocalStorage.set(SELECTED_PRINTER_KEY, 'removed');

    const printed = mountBridgePrint().print(LABEL);
    await choosePrinter('A (online)');
    await printed;

    expect(getPrintJobs()).toEqual([{ printer: 'A', body: LABEL }]);
  });

  it('does not print if the user cancels the printer selection', async () => {
    const printed = mountBridgePrint().print(LABEL);
    await flushPromises();
    clickButton('Cancel');
    await printed;

    expect(getPrintJobs()).toEqual([]);
    expect(getNotifications()).toEqual([]);
  });

  it('tells the user if the bridge has no printers', async () => {
    bridge['/printers'] = () => Response.json([]);

    await mountBridgePrint().print(LABEL);
    await flushPromises();

    expect(document.querySelector('.q-dialog')?.textContent).toContain(
      'No Printers Available',
    );
    expect(getPrintJobs()).toEqual([]);
  });

  it.each([
    [
      'no array',
      () => Response.json({ printers: [] }),
      'Print failed: Invalid printers response: expected an array',
    ],
    [
      'a printer without a status',
      () => Response.json([makePrinter('A'), { id: 'B' }]),
      'Print failed: Invalid printers response: each printer must have an id and status string',
    ],
    [
      'an error status',
      () => new Response('no driver', { status: 500 }),
      'Print failed: Failed to fetch printers with status 500: no driver',
    ],
  ])(
    'shows an error if the printer response is invalid: %s',
    async (_, response, message) => {
      bridge['/printers'] = response;

      await mountBridgePrint().print(LABEL);

      expect(getNotifications()).toEqual([{ type: 'negative', message }]);
      expect(getPrintJobs()).toEqual([]);
    },
  );

  it('shows the reason if the bridge rejects the print job', async () => {
    LocalStorage.set(SELECTED_PRINTER_KEY, 'A');
    bridge['/print'] = () => new Response('out of paper', { status: 500 });

    await mountBridgePrint().print(LABEL);

    expect(getNotifications()).toEqual([
      {
        type: 'negative',
        message:
          'Print failed: Print request failed with status 500: out of paper',
      },
    ]);
  });

  it('shows that the bridge is unreachable if it stops before the print', async () => {
    LocalStorage.set(SELECTED_PRINTER_KEY, 'A');
    bridge['/print'] = null;
    bridge['/health'] = null;

    await mountBridgePrint().print(LABEL);

    expect(getNotifications()).toEqual([
      {
        type: 'negative',
        message: 'Print service is not reachable. Is the print bridge running?',
      },
    ]);
  });

  it('shows that the bridge is unreachable if it does not run', async () => {
    bridge = {};

    await mountBridgePrint().print(LABEL);

    expect(getNotifications()).toEqual([
      {
        type: 'negative',
        message: 'Print service is not reachable. Is the print bridge running?',
      },
    ]);
  });

  it('shows that the bridge is unreachable if the user selects a printer', async () => {
    bridge = {};

    await mountBridgePrint().selectPrinter();

    expect(getNotifications()).toEqual([
      {
        type: 'negative',
        message: 'Print service is not reachable. Is the print bridge running?',
      },
    ]);
  });

  it('shows the reason if the printer selection fails', async () => {
    bridge['/printers'] = () => new Response('no driver', { status: 500 });

    await mountBridgePrint().selectPrinter();

    expect(getNotifications()).toEqual([
      {
        type: 'negative',
        message:
          'Printer selection failed: Failed to fetch printers with status 500: no driver',
      },
    ]);
  });

  it('accepts a bridge URL with a trailing slash', async () => {
    LocalStorage.set(SELECTED_PRINTER_KEY, 'A');

    await mountBridgePrint(`${BRIDGE_URL}/`).print(LABEL);

    expect(getPrintJobs()).toEqual([{ printer: 'A', body: LABEL }]);
  });
});
