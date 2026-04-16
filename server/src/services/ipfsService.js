const axios = require("axios");
const FormData = require("form-data");

const PINATA_API_URL = "https://api.pinata.cloud";

function getPinataHeaders() {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) throw new Error("PINATA_JWT environment variable not set");
  return {
    Authorization: `Bearer ${jwt}`,
    "Content-Type": "application/json",
  };
}

/**
 * Pin an encrypted blob Buffer to IPFS via Pinata.
 *
 * @param {Buffer} buffer       - Encrypted file buffer (AES-256-GCM output)
 * @param {string} filename     - Display name for the pin
 * @returns {string}            - IPFS Content Identifier (CID)
 */
async function pinEncryptedBlob(buffer, filename) {
  const form = new FormData();
  form.append("file", buffer, {
    filename,
    contentType: "application/octet-stream",
  });

  const metadata = JSON.stringify({
    name: filename,
    keyvalues: { system: "DCIMS", type: "encrypted-config" },
  });
  form.append("pinataMetadata", metadata);

  const options = JSON.stringify({ cidVersion: 1 });
  form.append("pinataOptions", options);

  const response = await axios.post(
    `${PINATA_API_URL}/pinning/pinFileToIPFS`,
    form,
    {
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${process.env.PINATA_JWT}`,
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    }
  );

  return response.data.IpfsHash; // CIDv1 string
}

/**
 * Retrieve an encrypted blob from IPFS via Pinata gateway.
 *
 * @param {string} cid  - IPFS Content Identifier
 * @returns {Buffer}    - Raw encrypted bytes
 */
async function getFromIPFS(cid) {
  // Use Pinata dedicated gateway if available, fallback to public gateway
  const gateway = process.env.PINATA_GATEWAY
    ? `https://${process.env.PINATA_GATEWAY}/ipfs/${cid}`
    : `https://gateway.pinata.cloud/ipfs/${cid}`;

  const response = await axios.get(gateway, {
    responseType: "arraybuffer",
    headers: { Authorization: `Bearer ${process.env.PINATA_JWT}` },
    timeout: 30000,
  });

  return Buffer.from(response.data);
}

/**
 * Check if a CID is still pinned.
 */
async function isPinned(cid) {
  try {
    const response = await axios.get(
      `${PINATA_API_URL}/data/pinList?hashContains=${cid}&status=pinned`,
      { headers: getPinataHeaders() }
    );
    return response.data.count > 0;
  } catch {
    return false;
  }
}

module.exports = { pinEncryptedBlob, getFromIPFS, isPinned };
