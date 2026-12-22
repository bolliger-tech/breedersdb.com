import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as LabelUtils from './labelUtils';

describe('makeQrLabel', () => {
  let makeQrLabel: typeof LabelUtils.makeQrLabel;

  beforeEach(async () => {
    vi.stubEnv(
      'VITE_LABEL_TEMPLATE_QR',
      '^XA^FD{code}^FS^FO23,168^FH^FD{desc}^XZ',
    );
    // labelUtils reads the template when the module loads
    vi.resetModules();
    ({ makeQrLabel } = await import('./labelUtils'));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hex-escapes the ZPL control characters and the hex marker', () => {
    expect(makeQrLabel({ code: 'R001', desc: 'North^Field~A_B' })).toBe(
      '^XA^FDR001^FS^FO23,168^FH^FDNorth_5EField_7EA_5FB^XZ',
    );
  });

  it.each(['Schöner aus Boskoop', 'A<B & C>D', "Cox $& $$ $' Orange"])(
    'keeps all other characters: %s',
    (desc) => {
      expect(makeQrLabel({ code: 'C001', desc })).toBe(
        `^XA^FDC001^FS^FO23,168^FH^FD${desc}^XZ`,
      );
    },
  );
});
