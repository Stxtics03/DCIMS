import { useEffect, useState } from "react";
import { configsApi } from "../lib/oracleApi";
import { useMetaMask } from "../hooks/useMetaMask";
import { showToast } from "../components/alerts/AlertToast";
import {
  deriveKeyFromSignature, encryptFile, decryptFile,
  sha256Hex, packEncryptedBlob, unpackEncryptedBlob,
  downloadFile,
} from "../utils/crypto";
import { useAuthStore } from "../store/authStore";
import { formatDate, formatBytes, truncateHash, timeAgo } from "../utils/format";
import {
  FileCode, Upload, Download, GitCompare, Shield, AlertTriangle, X, Plus,
} from "lucide-react";

export function ConfigSnapshots() {
  const { isEngineer } = useAuthStore();
  const { sign, connected, connect } = useMetaMask();

  const [nodeId, setNodeId]     = useState("");
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading]   = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  const load = async () => {
    if (!nodeId) return;
    setLoading(true);
    try {
      const res = await configsApi.list(nodeId);
      setSnapshots(res?.data || []);
    } catch (e) {
      showToast(e.message, "CRITICAL");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (nodeId) load(); }, [nodeId]);

  const handleDecrypt = async (snapshot) => {
    try {
      if (!connected) await connect();

      const version = snapshot.VERSION ?? snapshot.version;
      const cid     = snapshot.IPFS_CID ?? snapshot.ipfs_cid;
      const ivHex   = snapshot.IV_HEX ?? snapshot.iv_hex ?? "0".repeat(24);

      showToast("Requesting MetaMask signature to derive decryption key...", "INFO", 3000);

      // Derive key from wallet signature (key never stored)
      const message   = `DCIMS decrypt node-${nodeId} version-${version}`;
      const signature = await sign(message);
      const key       = await deriveKeyFromSignature(signature, `dcims-node-${nodeId}-v${version}`);

      showToast("Downloading encrypted blob from IPFS...", "INFO", 3000);

      // Fetch encrypted blob via server proxy
      const blobRes = await configsApi.getBlob(cid);
      const { ivHex: unpackedIv, ciphertext } = unpackEncryptedBlob(new Uint8Array(blobRes));

      showToast("Decrypting...", "INFO", 2000);

      const plaintext = await decryptFile(ciphertext, key, unpackedIv || ivHex);

      downloadFile(plaintext, `node-${nodeId}-config-v${version}.json`);
      showToast("Config decrypted and downloaded successfully", "SUCCESS");
    } catch (err) {
      showToast(`Decryption failed: ${err.message}`, "CRITICAL", 0);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Node ID selector */}
      <div className="card p-4 flex items-center gap-4">
        <div className="flex-1 flex items-center gap-3">
          <label className="text-sm text-slate-400 whitespace-nowrap">Node ID:</label>
          <input
            id="config-node-id"
            type="number"
            className="input w-32"
            placeholder="e.g. 1"
            value={nodeId}
            onChange={(e) => setNodeId(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
          />
          <button onClick={load} className="btn-secondary btn-sm">Load Snapshots</button>
        </div>
        {isEngineer() && nodeId && (
          <button
            id="btn-upload-config"
            onClick={() => setShowUpload(true)}
            className="btn-primary btn-sm"
          >
            <Upload size={14} /> Upload Config
          </button>
        )}
      </div>

      {/* Snapshot timeline */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className="card p-4 animate-pulse h-20">
              <div className="h-4 bg-slate-700 rounded w-1/4" />
            </div>
          ))}
        </div>
      ) : snapshots.length === 0 && nodeId ? (
        <div className="card p-12 text-center text-slate-500">
          <FileCode size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No config snapshots for node {nodeId}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {snapshots.map((snap, idx) => {
            const version  = snap.VERSION ?? snap.version;
            const cid      = snap.IPFS_CID ?? snap.ipfs_cid;
            const hash     = snap.PLAINTEXT_HASH ?? snap.plaintext_hash;
            const size     = snap.FILE_SIZE_BYTES ?? snap.file_size_bytes;
            const uploadedAt = snap.UPLOADED_AT ?? snap.uploaded_at;
            const notes    = snap.NOTES ?? snap.notes;
            const uploader = snap.UPLOADED_BY_NAME ?? snap.uploaded_by_name;
            const drifted  = snap.CONFIG_DRIFTED ?? snap.config_drifted;

            return (
              <div key={`${version}-${idx}`} className={`card p-4 flex items-start gap-4 ${drifted ? "border-amber-700/30" : ""}`}>
                {/* Version badge */}
                <div className="w-10 h-10 rounded-xl bg-blue-900/30 border border-blue-800/30 flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-blue-400">v{version}</span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-sm font-medium text-slate-200 font-mono">{truncateHash(cid, 10)}</span>
                    {drifted && (
                      <span className="badge bg-amber-900/40 text-amber-300 border-amber-700/30">
                        <GitCompare size={10} /> Config Drifted
                      </span>
                    )}
                    {!drifted && idx > 0 && (
                      <span className="badge bg-green-900/40 text-green-300 border-green-700/30">
                        <Shield size={10} /> Unchanged
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span>{formatBytes(size)}</span>
                    <span>·</span>
                    <span>SHA-256: {truncateHash(hash, 8)}</span>
                    <span>·</span>
                    <span>{uploader}</span>
                    <span>·</span>
                    <span>{timeAgo(uploadedAt)}</span>
                  </div>
                  {notes && <p className="text-xs text-slate-400 mt-1 italic">"{notes}"</p>}
                </div>

                <button
                  onClick={() => handleDecrypt(snap)}
                  className="btn-secondary btn-sm shrink-0"
                  title="Download and decrypt"
                >
                  <Download size={13} /> Decrypt
                </button>
              </div>
            );
          })}
        </div>
      )}

      {showUpload && (
        <UploadConfigModal
          nodeId={nodeId}
          sign={sign}
          connected={connected}
          connect={connect}
          onClose={() => setShowUpload(false)}
          onSuccess={() => { setShowUpload(false); load(); }}
        />
      )}
    </div>
  );
}

function UploadConfigModal({ nodeId, sign, connected, connect, onClose, onSuccess }) {
  const [file, setFile]           = useState(null);
  const [notes, setNotes]         = useState("");
  const [step, setStep]           = useState("select"); // select | encrypting | uploading | done
  const [progress, setProgress]   = useState("");

  const handleUpload = async () => {
    if (!file || !nodeId) return;

    try {
      if (!connected) await connect();
      setStep("encrypting");

      const fileBuffer = await file.arrayBuffer();

      // Get next version for salt
      const version = Date.now();

      setProgress("Requesting MetaMask signature...");
      const message   = `DCIMS encrypt node-${nodeId} version-${version}`;
      const signature = await sign(message);

      setProgress("Deriving AES-256-GCM key from signature...");
      const key = await deriveKeyFromSignature(signature, `dcims-node-${nodeId}-v${version}`);

      setProgress("Computing SHA-256 of plaintext...");
      const plaintextHash = await sha256Hex(fileBuffer);

      setProgress("Encrypting with AES-256-GCM...");
      const { iv, ciphertext } = await encryptFile(fileBuffer, key);

      setProgress("Packing encrypted blob...");
      const packed = packEncryptedBlob(iv, ciphertext);

      setStep("uploading");
      setProgress("Pinning encrypted blob to IPFS...");

      const formData = new FormData();
      formData.append("encryptedBlob", new Blob([packed]), `node-${nodeId}-config.enc`);
      formData.append("node_id", nodeId);
      formData.append("plaintext_hash", plaintextHash);
      formData.append("notes", notes);

      await configsApi.upload(formData);

      setStep("done");
      showToast("Config snapshot uploaded and pinned to IPFS", "SUCCESS");
      setTimeout(onSuccess, 1200);
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, "CRITICAL");
      setStep("select");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 glass z-50 flex items-center justify-center p-4">
      <div className="bg-surface-800 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FileCode size={16} className="text-blue-400" />
            Upload Config Snapshot
          </h2>
          <button onClick={onClose}><X size={18} className="text-slate-500" /></button>
        </div>

        {step === "select" ? (
          <div className="p-6 space-y-4">
            <div className="bg-blue-900/20 border border-blue-800/30 rounded-xl p-3 text-xs text-blue-300 flex gap-2">
              <Shield size={13} className="shrink-0 mt-0.5" />
              <span>Config is encrypted client-side with AES-256-GCM before upload. The key is derived from your MetaMask signature — it is never stored or transmitted.</span>
            </div>
            <div>
              <label className="label">Config File (JSON/YAML)</label>
              <input
                type="file"
                accept=".json,.yaml,.yml,.conf,.txt"
                className="input"
                onChange={(e) => setFile(e.target.files[0])}
              />
              {file && <p className="text-xs text-slate-500 mt-1">{file.name} · {formatBytes(file.size)}</p>}
            </div>
            <div>
              <label className="label">Notes (optional)</label>
              <input className="input" placeholder="e.g. Updated nginx config for v2.1" value={notes} onChange={e => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={onClose} className="btn-secondary">Cancel</button>
              <button onClick={handleUpload} className="btn-primary" disabled={!file}>
                <Upload size={14} /> Encrypt & Upload
              </button>
            </div>
          </div>
        ) : step === "done" ? (
          <div className="p-12 text-center">
            <Shield size={36} className="mx-auto mb-3 text-green-400" />
            <p className="text-sm font-medium text-green-300">Upload complete!</p>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mx-auto mb-4" />
            <p className="text-sm text-slate-300">{progress}</p>
            <p className="text-xs text-slate-500 mt-1 capitalize">{step}...</p>
          </div>
        )}
      </div>
    </div>
  );
}
