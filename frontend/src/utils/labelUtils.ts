const qrTemplate = import.meta.env.VITE_LABEL_TEMPLATE_QR;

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
 * Requires `^FH` (with the default hex marker `_`) before the `^FD` of the field.
 */
function escapeZplFieldData(str: string) {
  return str
    .replaceAll('_', '_5F') // first, because the other escapes contain `_`
    .replaceAll('^', '_5E')
    .replaceAll('~', '_7E');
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
