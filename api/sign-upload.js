import { createHash } from 'node:crypto';
import { getCloudinaryConfig } from './_cloudinary.js';

const SAFE_PUBLIC_ID_RE = /^[a-zA-Z0-9_-]{3,120}$/;

/**
 * Menghasilkan tanda tangan upload sementara (signed upload) ke Cloudinary.
 * Mendukung penempatan otomatis ke dalam `asset_folder` apabila `CLOUDINARY_FOLDER`
 * dikonfigurasi pada environment server, serta mengunci `overwrite=false`.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { publicId } = req.body || {};
  if (!publicId || !SAFE_PUBLIC_ID_RE.test(String(publicId))) {
    return res.status(400).json({ error: 'Format publicId tidak valid.' });
  }

  const config = getCloudinaryConfig();
  if (!config.hasKeys || !config.cloudName) {
    return res.status(200).json({ signed: false });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = {
    overwrite: 'false',
    public_id: String(publicId),
    timestamp: String(timestamp),
  };

  if (config.folder) {
    paramsToSign.asset_folder = config.folder;
  }

  // Parameter tanda tangan Cloudinary wajib diurutkan berdasarkan nama kunci secara alfabetis
  const serializedParams = Object.keys(paramsToSign)
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join('&');

  const signature = createHash('sha1')
    .update(`${serializedParams}${config.apiSecret}`)
    .digest('hex');

  return res.status(200).json({
    signed: true,
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    signature,
    assetFolder: config.folder || '',
  });
}
