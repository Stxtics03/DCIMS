/**
 * AES-256-GCM encryption/decryption utilities using the WebCrypto API.
 *
 * Config snapshots are encrypted CLIENT-SIDE before being sent to the server.
 * The encryption key is derived from a MetaMask wallet signature —
 * it is never stored anywhere, only holds in memory during the session.
 *
 * Flow (encrypt):
 *   1. User clicks "Upload Config"
 *   2. MetaMask signs a deterministic message (node_id + version)
 *   3. Signature bytes → HKDF → AES-256-GCM key
 *   4. File encrypted with random IV
 *   5. { iv, ciphertext, authTag } uploaded to server → IPFS
 *
 * Flow (decrypt):
 *   1. User selects a snapshot version
 *   2. MetaMask signs same message → same key derived
 *   3. Download encrypted blob from IPFS via server proxy
 *   4. Decrypt client-side; AES-GCM auth tag validates integrity (AC-08)
 */

const ALGORITHM = "AES-GCM";
const KEY_LENGTH = 256;
const IV_LENGTH  = 12; // bytes (96 bits — GCM standard)

/**
 * Derive an AES-256-GCM key from a MetaMask signature.
 * Uses HKDF so the key is deterministic per (wallet, nodeId, version).
 *
 * @param {string} signature  - Hex signature from eth_sign / personal_sign
 * @param {string} salt       - Context salt (e.g., "dcims-node-1-v3")
 * @returns {CryptoKey}
 */
export async function deriveKeyFromSignature(signature, salt) {
  const sigBytes = hexToBytes(signature);

  // Import signature as raw key material
  const rawKey = await crypto.subtle.importKey(
    "raw",
    sigBytes,
    { name: "HKDF" },
    false,
    ["deriveKey"]
  );

  const saltBytes = new TextEncoder().encode(salt);

  // Derive AES-256-GCM key via HKDF-SHA256
  return crypto.subtle.deriveKey(
    {
      name:   "HKDF",
      hash:   "SHA-256",
      salt:   saltBytes,
      info:   new TextEncoder().encode("DCIMS config snapshot encryption"),
    },
    rawKey,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,  // not extractable — key never leaves the browser
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypt a file buffer with AES-256-GCM.
 *
 * @param {ArrayBuffer} plaintext - Raw file bytes
 * @param {CryptoKey}   key       - Derived AES-GCM key
 * @returns {{ iv: string, ciphertext: Uint8Array }}
 *   iv:         hex-encoded IV (stored in Oracle, safe to expose)
 *   ciphertext: encrypted bytes (last 16 bytes are the GCM auth tag)
 */
export async function encryptFile(plaintext, key) {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    plaintext
  );

  return {
    iv:         bytesToHex(iv),
    ciphertext: new Uint8Array(ciphertext),
  };
}

/**
 * Decrypt a ciphertext buffer with AES-256-GCM.
 * Throws a DOMException if the auth tag fails (AC-08 tamper detection).
 *
 * @param {ArrayBuffer|Uint8Array} ciphertext - Encrypted bytes
 * @param {CryptoKey}              key        - Derived AES-GCM key
 * @param {string}                 ivHex      - Hex IV stored in Oracle
 * @returns {ArrayBuffer} - Decrypted file bytes
 */
export async function decryptFile(ciphertext, key, ivHex) {
  const iv = hexToBytes(ivHex);

  try {
    return await crypto.subtle.decrypt(
      { name: ALGORITHM, iv },
      key,
      ciphertext
    );
  } catch (err) {
    // AES-GCM auth tag mismatch — blob was tampered with
    throw new Error(
      "Decryption failed: authentication tag mismatch. " +
      "The encrypted blob may have been tampered with. " +
      `(${err.message})`
    );
  }
}

/**
 * Compute SHA-256 hash of plaintext (for plaintext_hash column in Oracle).
 * @param {ArrayBuffer} data - Raw file bytes
 * @returns {string} - Lowercase hex hash
 */
export async function sha256Hex(data) {
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(hashBuffer));
}

/**
 * Pack { iv, ciphertext } into a single binary blob for IPFS upload.
 * Format: [4 bytes: iv length] [iv bytes] [ciphertext bytes]
 */
export function packEncryptedBlob(ivHex, ciphertext) {
  const iv = hexToBytes(ivHex);
  const ivLen = new Uint8Array(4);
  new DataView(ivLen.buffer).setUint32(0, iv.length, false);

  const total = new Uint8Array(4 + iv.length + ciphertext.length);
  total.set(ivLen, 0);
  total.set(iv, 4);
  total.set(ciphertext, 4 + iv.length);
  return total;
}

/**
 * Unpack a binary blob back into { ivHex, ciphertext }.
 */
export function unpackEncryptedBlob(blob) {
  const view = new DataView(blob.buffer || blob);
  const ivLen = view.getUint32(0, false);
  const iv = new Uint8Array(blob.buffer || blob, 4, ivLen);
  const ciphertext = new Uint8Array(blob.buffer || blob, 4 + ivLen);
  return { ivHex: bytesToHex(iv), ciphertext };
}

// ── Helpers ─────────────────────────────────────────────────────

function hexToBytes(hex) {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.substr(i * 2, 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Download a decrypted file to user's disk.
 */
export function downloadFile(plaintext, filename) {
  const blob = new Blob([plaintext]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
