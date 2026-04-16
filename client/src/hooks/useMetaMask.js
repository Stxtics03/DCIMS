import { useState, useEffect, useCallback } from "react";
import { connectWallet, getWalletAddress, signMessage } from "../lib/ethersContract";
import { useAuthStore } from "../store/authStore";

export function useMetaMask() {
  const [address,   setAddress]   = useState(null);
  const [connected, setConnected] = useState(false);
  const [network,   setNetwork]   = useState(null);
  const [loading,   setLoading]   = useState(false);
  const updateWallet = useAuthStore((s) => s.updateWallet);

  // Check on mount if already connected
  useEffect(() => {
    getWalletAddress().then((addr) => {
      if (addr) { setAddress(addr); setConnected(true); }
    });

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", ([newAddr]) => {
        setAddress(newAddr || null);
        setConnected(!!newAddr);
      });
      window.ethereum.on("chainChanged", () => window.location.reload());
    }

    return () => {
      if (window.ethereum?.removeAllListeners) {
        window.ethereum.removeAllListeners("accountsChanged");
      }
    };
  }, []);

  const connect = useCallback(async () => {
    setLoading(true);
    try {
      const addr = await connectWallet();
      setAddress(addr);
      setConnected(true);
      updateWallet(addr);
      return addr;
    } catch (err) {
      console.error("MetaMask connect error:", err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [updateWallet]);

  /**
   * Sign a deterministic message for key derivation.
   * @param {string} message - Context string (e.g., "dcims-node-1-v3")
   */
  const sign = useCallback(async (message) => {
    if (!connected) await connect();
    return signMessage(message);
  }, [connected, connect]);

  return { address, connected, network, loading, connect, sign };
}
