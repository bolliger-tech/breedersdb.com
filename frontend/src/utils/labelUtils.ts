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
  return getQrTemplate()?.replaceAll('{code}', code).replaceAll('{desc}', desc);
}

export function hasQrTemplate() {
  return !!getQrTemplate();
}
