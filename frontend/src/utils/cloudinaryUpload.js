const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function uploadImageToCloudinary(source, kind, api, filename = 'image.jpg') {
  const file =
    typeof source === 'string'
      ? await fetch(source).then((response) => response.blob())
      : source;

  if (!(file instanceof Blob) || !allowedTypes.has(file.type))
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  if (file.size > 12 * 1024 * 1024)
    throw new Error('Choose an image smaller than 12 MB.');

  const signed = await api('/uploads/signature', {
    method: 'POST',
    body: JSON.stringify({ kind }),
  });
  const formData = new FormData();
  formData.append('file', file, filename);
  formData.append('api_key', signed.apiKey);
  formData.append('timestamp', String(signed.timestamp));
  formData.append('folder', signed.folder);
  formData.append('allowed_formats', signed.allowedFormats);
  formData.append('signature', signed.signature);

  let response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/image/upload`,
      { method: 'POST', body: formData }
    );
  } catch {
    throw new Error('Could not reach Cloudinary. Check your connection and try again.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(result.error?.message || 'Cloudinary could not upload this image.');
  if (typeof result.secure_url !== 'string' || !result.secure_url.startsWith('https://'))
    throw new Error('Cloudinary did not return a secure image URL.');

  return result.secure_url;
}
