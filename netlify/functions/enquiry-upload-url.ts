import crypto from 'node:crypto';
import { adminClient, clientIp, endpoint, hashKey, HttpError, json, rateLimit, readJson } from './_lib';

/** Allowed design-file types. No SVG: it can carry scripts that run when an admin opens it. */
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const MAX_BYTES = 10 * 1024 * 1024;   // the bucket enforces the same limit
const MAX_FILES = 5;

/**
 * Step 1 of attaching design files to a custom / bulk enquiry. Visitors cannot write to the bucket directly any more:
 * this hands out one signed upload URL per file (limited per visitor) and records each path. submit-enquiry accepts only
 * recorded paths, and housekeeping deletes files that were never attached to an enquiry.
 *
 * POST { files: [{ type, size }] } -> { uploads: [{ path, token }] }; the browser then calls uploadToSignedUrl(path, token, file).
 */
export const handler = endpoint({ name: 'enquiry-upload-url', methods: ['POST'], failMessage: 'Could not prepare the upload. Please try again, or send the files on WhatsApp.' }, async (event) => {
  const b = readJson(event);
  const files = Array.isArray(b.files) ? b.files : [];
  if (!files.length || files.length > MAX_FILES) throw new HttpError(400, `Attach between 1 and ${MAX_FILES} files.`);
  for (const f of files) {
    const size = Number(f?.size);
    if (!TYPES[f?.type] || !Number.isFinite(size) || size <= 0 || size > MAX_BYTES) throw new HttpError(400, 'Use JPG, PNG, WebP or PDF files under 10 MB.');
  }

  const db = adminClient();
  if (!(await rateLimit(db, `upload:ip:${hashKey(clientIp(event))}`, 10, 3600))) {
    throw new HttpError(429, 'Too many uploads from your connection. Please send the files on WhatsApp instead.');
  }

  const uploads: { path: string; token: string; content_type: string }[] = [];
  for (const f of files) {
    const path = `incoming/${crypto.randomUUID()}.${TYPES[f.type]}`;
    const { data, error } = await db.storage.from('enquiry-uploads').createSignedUploadUrl(path);
    if (error || !data) throw error || new Error('no signed upload url');
    uploads.push({ path, token: data.token, content_type: f.type });
  }
  const { error } = await db.from('enquiry_uploads').insert(uploads.map((u) => ({ path: u.path, content_type: u.content_type })));
  if (error) throw error;
  return json(200, { uploads: uploads.map(({ path, token }) => ({ path, token })) });
});
