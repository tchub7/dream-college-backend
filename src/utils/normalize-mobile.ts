export function normalizeIndianMobile(value: string): string {
  // Remove spaces, +, hyphens and other formatting characters.
  let mobile = value.replace(/\D/g, '');

  // Remove Indian country code.
  if (mobile.startsWith('91') && mobile.length === 12) {
    mobile = mobile.slice(2);
  }

  // Remove leading zero.
  if (mobile.startsWith('0') && mobile.length === 11) {
    mobile = mobile.slice(1);
  }

  return mobile;
}


normalizeIndianMobile("+91 98765 43210");
// 9876543210

normalizeIndianMobile("09876543210");
// 9876543210

normalizeIndianMobile("+91-9876543210");
// 9876543210