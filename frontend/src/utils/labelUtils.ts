const qrTemplate = import.meta.env.VITE_LABEL_TEMPLATE_QR;

// the characters of the bytes 0x80 to 0xFF
const CODE_PAGE_850_UPPER_HALF =
  'ÇüéâäàåçêëèïîìÄÅ' +
  'ÉæÆôöòûùÿÖÜø£Ø×ƒ' +
  'áíóúñÑªº¿®¬½¼¡«»' +
  '░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐' +
  '└┴┬├─┼ãÃ╚╔╩╦╠═╬¤' +
  'ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀' +
  'ÓßÔÒõÕµþÞÚÛÙýÝ¯´' +
  '\u00AD±‗¾¶§÷¸°¨·¹³²■\u00A0';

// characters that code page 850 does not contain and that have no base letter
const ASCII_REPLACEMENTS: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  œ: 'oe',
  Œ: 'OE',
};

function getQrTemplate() {
  if (!qrTemplate) return;
  if (typeof qrTemplate !== 'string') {
    console.error('Invalid label template');
    return;
  }
  return qrTemplate;
}

export function makeQrLabel({ code, desc }: { code: string; desc: string }) {
  return (
    getQrTemplate()
      ?.replaceAll('{code}', code)
      // replacer function, because `$` is special in a replacement string
      .replaceAll('{desc}', () => escapeZplFieldData(desc))
  );
}

/**
 * Requires `^CI13` (code page 850) in the label template, and `^FH` (with the
 * default hex marker `_`) before the `^FD` of the field.
 */
function escapeZplFieldData(str: string) {
  return Array.from(str.normalize('NFC'), escapeZplCharacter).join('');
}

function escapeZplCharacter(char: string) {
  if ('^~_'.includes(char)) return toZplHex(char.charCodeAt(0));
  if (char <= '\x7F') return char;

  const index = CODE_PAGE_850_UPPER_HALF.indexOf(char);
  if (index !== -1) return toZplHex(0x80 + index);

  // print the letter without its diacritic, e.g. `c` for `č`
  const baseChar = char.normalize('NFD').charAt(0);
  if (/[a-z]/i.test(baseChar)) return baseChar;

  return ASCII_REPLACEMENTS[char] ?? '?';
}

function toZplHex(byte: number) {
  return '_' + byte.toString(16).toUpperCase();
}

export function makeQrLabelOrThrow(
  code: string | null | undefined,
  desc: string | null | undefined,
) {
  if (!code || !desc) {
    throw new Error('Failed to fetch label data');
  }
  const label = makeQrLabel({ code, desc });
  if (!label) {
    throw new Error('Failed to make label');
  }
  return label;
}

export function hasQrTemplate() {
  return !!getQrTemplate();
}
