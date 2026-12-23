import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as LabelUtils from './labelUtils';

describe('makeQrLabel', () => {
  let makeQrLabel: typeof LabelUtils.makeQrLabel;

  beforeEach(async () => {
    vi.stubEnv(
      'VITE_LABEL_TEMPLATE_QR',
      '^XA^CI13^FD{code}^FS^FO23,168^FH^FD{desc}^XZ',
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
      '^XA^CI13^FDR001^FS^FO23,168^FH^FDNorth_5EField_7EA_5FB^XZ',
    );
  });

  it.each(['Golden Delicious', 'A<B & C>D', "Cox $& $$ $' Orange"])(
    'keeps all other ASCII characters: %s',
    (desc) => {
      expect(makeQrLabel({ code: 'C001', desc })).toBe(
        `^XA^CI13^FDC001^FS^FO23,168^FH^FD${desc}^XZ`,
      );
    },
  );

  it.each([
    ['Schöner aus Boskoop', 'Sch_94ner aus Boskoop'],
    ['äöü ÄÖÜ ß', '_84_94_81 _8E_99_9A _E1'],
    ['Reinette étoilée', 'Reinette _82toil_82e'],
    ['o\u0308', '_94'], // ö as letter and combining diaeresis
  ])('writes non-ASCII characters as code page 850 hex: %s', (desc, field) => {
    expect(makeQrLabel({ code: 'C001', desc })).toBe(
      `^XA^CI13^FDC001^FS^FO23,168^FH^FD${field}^XZ`,
    );
  });

  it.each([
    ['Červená ő', 'Cerven_A0 o'],
    ['Cox’s ‘Orange’', "Cox's 'Orange'"],
    ['„Gala“ ”x”', '"Gala" "x"'],
    ['1 – 2 — 3…', '1 - 2 - 3...'],
    ['łŁ đĐ œŒ', 'lL dD oeOE'],
    ['苹 €', '? ?'],
  ])(
    'replaces characters that code page 850 does not contain: %s',
    (desc, field) => {
      expect(makeQrLabel({ code: 'C001', desc })).toBe(
        `^XA^CI13^FDC001^FS^FO23,168^FH^FD${field}^XZ`,
      );
    },
  );
});
