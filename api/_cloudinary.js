import { createHash } from 'node:crypto';

/**
 * Mengambil kredensial Cloudinary Admin/Upload API dari environment server.
 * Kredensial rahasia (API Key & Secret) wajib hanya dibaca di sisi server.
 */
export function getCloudinaryConfig() {
  const cloudName = (
    process.env.CLOUDINARY_CLOUD_NAME ||
    process.env.VITE_CLOUDINARY_CLOUD_NAME ||
    ''
  ).trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const folder = (
    process.env.CLOUDINARY_FOLDER ||
    process.env.VITE_CLOUDINARY_FOLDER ||
    ''
  )
    .trim()
    .replace(/^\/+|\/+$/g, '');

  return {
    cloudName,
    apiKey,
    apiSecret,
    folder,
    hasKeys: Boolean(apiKey && apiSecret),
  };
}

/**
 * Mengekstrak target aset Cloudinary (`cloudName`, `urlCloudName`, `resourceType`, `publicId`).
 */
export function resolveCloudinaryAssetInfo(message, fallbackCloudName = '') {
  const url = (message?.file_url || '').trim();
  let urlCloudName = '';
  let urlResourceType = '';
  let urlPublicId = '';

  if (url && url.includes('cloudinary.com/')) {
    const cloudMatch = url.match(/res\.cloudinary\.com\/([^/]+)\/(?:(image|video|raw)\/)?/i);
    if (cloudMatch?.[1]) {
      urlCloudName = decodeURIComponent(cloudMatch[1]).trim();
    }
    if (cloudMatch?.[2]) {
      urlResourceType = cloudMatch[2].toLowerCase();
    }

    const uploadMatch = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\?.*)?$/);
    if (uploadMatch?.[1]) {
      const decoded = decodeURIComponent(uploadMatch[1]);
      const effectiveType = urlResourceType || (message?.message_type === 'text' ? 'raw' : 'video');
      urlPublicId = effectiveType === 'raw' ? decoded : decoded.replace(/\.[a-zA-Z0-9]+$/, '');
    }
  }

  return {
    cloudName: urlCloudName || fallbackCloudName,
    urlCloudName,
    resourceType: urlResourceType || (message?.message_type === 'text' ? 'raw' : 'video'),
    publicId: (message?.cloudinary_public_id || '').trim() || urlPublicId,
  };
}

async function callCloudinaryDestroy({ cloudName, apiKey, apiSecret, publicId, resourceType }) {
  const timestamp = Math.floor(Date.now() / 1000);
  // Parameter tanda tangan Cloudinary Destroy API wajib diurutkan secara alfabetis
  const toSign = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  const body = new URLSearchParams({
    public_id: publicId,
    invalidate: 'true',
    timestamp: String(timestamp),
    api_key: apiKey,
    signature,
  });

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/destroy`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.error) {
    const rawErr = data?.error?.message || `HTTP ${response.status}`;
    // Cloudinary mengembalikan "Invalid cloud_name" apabila API Key berasal dari akun Cloud Name yang berbeda
    if (/invalid cloud_name|invalid signature|unknown api_key|api key/i.test(rawErr)) {
      const authErr = new Error(
        `CLOUDINARY_API_KEY dan CLOUDINARY_API_SECRET di .env tidak cocok dengan akun Cloudinary "${cloudName}". Pastikan Cloud Name, API Key, dan API Secret berasal dari akun Cloudinary yang sama.`
      );
      authErr.code = 'CLOUDINARY_ACCOUNT_MISMATCH';
      throw authErr;
    }
    throw new Error(`Gagal menghapus berkas di Cloudinary: ${rawErr}`);
  }

  return data?.result || 'unknown';
}

export async function deleteMessageFromCloudinary(message) {
  const config = getCloudinaryConfig();
  const { cloudName, urlCloudName, resourceType, publicId } = resolveCloudinaryAssetInfo(
    message,
    config.cloudName
  );

  if (!publicId) {
    return { skipped: true, result: 'no_public_id' };
  }

  if (!config.hasKeys || !cloudName) {
    const err = new Error(
      'Konfigurasi CLOUDINARY_API_KEY dan CLOUDINARY_API_SECRET belum diatur di server (.env / Vercel).'
    );
    err.code = 'NO_CLOUDINARY_KEYS';
    throw err;
  }

  // Jika pesan lama diunggah ke akun Cloudinary terdahulu yang berbeda dari konfigurasi .env aktif,
  // API Key akun baru tidak memiliki izin ke akun lama tersebut sehingga penghapusan cukup dilanjutkan di database.
  const isLegacyDifferentCloud =
    Boolean(urlCloudName && config.cloudName) &&
    urlCloudName.toLowerCase() !== config.cloudName.toLowerCase();

  try {
    let result = await callCloudinaryDestroy({
      cloudName,
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      publicId,
      resourceType,
    });

    if (result === 'not found' && resourceType === 'raw') {
      const altPublicId = publicId.endsWith('.txt') ? publicId.slice(0, -4) : `${publicId}.txt`;
      result = await callCloudinaryDestroy({
        cloudName,
        apiKey: config.apiKey,
        apiSecret: config.apiSecret,
        publicId: altPublicId,
        resourceType,
      });
    } else if (result === 'not found' && resourceType === 'video' && /\.[a-zA-Z0-9]+$/.test(publicId)) {
      result = await callCloudinaryDestroy({
        cloudName,
        apiKey: config.apiKey,
        apiSecret: config.apiSecret,
        publicId: publicId.replace(/\.[a-zA-Z0-9]+$/, ''),
        resourceType,
      });
    }

    return { skipped: false, result };
  } catch (err) {
    if (isLegacyDifferentCloud && err?.code === 'CLOUDINARY_ACCOUNT_MISMATCH') {
      return { skipped: true, result: 'legacy_different_cloud' };
    }
    throw err;
  }
}

export async function deleteMessagesBatchFromCloudinary(messages) {
  const config = getCloudinaryConfig();
  const targets = (messages || []).filter(
    (m) => Boolean(resolveCloudinaryAssetInfo(m, config.cloudName).publicId)
  );
  if (targets.length === 0) return { deleted: 0 };

  if (!config.hasKeys) {
    const err = new Error(
      'Konfigurasi CLOUDINARY_API_KEY dan CLOUDINARY_API_SECRET belum diatur di server (.env / Vercel).'
    );
    err.code = 'NO_CLOUDINARY_KEYS';
    throw err;
  }

  // Batasi konkurensi per batch agar tidak melampaui rate-limit Cloudinary API
  const BATCH_SIZE = 5;
  let deleted = 0;
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    const chunk = targets.slice(i, i + BATCH_SIZE);
    await Promise.all(
      chunk.map(async (msg) => {
        await deleteMessageFromCloudinary(msg);
        deleted += 1;
      })
    );
  }

  return { deleted };
}
