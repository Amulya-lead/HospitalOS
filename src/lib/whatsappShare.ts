export function formatWhatsAppNumber(rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function openWhatsAppWithText(rawPhone: string | undefined, message: string): void {
  const waNumber = formatWhatsAppNumber(rawPhone);
  const url = waNumber
    ? `https://web.whatsapp.com/send?phone=${waNumber}&text=${encodeURIComponent(message)}`
    : `https://web.whatsapp.com/send?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
