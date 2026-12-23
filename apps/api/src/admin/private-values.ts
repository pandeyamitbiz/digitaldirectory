/** Enough to recognise a number in a conversation, not enough to call it. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `•••••${digits.slice(-3)}`;
}
