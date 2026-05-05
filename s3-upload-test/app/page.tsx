"use client";

import { useState } from "react";

export default function Home() {
  const [token, setToken] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);

  const API_BASE = "http://localhost:3500/videos"; // change if needed

  const log = (msg: string, data?: any) => {
    const text = data
      ? `${msg}\n${JSON.stringify(data, null, 2)}`
      : msg;

    console.log(msg, data || "");
    setLogs((prev) => [...prev, text]);
  };

  const startUpload = async () => {
    if (!token) {
      alert("Enter bearer token");
      return;
    }

    if (!file) {
      alert("Select a file");
      return;
    }

    try {
      log("🚀 Starting upload...");
      log("File info:", {
        name: file.name,
        size: file.size,
        type: file.type,
      });

      // =========================
      // 1. INIT
      // =========================
      log("📡 Calling init endpoint...");

      const initRes = await fetch(`${API_BASE}/init-video-uploader`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          duration: 0,
        }),
      });

      const initData = await initRes.json();

      log("✅ Init response:", initData);

      const { upload_url, video_uuid } = initData.data;

      // =========================
      // 2. UPLOAD (with progress)
      // =========================
      log("☁️ Uploading to S3...");

      await uploadWithProgress(upload_url, file, setProgress);

      log("📦 Upload complete");

      // =========================
      // 3. CONFIRM
      // =========================
      log("📡 Confirming upload...");

      const confirmRes = await fetch(
        `${API_BASE}/confirm-upload/${video_uuid}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const confirmData = await confirmRes.json();

      log("🎉 Confirm response:", confirmData);
      log("✅ DONE");
    } catch (err: any) {
      log("❌ ERROR:", err.message);
    }
  };

  return (
    <main style={{ padding: 20 }}>
      <h2>S3 Upload Test (Next.js)</h2>

      <input
        placeholder="Bearer Token"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        style={{ width: 400 }}
      />
      <br />
      <br />

      <input
        type="file"
        accept="video/*"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
      />
      <br />
      <br />

      <button onClick={startUpload}>Upload</button>

      <div style={{ marginTop: 20 }}>
        <strong>Progress:</strong> {progress}%
      </div>

      <pre
        style={{
          marginTop: 20,
          background: "#111",
          color: "#0f0",
          padding: 10,
          height: 300,
          overflow: "auto",
        }}
      >
        {logs.join("\n\n")}
      </pre>
    </main>
  );
}

/**
 * Upload with progress tracking
 */
function uploadWithProgress(
  url: string,
  file: File,
  setProgress: (p: number) => void
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("PUT", url);

    xhr.setRequestHeader("Content-Type", file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100);
        setProgress(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error("Upload failed"));

    xhr.send(file);
  });
}