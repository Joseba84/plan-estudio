import { normalizeState } from './logic.js';

/* ---------- Código de enlaces para compartir planes ---------- */

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error('Enlace de plan inválido');
  }
  const base64 =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function deflateBytes(bytes) {
  if (typeof CompressionStream !== 'function') return null;
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// A short link can inflate to megabytes, so decompression stops past this size.
const MAX_SHARE_JSON_BYTES = 256 * 1024;
// Longest #plan= payload accepted when opening a link.
const MAX_SHARE_PAYLOAD_CHARS = 50000;

export class SharePayloadTooLargeError extends Error {
  constructor(message = 'El plan compartido es demasiado grande para abrirlo') {
    super(message);
    this.name = 'SharePayloadTooLargeError';
  }
}

async function inflateBytes(bytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('Este navegador no puede abrir planes comprimidos');
  }
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
    .getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_SHARE_JSON_BYTES) {
      reader.cancel().catch(() => {});
      throw new SharePayloadTooLargeError();
    }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

export async function encodeSharePayload(profileName, planState) {
  const normalized = normalizeState(planState);
  const data = {
    v: 1,
    name: normalizeProfileNameForShare(profileName),
    plan: normalized,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  // Never hand out a link that decodeSharePayload would reject.
  const tooLarge = () =>
    new SharePayloadTooLargeError('El plan es demasiado grande para compartirlo por enlace');
  if (bytes.length > MAX_SHARE_JSON_BYTES) throw tooLarge();
  let payload = null;
  try {
    const compressed = await deflateBytes(bytes);
    if (compressed && compressed.length < bytes.length) {
      payload = `z.${bytesToBase64Url(compressed)}`;
    }
  } catch {
    // Si el navegador no comprime, se usa el formato sin comprimir.
  }
  payload ??= `u.${bytesToBase64Url(bytes)}`;
  if (payload.length > MAX_SHARE_PAYLOAD_CHARS) throw tooLarge();
  return payload;
}

function normalizeProfileNameForShare(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
}

export async function decodeSharePayload(payload) {
  if (typeof payload !== 'string' || payload.length === 0 || payload.length > MAX_SHARE_PAYLOAD_CHARS) {
    throw new Error('Enlace de plan inválido');
  }
  const dotIndex = payload.indexOf('.');
  if (dotIndex <= 0) throw new Error('Enlace de plan inválido');
  const mode = payload.slice(0, dotIndex);
  const encoded = payload.slice(dotIndex + 1);
  if (!encoded) throw new Error('Enlace de plan inválido');

  let bytes = base64UrlToBytes(encoded);
  if (mode === 'z') bytes = await inflateBytes(bytes);
  else if (mode !== 'u') throw new Error('Formato de plan no soportado');

  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('Enlace de plan inválido');
  }
  if (
    !parsed ||
    parsed.v !== 1 ||
    !parsed.plan ||
    typeof parsed.plan !== 'object' ||
    !Array.isArray(parsed.plan.blocks)
  ) {
    throw new Error('Enlace de plan inválido');
  }

  return {
    profileName: normalizeProfileNameForShare(parsed.name) || 'Plan compartido',
    state: normalizeState(parsed.plan),
  };
}
