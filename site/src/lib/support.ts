import qrcode from 'qrcode-generator';

/** Where tips go. Leave one empty to hide it. The UPI ID and name are public: use an ID that isn't a phone number. */
export const SUPPORT = { upi: '', name: '', coffee: 'https://buymeacoffee.com/sukantsaumya' };

/** The link every UPI app opens. The amount is left to the person paying. */
export const upiLink = ({ upi, name } = SUPPORT) =>
  `upi://pay?pa=${encodeURIComponent(upi).replace('%40', '@')}&pn=${encodeURIComponent(name)}&tn=${encodeURIComponent('Aureus')}&cu=INR`;

/** A QR code as one SVG path, `size` squares wide with the blank border scanners need. */
export function qr(text: string): { size: number; path: string } {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  let path = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
  return { size: n + 8, path };
}
