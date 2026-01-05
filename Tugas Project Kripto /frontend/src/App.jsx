import React, { useEffect, useRef, useState } from "react";
import { useToast } from "./components/Toaster.jsx";
import logo from "./assets/sb.png";


function PrettyBytes({ bytes = 0 }) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0, n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  const prec = n < 10 && i > 0 ? 2 : 0;
  return <>{n.toFixed(prec)} {units[i]}</>;
}

const IconUpload = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <path d="M12 3v12m0-12 4 4m-4-4-4 4M4 15v3a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconKey = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M20 10a4 4 0 1 0-7.46 2.12L5 19v2h2l2-2h2l2-2h2l1.54-1.54A4 4 0 0 0 20 10Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconShield = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M12 2 4.5 5v6c0 5.25 3.5 8.5 7.5 10 4-1.5 7.5-4.75 7.5-10V5L12 2Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconCopy = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path d="M9 9h9v12H9zM6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const MAX_CIPHERTEXT_COPY_BYTES = 4 * 1024 * 1024;
const MAX_PASTE_DECODE_BYTES = 8 * 1024 * 1024;

const isImageFile = (f) => {
  if (!f) return false;
  const byMime = f.type && f.type.startsWith("image/");
  const byExt = /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(f.name || "");
  return !!(byMime || byExt);
};
const isImageUrl = (url = "") => /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test((url || "").split("?")[0]);

export default function App() {
  const toast = useToast();
  const [tab, setTab] = useState("encrypt");
  const [decMode, setDecMode] = useState("file");
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [pass1, setPass1] = useState("");
  const [pass2, setPass2] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [blockSize, setBlockSize] = useState(1048576);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [cipherB64, setCipherB64] = useState("");
  const [cipherBytes, setCipherBytes] = useState(0);
  const [cipherLoading, setCipherLoading] = useState(false);
  const [cipherShown, setCipherShown] = useState(false);
  const [cipherInput, setCipherInput] = useState("");
  const [cipherInputBytesEst, setCipherInputBytesEst] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const fileRef = useRef();
  const estimateDecodedLen = (b64) => {
    const len = b64.length;
    if (!len) return 0;
    let padding = 0;
    if (b64.endsWith("==")) padding = 2;
    else if (b64.endsWith("=")) padding = 1;
    return Math.floor((len * 3) / 4) - padding;
  };

  const normalizeB64 = (s) => {
    let out = (s || "").trim();
    if (out.startsWith("data:")) {
      const idx = out.indexOf(",");
      if (idx !== -1) out = out.slice(idx + 1);
    }
    out = out.replace(/\s+/g, "");
    return out;
  };

  const base64ToUint8Array = (b64) => {
    const decodedLen = estimateDecodedLen(b64);
    const bytes = new Uint8Array(decodedLen);
    let offset = 0;
    const SLICE = 32768; // chars; harus kelipatan 4
    for (let i = 0; i < b64.length; i += SLICE) {
      let sliceLen = Math.min(SLICE, b64.length - i);
      sliceLen -= (sliceLen % 4);
      const chunk = b64.slice(i, i + sliceLen);
      if (!chunk) continue;
      const bin = atob(chunk);
      for (let j = 0; j < bin.length; j++) bytes[offset++] = bin.charCodeAt(j);
    }
    return bytes;
  };

  const arrayBufferToBase64 = (buf) => {
    const u8 = new Uint8Array(buf);
    const CH = 0x8000;
    let bin = "";
    for (let i = 0; i < u8.length; i += CH) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    }
    return btoa(bin);
  };

  // ==== handlers ====
  const onPick = (e) => {
    const f = e.target.files?.[0];
    if (f) { setFile(f); toast.info("File dipilih", f.name); }
  };
  const onDrop = (e) => {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) { setFile(f); toast.info("File dipilih", f.name); }
  };

  const resetAll = () => {
    setFile(null);
    setPass1(""); setPass2("");
    setUploadProgress(0); setResult(null); setBusy(false);
    setCipherB64(""); setCipherBytes(0); setCipherShown(false); setCipherLoading(false);
    setCipherInput(""); setCipherInputBytesEst(0); setDecMode("file");
    setPreviewUrl("");
    toast.info("Form direset");
  };

  const xhrSend = (endpoint, fileObj) => {
    setBusy(true); setUploadProgress(0); setResult(null);
    toast.info("Mengunggah...", "Mohon tunggu hingga 100%.");

    const fd = new FormData();
    fd.append("file", fileObj);
    fd.append("pass1", pass1);
    fd.append("pass2", pass2);
    if (endpoint.includes("encrypt")) fd.append("blockSize", String(blockSize));

    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint, true);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setUploadProgress(Math.round((e.loaded * 100) / e.total));
    };
    xhr.onreadystatechange = () => {
      if (xhr.readyState === 4) {
        setBusy(false);
        try {
          const json = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) {
            setResult(json);
            if (endpoint.includes("encrypt")) toast.success("Berhasil dienkripsi", "File siap diunduh.");
            else toast.success("Berhasil didekripsi", "File telah dipulihkan.");
          } else {
            toast.error("Gagal memproses", json?.error || "Terjadi kesalahan server.");
          }
        } catch {
          toast.error("Respon tidak valid", "Server mengembalikan format yang tidak dikenali.");
        }
      }
    };
    xhr.onerror = () => {
      setBusy(false);
      toast.error("Jaringan bermasalah", "Periksa koneksi internet kamu.");
    };
    xhr.send(fd);
  };

  const handleEncrypt = () => {
    if (!file) { toast.error("File belum dipilih", "Pilih file yang akan dienkripsi."); return; }
    if (!pass1 || !pass2) { toast.error("Kunci belum lengkap", "Isi pass1 dan pass2."); return; }
    xhrSend("/api/classic/encrypt", file);
    // reset ciphertext view
    setCipherB64(""); setCipherBytes(0); setCipherShown(false);
  };

  const fetchCipherAsBase64 = async (url) => {
    setCipherLoading(true);
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const sizeHeader = Number(resp.headers.get("content-length") || 0);
      if (sizeHeader && sizeHeader > MAX_CIPHERTEXT_COPY_BYTES) {
        throw new Error(`Ukuran > ${MAX_CIPHERTEXT_COPY_BYTES / (1024 * 1024)} MB (batas salin).`);
      }
      const buf = await resp.arrayBuffer();
      if (buf.byteLength > MAX_CIPHERTEXT_COPY_BYTES) {
        throw new Error(`Ukuran > ${MAX_CIPHERTEXT_COPY_BYTES / (1024 * 1024)} MB (batas salin).`);
      }
      const b64 = arrayBufferToBase64(buf);
      setCipherB64(b64);
      setCipherBytes(buf.byteLength);
      setCipherShown(true);
      await navigator.clipboard.writeText(b64);
      toast.success("Ciphertext disalin", "Format Base64.");
    } catch (err) {
      toast.error("Gagal mengambil ciphertext", String(err.message || err));
    } finally {
      setCipherLoading(false);
    }
  };

  const handleDecryptFile = () => {
    if (!file) { toast.error("File belum dipilih", "Pilih file .enc untuk didekripsi."); return; }
    if (!pass1 || !pass2) { toast.error("Kunci belum lengkap", "Isi pass1 dan pass2."); return; }
    xhrSend("/api/classic/decrypt", file);
  };

  const handleDecryptCipher = () => {
    if (!cipherInput.trim()) { toast.error("Ciphertext kosong", "Tempel Base64 terlebih dahulu."); return; }
    if (!pass1 || !pass2) { toast.error("Kunci belum lengkap", "Isi pass1 dan pass2."); return; }
    const raw = normalizeB64(cipherInput);
    if (!/^[A-Za-z0-9+/=]+$/.test(raw)) {
      toast.error("Format Base64 tidak valid", "Hanya A-Z a-z 0-9 + / ="); return;
    }
    const estBytes = estimateDecodedLen(raw);
    if (estBytes <= 0) { toast.error("Base64 tidak valid", "Ukuran decode tidak diketahui."); return; }
    if (estBytes > MAX_PASTE_DECODE_BYTES) {
      toast.error("Terlalu besar", `Batas paste ${MAX_PASTE_DECODE_BYTES / (1024 * 1024)} MB, sekarang ~${(estBytes / 1024 / 1024).toFixed(2)} MB.`);
      return;
    }
    try {
      const u8 = base64ToUint8Array(raw);
      const blob = new Blob([u8], { type: "application/octet-stream" });
      const pseudoFile = new File([blob], "cipher.enc", { type: "application/octet-stream" });
      xhrSend("/api/classic/decrypt", pseudoFile);
    } catch (e) {
      toast.error("Gagal decode Base64", String(e?.message || e));
    }
  };

  const handleDecrypt = () => {
    if (decMode === "file") handleDecryptFile();
    else handleDecryptCipher();
  };

  const resultTitle = tab === "encrypt" ? "Encrypted file (.enc)" : "Decrypted file";
  const resultHint = tab === "encrypt"
    ? "Hasil terenkripsi berekstensi .enc — aman dibagikan. Untuk membuka, gunakan tab Decrypt."
    : "File dipulihkan ke nama & ekstensi aslinya.";

  const onCipherInputChange = (val) => {
    setCipherInput(val);
    const raw = normalizeB64(val);
    setCipherInputBytesEst(estimateDecodedLen(raw));
  };

  useEffect(() => {
    if (tab === "encrypt" && isImageFile(file)) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => {
        URL.revokeObjectURL(url);
        setPreviewUrl("");
      };
    } else {
      setPreviewUrl("");
    }
  }, [file, tab]);

  return (
    <div className="app-bg">
      <header className="max-w-6xl mx-auto px-4 pt-10">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="h-16 w-16 rounded-2xl shadow-soft overflow-hidden bg-white"
              aria-label="Secure Bits"
            >
              <img
                src={logo}
                alt="Secure Bits Logo"
                className="h-full w-full object-contain p-2"
              />
            </div>


            <div>
              <h1 className="text-3xl font-bold" style={{ color: "var(--text)" }}>Secure Bit</h1>
              <div className="mt-1 text-xs inline-flex items-center gap-2 badge" title="Classic Super Encryption">
                <span className="inline-flex items-center">
                  <IconShield /> <span className="ml-1">Super Encryption</span>
                </span>
              </div>
            </div>
          </div>
          <span className="hidden sm:inline-flex badge">v1.0</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 card">
            <div className="flex gap-2 bg-[var(--accent-50)] p-1 rounded-xl w-full md:w-auto">
              <button
                onClick={() => { setTab("encrypt"); setResult(null); setCipherB64(""); setCipherShown(false); }}
                className={`btn ${tab === "encrypt" ? "text-white" : ""}`}
                style={{ background: tab === "encrypt" ? "var(--accent)" : "#fff", border: tab === "encrypt" ? "none" : "1px solid var(--line)" }}
              >
                Encrypt
              </button>
              <button
                onClick={() => { setTab("decrypt"); setResult(null); setCipherB64(""); setCipherShown(false); }}
                className={`btn ${tab === "decrypt" ? "text-white" : ""}`}
                style={{ background: tab === "decrypt" ? "var(--accent)" : "#fff", border: tab === "decrypt" ? "none" : "1px solid var(--line)" }}
              >
                Decrypt
              </button>
            </div>
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="label mb-2">
                  {tab === "decrypt" ? "Sumber" : "File"}
                </label>

                {tab === "decrypt" ? (
                  <>
                    <div className="flex gap-2 mb-3">
                      <button
                        className="btn"
                        style={{ background: decMode === "file" ? "var(--accent)" : "#fff", color: decMode === "file" ? "#fff" : "var(--text)", border: decMode === "file" ? "none" : "1px solid var(--line)" }}
                        onClick={() => setDecMode("file")}
                      >
                        From File
                      </button>
                      <button
                        className="btn"
                        style={{ background: decMode === "cipher" ? "var(--accent)" : "#fff", color: decMode === "cipher" ? "#fff" : "var(--text)", border: decMode === "cipher" ? "none" : "1px solid var(--line)" }}
                        onClick={() => setDecMode("cipher")}
                      >
                        From Ciphertext
                      </button>
                    </div>

                    {decMode === "file" ? (
                      <div
                        className={`dropzone ${dragging ? "ring-2 ring-blue-300" : ""}`}
                        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={onDrop}
                        onClick={() => fileRef.current?.click()}
                      >
                        {file ? (
                          <div className="flex items-start gap-3 text-left">
                            <div className="text-blue-600/80"><IconUpload /></div>
                            <div>
                              <div className="font-medium" style={{ color: "var(--text)" }}>{file.name}</div>
                              <div className="text-sm muted"><PrettyBytes bytes={file.size} /></div>
                              <div className="mt-3 badge">{file.type || "application/octet-stream"}</div>
                              <div className="mt-3">
                                <button type="button" className="text-sm underline muted" onClick={(e) => { e.stopPropagation(); setFile(null); toast.info("File dihapus"); }}>Hapus file</button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-2">
                            <div className="text-blue-600/80"><IconUpload /></div>
                            <div className="font-medium" style={{ color: "var(--text)" }}>Klik untuk pilih file .enc (atau drag & drop)</div>
                            <div className="text-xs muted mt-1 text-center">Cipher dari aplikasi ini berekstensi .enc</div>
                          </div>
                        )}
                        <input ref={fileRef} type="file" className="hidden" onChange={onPick} />
                      </div>
                    ) : (
                      <div>
                        <textarea
                          className="input"
                          style={{ height: 160, resize: "vertical", fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace' }}
                          placeholder="Paste ciphertext Base64 di sini (boleh data:....base64,...)"
                          value={cipherInput}
                          onChange={(e) => onCipherInputChange(e.target.value)}
                        />
                        <div className="flex items-center justify-between mt-1">
                          <div className="text-xs muted">
                            Perkiraan ukuran decode: <b><PrettyBytes bytes={cipherInputBytesEst} /></b> (batas {MAX_PASTE_DECODE_BYTES / (1024 * 1024)} MB)
                          </div>
                          <div className="flex gap-2">
                            <button className="text-xs underline muted" onClick={() => { setCipherInput(s => s.trim()); onCipherInputChange(cipherInput.trim()); }}>Trim</button>
                            <button className="text-xs underline muted" onClick={() => { setCipherInput(""); onCipherInputChange(""); }}>Clear</button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div
                    className={`dropzone ${dragging ? "ring-2 ring-blue-300" : ""}`}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    onClick={() => fileRef.current?.click()}
                  >
                    {file ? (
                      <div className="flex items-start gap-3 text-left w-full">
                        <div className="text-blue-600/80 shrink-0"><IconUpload /></div>
                        <div className="min-w-0 w-full">
                          <div className="font-medium truncate" style={{ color: "var(--text)" }}>{file.name}</div>
                          <div className="text-sm muted"><PrettyBytes bytes={file.size} /></div>
                          <div className="mt-3 badge">{file.type || "application/octet-stream"}</div>

                          {previewUrl && (
                            <div className="mt-3">
                              <div className="text-xs muted mb-1">Preview</div>
                              <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--line)", background: "#fff" }}>
                                <img
                                  src={previewUrl}
                                  alt="Preview"
                                  style={{ display: "block", width: "100%", maxHeight: 260, objectFit: "contain", background: "#fafafa" }}
                                  loading="eager"
                                />
                              </div>
                            </div>
                          )}

                          <div className="mt-3">
                            <button
                              type="button"
                              className="text-sm underline muted"
                              onClick={(e) => { e.stopPropagation(); setFile(null); toast.info("File dihapus"); }}
                            >
                              Hapus file
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="text-blue-600/80"><IconUpload /></div>
                        <div className="font-medium" style={{ color: "var(--text)" }}>Klik untuk pilih file (atau drag & drop)</div>
                        <div className="text-xs muted mt-1 text-center">Dokumen, gambar, atau video. Ukuran besar didukung.</div>
                      </div>
                    )}
                    <input ref={fileRef} type="file" className="hidden" onChange={onPick} />
                  </div>
                )}

                {busy && (
                  <div className="mt-4">
                    <div className="flex justify-between text-sm">
                      <span className="muted">Uploading</span>
                      <span className="font-medium">{uploadProgress}%</span>
                    </div>
                    <div className="progress mt-1"><div style={{ width: `${uploadProgress}%` }} /></div>
                  </div>
                )}
              </div>
              <div>
                <label className="label mb-2">Kunci</label>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <div className="text-sm muted mb-1 inline-flex items-center gap-1">
                      <IconKey /> <span>Kunci Vigenere</span>
                    </div>
                    <input className="input" type={showPass ? "text" : "password"} placeholder="" value={pass1} onChange={(e) => setPass1(e.target.value)} />
                  </div>
                  <div>
                    <div className="text-sm muted mb-1 inline-flex items-center gap-1">
                      <IconKey /> <span>Kunci Myszkowski</span>
                    </div>
                    <input className="input" type={showPass ? "text" : "password"} placeholder="" value={pass2} onChange={(e) => setPass2(e.target.value)} />
                  </div>
                  <div>
                    <button className="text-sm underline muted" onClick={() => setShowPass(s => !s)}>
                      {showPass ? "Sembunyikan kunci" : "Tampilkan kunci"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
            {tab === "encrypt" && (
              <div className="mt-6">
                <button className="text-sm underline muted" onClick={() => setShowAdvanced(s => !s)}>
                  {showAdvanced ? "Sembunyikan Advanced" : "Advanced (opsional)"}
                </button>
                {showAdvanced && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="label mb-1">Block size</label>
                      <select className="input" value={blockSize} onChange={(e) => setBlockSize(parseInt(e.target.value, 10))}>
                        <option value={262144}>256 KB</option>
                        <option value={524288}>512 KB</option>
                        <option value={1048576}>1 MB</option>
                        <option value={2097152}>2 MB</option>
                        <option value={4194304}>4 MB</option>
                      </select>
                      <div className="text-xs muted mt-1">Lebih besar block size memungkinkan potensi sedikit lebih cepat.</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="hr my-6" />
            <div className="flex flex-col sm:flex-row gap-3">
              {tab === "encrypt" ? (
                <button onClick={handleEncrypt} disabled={busy} className="btn btn-primary w-full sm:w-auto">
                  {busy ? "Processing..." : "Encrypt"}
                </button>
              ) : (
                <button onClick={handleDecrypt} disabled={busy} className="btn btn-primary w-full sm:w-auto">
                  {busy ? "Processing..." : (decMode === "file" ? "Decrypt (File)" : "Decrypt (Ciphertext)")}
                </button>
              )}
              <button onClick={resetAll} disabled={busy} className="btn btn-ghost w-full sm:w-auto">Reset</button>
            </div>
          </section>
          <aside className="lg:col-span-1 card">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold" style={{ color: "var(--text)" }}>
                {result ? "Hasil" : "Ringkas"}
              </h3>
              <span className="badge">{tab === "encrypt" ? ".enc" : (decMode === "file" ? "restore" : "cipher-in")}</span>
            </div>

            {result ? (
              <div className="mt-4">
                <div className="text-sm muted">{resultTitle}</div>
                <div className="mt-1 font-semibold break-all" style={{ color: "var(--text)" }}>
                  {result.download || "—"}
                </div>
                <div className="text-xs muted mt-1">{resultHint}</div>

                <div className="flex flex-wrap gap-3 mt-3">
                  {result.download && (
                    <>
                      <a className="btn btn-primary" href={result.download} target="_blank" rel="noreferrer" onClick={() => toast.success("Mengunduh...", "Browser akan memulai download.")}>
                        Download
                      </a>
                      <button className="btn btn-ghost" onClick={() => { navigator.clipboard.writeText(window.location.origin + result.download); toast.info("Tautan disalin", "Siap dibagikan."); }}>
                        Copy Link
                      </button>
                      {tab === "encrypt" && (
                        <button className="btn btn-ghost" onClick={() => {
                          if (!cipherB64) fetchCipherAsBase64(result.download);
                          else { navigator.clipboard.writeText(cipherB64); toast.success("Ciphertext disalin", "Base64 tersalin lagi."); }
                        }} disabled={cipherLoading} title="Salin ciphertext (Base64)">
                          {cipherLoading ? "Loading..." : (<><IconCopy /><span className="ml-2">Copy Ciphertext</span></>)}
                        </button>
                      )}
                    </>
                  )}
                  {typeof result.blockSize !== "undefined" && (
                    <span className="badge">Block: <span className="ml-1"><PrettyBytes bytes={result.blockSize} /></span></span>
                  )}
                  {result.algo && <span className="badge">Algo: {result.algo}</span>}
                </div>
                {tab === "decrypt" && result?.download && isImageUrl(result.download) && (
                  <div className="mt-4">
                    <div className="text-sm" style={{ color: "var(--text)" }}>Preview Hasil</div>
                    <div className="rounded-xl overflow-hidden border mt-2" style={{ borderColor: "var(--line)", background: "#fff" }}>
                      <img
                        src={result.download}
                        alt="Preview hasil decrypt"
                        style={{ display: "block", width: "100%", maxHeight: 280, objectFit: "contain", background: "#fafafa" }}
                        loading="eager"
                      />
                    </div>
                  </div>
                )}
                {cipherB64 && tab === "encrypt" && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between">
                      <div className="text-sm" style={{ color: "var(--text)" }}>
                        Ciphertext (Base64) • <span className="muted"><PrettyBytes bytes={cipherBytes} /></span>
                      </div>
                      <button className="text-sm underline muted" onClick={() => setCipherShown(s => !s)}>
                        {cipherShown ? "Sembunyikan" : "Tampilkan"}
                      </button>
                    </div>
                    {cipherShown && (
                      <div className="mt-2">
                        <textarea
                          className="input"
                          style={{ height: 160, resize: "vertical", fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace' }}
                          readOnly value={cipherB64}
                        />
                        <div className="flex gap-3 mt-2">
                          <button className="btn btn-ghost" onClick={() => { navigator.clipboard.writeText(cipherB64); toast.success("Ciphertext disalin"); }}>
                            Copy lagi
                          </button>
                          <button className="btn btn-ghost" onClick={() => {
                            const blob = new Blob([cipherB64], { type: "text/plain;charset=utf-8" });
                            const a = document.createElement("a");
                            a.href = URL.createObjectURL(blob);
                            a.download = "ciphertext-base64.txt";
                            a.click();
                            URL.revokeObjectURL(a.href);
                          }}>
                            Save .txt
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="text-xs muted mt-2">Batas salin default {MAX_CIPHERTEXT_COPY_BYTES / (1024 * 1024)} MB (bisa diubah).</div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <ol className="list-decimal list-inside text-sm muted">
                  <li>Pilih sumber (file / ciphertext)</li>
                  <li>Isi dua kunci</li>
                  <li>Klik <b>{tab === "encrypt" ? "Encrypt" : "Decrypt"}</b></li>
                </ol>
                {tab === "encrypt" ? (
                  <div className="text-sm muted">Hasil encrypt akan berupa <b>.enc</b> (contoh: <i>laporan.pdf.enc</i>).</div>
                ) : (
                  <div className="text-sm muted">Ciphertext Base64 harus berasal dari file (.enc).</div>
                )}
                {(file && (tab !== "decrypt" || decMode === "file")) && (
                  <div className="mt-4 p-4 rounded-xl border" style={{ borderColor: "var(--line)", background: "#fff" }}>
                    <div className="text-xs muted">File terpilih</div>
                    <div className="mt-1 font-medium" style={{ color: "var(--text)" }}>{file.name}</div>
                    <div className="text-xs muted"><PrettyBytes bytes={file.size} /> • {file.type || "octet-stream"}</div>
                  </div>
                )}
                {tab === "decrypt" && decMode === "cipher" && cipherInput && (
                  <div className="mt-4 text-xs muted">Perkiraan decode: <b><PrettyBytes bytes={cipherInputBytesEst} /></b></div>
                )}
              </div>
            )}
          </aside>
        </div>
        <div className="text-center text-xs muted mt-8">
          © {new Date().getFullYear()} Secure Bit – File Encryption. All rights reserved.
        </div>
      </main>
    </div>
  );
}
