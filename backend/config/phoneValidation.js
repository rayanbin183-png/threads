function validatePhoneForCountry(phone, country) {
  const value = String(phone || '').trim();
  if (!/^[+\d\s().-]+$/.test(value))
    return 'Enter a valid phone number using digits only; letters are not allowed.';
  let digits = value.replace(/\D/g, '');
  if (/^(india|in)$/i.test(String(country || '').trim())) {
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (!/^[6-9]\d{9}$/.test(digits))
      return 'Enter a valid Indian mobile number: 10 digits starting with 6–9. +91 is optional.';
    return '';
  }
  if (digits.length < 7 || digits.length > 15)
    return 'Enter a valid phone number with 7 to 15 digits.';
  return '';
}

module.exports = { validatePhoneForCountry };
