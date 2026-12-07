function validatePostalCode(postalCode, country) {
  const code = String(postalCode || '').trim();
  if (code.length < 3 || code.length > 12 || !/^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(code))
    return 'Enter a valid postal code.';
  const compact = code.replace(/[ -]/g, '');
  if (/^([0-9])\1+$/.test(compact))
    return 'Enter a valid postal code; repeated digits are not valid.';
  if (/^(india|in)$/i.test(String(country || '').trim()) && !/^[1-9]\d{5}$/.test(code))
    return 'Enter a valid 6-digit Indian PIN code.';
  return '';
}

async function lookupIndianPinCode(postalCode) {
  const code = String(postalCode || '').trim();
  if (!/^[1-9]\d{5}$/.test(code)) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${code}`, { signal: controller.signal });
    if (!response.ok) throw Object.assign(new Error('PIN code lookup is temporarily unavailable. Please try again.'), { status: 503 });
    const payload = await response.json();
    const result = Array.isArray(payload) ? payload[0] : null;
    if (result?.Status !== 'Success' || !Array.isArray(result.PostOffice)) return [];
    const unique = new Map();
    for (const office of result.PostOffice) {
      const location = {
        city: String(office.District || '').trim(),
        state: String(office.State || '').trim(),
        country: String(office.Country || '').trim(),
      };
      if (location.city && location.state && /^india$/i.test(location.country))
        unique.set(`${location.city.toLowerCase()}|${location.state.toLowerCase()}`, location);
    }
    return [...unique.values()];
  } catch (error) {
    if (error.status) throw error;
    throw Object.assign(new Error('PIN code lookup is temporarily unavailable. Please try again.'), { status: 503 });
  } finally {
    clearTimeout(timeout);
  }
}

async function validatePostalAddress(address) {
  const basicError = validatePostalCode(address.postalCode, address.country);
  if (basicError) return basicError;
  if (!/^(india|in)$/i.test(String(address.country || '').trim())) return '';
  const locations = await lookupIndianPinCode(address.postalCode);
  if (!locations.length) return 'We could not find this Indian PIN code. Check the 6 digits and try again.';
  const match = locations.some((location) =>
    location.city.toLowerCase() === String(address.city || '').trim().toLowerCase() &&
    location.state.toLowerCase() === String(address.state || '').trim().toLowerCase() &&
    /^(india|in)$/i.test(String(address.country || '').trim())
  );
  return match ? '' : 'City/district, state, and country must match the selected PIN code.';
}

module.exports = { validatePostalCode, lookupIndianPinCode, validatePostalAddress };
