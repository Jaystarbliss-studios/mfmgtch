import { auth } from './firebase';

export interface SignedUploadResult {
  publicId: string;
  secureUrl: string;
  folder: string;
  accessMode: 'public' | 'authenticated';
}

const LEGACY_LOCAL_IMAGE_MAP: Record<string, string> = {
  'mfm gtch choir 1.jpg': '/images/gtch-choir-ensemble.webp',
  'mfm gtch 1111.jpg': '/images/gtch-lead-guitar.webp',
  'mfm gtch 11.jpg': '/images/gtch-vocal-acoustic.webp',
  'mfm gtch 111.jpg': '/images/gtch-youth-guitarists.webp',
  'dr joseph olubukola.jpg': '/images/dr-joseph-olubukola.webp',
};

export function getOptimizedImageUrl(url: string, width = 1200): string {
  if (!url) return '';
  const trimmed = url.trim();

  // Normalize any legacy /images/ paths containing spaces (including existing Firestore records)
  if (trimmed.startsWith('/images/')) {
    let filePart = trimmed.slice('/images/'.length);
    try {
      filePart = decodeURIComponent(filePart);
    } catch {
      // Keep original filename part if malformed encoding
    }
    const mapped = LEGACY_LOCAL_IMAGE_MAP[filePart.toLowerCase()];
    if (mapped) return mapped;
    return trimmed;
  }

  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
    return trimmed.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`);
  }
  return trimmed;
}

export async function uploadImageViaSignedEndpoint(
  file: File,
  folder: string,
  accessMode: 'public' | 'authenticated' = 'public',
  sessionToken?: string | null
): Promise<SignedUploadResult> {
  const idToken = (await auth.currentUser?.getIdToken()) || sessionToken;
  if (!idToken) {
    throw new Error('Sign in as an authorised staff member before uploading media.');
  }

  const signResponse = await fetch('/api/cloudinary-sign', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ folder, accessMode }),
  });

  const signData = await signResponse.json();
  if (!signResponse.ok || !signData.configured) {
    throw new Error(
      signData.error ||
        'Cloudinary upload credentials are not configured on the server yet.'
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', String(signData.timestamp));
  formData.append('signature', signData.signature);
  formData.append('folder', signData.folder);
  if (accessMode === 'authenticated') {
    formData.append('type', 'authenticated');
  }

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok) {
    throw new Error(uploadData?.error?.message || 'Cloudinary upload failed.');
  }

  return {
    publicId: uploadData.public_id,
    secureUrl: uploadData.secure_url,
    folder: signData.folder,
    accessMode,
  };
}
