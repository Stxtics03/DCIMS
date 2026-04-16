const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

// Load ABI from deploy output
const abiPath = path.join(__dirname, "../lib/DCIMSContract.abi.json");
let abi;
try {
  abi = JSON.parse(fs.readFileSync(abiPath, "utf8"));
} catch {
  // ABI not yet deployed — will fail at runtime with clear message
  abi = null;
}

function getContract() {
  if (!abi) {
    throw new Error(
      "DCIMSContract ABI not found. Run: cd blockchain && npm run deploy:local"
    );
  }
  const provider = new ethers.JsonRpcProvider(
    process.env.ETH_RPC_URL || "http://127.0.0.1:8545"
  );
  const wallet = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);
  const contractAddress = process.env.CONTRACT_ADDRESS;

  if (!contractAddress) {
    throw new Error("CONTRACT_ADDRESS env var not set. Deploy the contract first.");
  }

  return new ethers.Contract(contractAddress, abi, wallet);
}

/**
 * Register a new SLA on-chain.
 * @returns {{ txHash: string }}
 */
async function registerSLA(slaId, nodeId, uptimePct, penaltyWei, endDateTs) {
  const contract = getContract();
  const tx = await contract.registerSLA(
    BigInt(slaId),
    BigInt(nodeId),
    uptimePct,
    BigInt(penaltyWei),
    BigInt(endDateTs)
  );
  const receipt = await tx.wait();
  return { txHash: receipt.hash };
}

/**
 * Record an SLA breach on-chain.
 * @returns {{ txHash: string, blockNumber: number }}
 */
async function recordBreach(slaId, actualUptimePct, durationMin) {
  const contract = getContract();
  const tx = await contract.recordBreach(
    BigInt(slaId),
    actualUptimePct,
    durationMin
  );
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

/**
 * Terminate an SLA on-chain.
 * @returns {{ txHash: string }}
 */
async function terminateSLA(slaId) {
  const contract = getContract();
  const tx = await contract.terminateSLA(BigInt(slaId));
  const receipt = await tx.wait();
  return { txHash: receipt.hash };
}

/**
 * Get breach count from chain (public read, no wallet needed).
 */
async function getSLABreachCount(slaId) {
  const provider = new ethers.JsonRpcProvider(
    process.env.ETH_RPC_URL || "http://127.0.0.1:8545"
  );
  const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, abi, provider);
  return Number(await contract.getSLABreachCount(BigInt(slaId)));
}

module.exports = { registerSLA, recordBreach, terminateSLA, getSLABreachCount };
