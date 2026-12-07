const { v2: cloudinary } = require('cloudinary');

function getCloudinaryCredentials() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

function isCloudinaryImageUrl(value) {
  const { cloudName } = getCloudinaryCredentials() || {};
  if (!cloudName || typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname === 'res.cloudinary.com' &&
      url.pathname.startsWith(`/${cloudName}/image/upload/`)
    );
  } catch {
    return false;
  }
}

function createUploadSignature(kind) {
  const credentials = getCloudinaryCredentials();
  if (!credentials) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = kind === 'product' ? 'product-images' : 'profile-images';
  const allowedFormats = 'jpg,png,webp';
  const paramsToSign = { allowed_formats: allowedFormats, folder, timestamp };

  cloudinary.config({
    cloud_name: credentials.cloudName,
    api_key: credentials.apiKey,
    api_secret: credentials.apiSecret,
    secure: true,
  });

  return {
    cloudName: credentials.cloudName,
    apiKey: credentials.apiKey,
    timestamp,
    folder,
    allowedFormats,
    signature: cloudinary.utils.api_sign_request(paramsToSign, credentials.apiSecret),
  };
}

module.exports = { createUploadSignature, isCloudinaryImageUrl };
