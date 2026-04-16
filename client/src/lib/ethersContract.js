import { ethers } from "ethers";

let contractInstance = null;
let providerInstance = null;

/**
 * Get a read-only provider (no wallet required)
 */
export function getProvider() {
  if (!providerInstance) {
    providerInstance = new ethers.BrowserProvider(window.ethereum);
  }
  return providerInstance;
}

/**
 * Get contract instance with signer (requires MetaMask connected).
 * @param {object} abi - Contract ABI
 * @param {string} address - Contract address
 * @param {boolean} withSigner - If true, attach the user's wallet signer
 */
export async function getContract(abi, address, withSigner = false) {
  const provider = getProvider();
  if (withSigner) {
    const signer = await provider.getSigner();
    return new ethers.Contract(address, abi, signer);
  }
  return new ethers.Contract(address, abi, provider);
}

/**
 * Request MetaMask connection and return the connected address.
 */
export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("MetaMask not installed. Please install the MetaMask browser extension.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  return accounts[0];
}

/**
 * Get current connected wallet address (if any).
 */
export async function getWalletAddress() {
  if (!window.ethereum) return null;
  const accounts = await window.ethereum.request({ method: "eth_accounts" });
  return accounts[0] || null;
}

/**
 * Sign a message with MetaMask (used for key derivation for config decryption).
 * @param {string} message - Message to sign
 * @returns {string} - Hex signature
 */
export async function signMessage(message) {
  const provider = getProvider();
  const signer = await provider.getSigner();
  return signer.signMessage(message);
}

/**
 * Get past contract events (SLABreached, SLARegistered, etc.)
 * @param {object} contract - ethers.Contract instance
 * @param {string} eventName - Event name
 * @param {object} filter - Optional filter params
 * @returns {Array} - Event array
 */
export async function getContractEvents(contract, eventName, filter = {}, fromBlock = 0) {
  try {
    const events = await contract.queryFilter(
      contract.filters[eventName]?.(...Object.values(filter)) || eventName,
      fromBlock,
      "latest"
    );
    return events.map((e) => ({
      ...e.args,
      txHash:      e.transactionHash,
      blockNumber: e.blockNumber,
    }));
  } catch (err) {
    console.error(`Failed to fetch ${eventName} events:`, err);
    return [];
  }
}

/**
 * Format wei to ETH string with 4 decimal places.
 */
export function weiToEth(wei) {
  return parseFloat(ethers.formatEther(BigInt(wei))).toFixed(4);
}

/**
 * Estimate gas for a transaction and format as Gwei.
 */
export async function estimateGas(txPromise) {
  const provider = getProvider();
  const gasPrice = (await provider.getFeeData()).gasPrice;
  return { gasPrice: ethers.formatUnits(gasPrice, "gwei") };
}
