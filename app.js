const urlInput = document.getElementById("youtube-url");
const clearBtn = document.getElementById("clear-btn");
const urlStatus = document.getElementById("url-status");
const previewBox = document.getElementById("preview-box");
const videoThumb = document.getElementById("video-thumb");
const videoIdText = document.getElementById("video-id-text");
const videoTitle = document.getElementById("video-title");
const videoAuthor = document.getElementById("video-author");

const formatSelect = document.getElementById("format-select");
const outputDirSelect = document.getElementById("output-dir");
const optSubs = document.getElementById("opt-subs");
const optThumb = document.getElementById("opt-thumb");

const commandPreview = document.getElementById("command-preview");
const copyCmdBtn = document.getElementById("copy-cmd-btn");
const downloadBatBtn = document.getElementById("download-bat-btn");
const downloadShBtn = document.getElementById("download-sh-btn");
const copyInstallBtn = document.getElementById("copy-install-btn");
const installCmd = document.getElementById("install-cmd");
const actionFeedback = document.getElementById("action-feedback");

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
let lastFetchedId = "";
let feedbackTimer = null;

function extractVideoId(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (VIDEO_ID_RE.test(trimmed)) {
    return trimmed;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  if (host === "youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0] || "";
    return VIDEO_ID_RE.test(id) ? id : null;
  }

  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    const vParam = parsed.searchParams.get("v");
    if (vParam && VIDEO_ID_RE.test(vParam)) {
      return vParam;
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["shorts", "embed", "live", "v"].includes(parts[0])) {
      return VIDEO_ID_RE.test(parts[1]) ? parts[1] : null;
    }
  }

  return null;
}

function buildYtDlpArgs(videoId, target) {
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const format = formatSelect.value;
  const outputDir = outputDirSelect.value;
  const args = [];

  if (format === "mp4-best") {
    args.push("-f", '"bv*+ba/b"', "--merge-output-format", "mp4");
  } else if (format === "mp4-1080") {
    args.push("-f", '"bv*[height<=1080]+ba/b[height<=1080]/b"', "--merge-output-format", "mp4");
  } else if (format === "mp4-720") {
    args.push("-f", '"bv*[height<=720]+ba/b[height<=720]/b"', "--merge-output-format", "mp4");
  } else if (format === "mp4-480") {
    args.push("-f", '"bv*[height<=480]+ba/b[height<=480]/b"', "--merge-output-format", "mp4");
  } else if (format === "mp3") {
    args.push("-x", "--audio-format", "mp3", "--audio-quality", "0");
  } else if (format === "m4a") {
    args.push("-x", "--audio-format", "m4a", "--audio-quality", "0");
  }

  if (optSubs.checked && format !== "mp3" && format !== "m4a") {
    args.push("--write-subs", "--write-auto-subs", "--sub-langs", '"th,en"');
  }

  if (optThumb.checked) {
    args.push("--embed-thumbnail");
  }

  if (outputDir === "downloads") {
    if (target === "bat") {
      args.push("-P", '"%USERPROFILE%\\Downloads"');
    } else if (target === "sh") {
      args.push("-P", '"$HOME/Downloads"');
    } else {
      args.push("-P", '"~/Downloads"');
    }
  }

  args.push("-o", '"%(title)s [%(id)s].%(ext)s"');
  args.push(`"${canonicalUrl}"`);

  return args.join(" ");
}

function showFeedback(message) {
  actionFeedback.textContent = message;
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    actionFeedback.textContent = "";
  }, 3000);
}

async function fetchMetadata(videoId) {
  if (videoId === lastFetchedId) return;
  lastFetchedId = videoId;

  videoThumb.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  videoIdText.textContent = videoId;
  videoTitle.textContent = "กำลังโหลดข้อมูลคลิป...";
  videoAuthor.textContent = "";
  previewBox.classList.remove("hidden");

  try {
    const endpoint = `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
    const res = await fetch(endpoint);
    if (!res.ok) throw new Error("Metadata unavailable");
    const data = await res.json();
    if (lastFetchedId !== videoId) return;
    videoTitle.textContent = data.title || `YouTube Video (${videoId})`;
    videoAuthor.textContent = data.author_name ? `ช่อง: ${data.author_name}` : "";
  } catch {
    if (lastFetchedId !== videoId) return;
    videoTitle.textContent = `YouTube Video (${videoId})`;
    videoAuthor.textContent = "พร้อมสร้างคำสั่งดาวน์โหลด";
  }
}

function updateUI() {
  const videoId = extractVideoId(urlInput.value);

  if (!videoId) {
    urlStatus.textContent = urlInput.value.trim()
      ? "ไม่พบ Video ID ที่ถูกต้อง กรุณาตรวจสอบลิงก์ YouTube"
      : "กรุณาวางลิงก์ YouTube ด้านบน";
    urlStatus.classList.add("error");
    previewBox.classList.add("hidden");
    lastFetchedId = "";
    commandPreview.textContent = "# วางลิงก์ YouTube ที่ถูกต้องเพื่อสร้างคำสั่ง";
    copyCmdBtn.disabled = true;
    downloadBatBtn.disabled = true;
    downloadShBtn.disabled = true;
    return;
  }

  urlStatus.textContent = "ลิงก์พร้อมใช้งาน";
  urlStatus.classList.remove("error");
  copyCmdBtn.disabled = false;
  downloadBatBtn.disabled = false;
  downloadShBtn.disabled = false;

  const cmd = `yt-dlp ${buildYtDlpArgs(videoId, "cli")}`;
  commandPreview.textContent = cmd;
  fetchMetadata(videoId);
}

function downloadFile(filename, content) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function createBatContent(videoId) {
  const args = buildYtDlpArgs(videoId, "bat");
  return [
    "@echo off",
    "chcp 65001 >nul",
    "setlocal",
    "",
    "where yt-dlp >nul 2>nul",
    "if errorlevel 1 (",
    "  echo [!] ยังไม่พบ yt-dlp ในเครื่องนี้",
    "  echo กำลังพยายามติดตั้ง yt-dlp และ ffmpeg ผ่าน winget...",
    "  winget install --id yt-dlp.yt-dlp -e --accept-source-agreements --accept-package-agreements",
    "  winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements",
    "  echo.",
    "  echo หากเพิ่งติดตั้งเสร็จ กรุณาปิดหน้าต่างนี้แล้วดับเบิลคลิกไฟล์นี้อีกครั้ง",
    "  pause",
    "  exit /b 1",
    ")",
    "",
    `echo กำลังดาวน์โหลดคลิป ${videoId}...`,
    `yt-dlp ${args}`,
    "",
    "if errorlevel 1 (",
    "  echo.",
    "  echo [!] ดาวน์โหลดไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อหรืออัปเดต yt-dlp ด้วยคำสั่ง: yt-dlp -U",
    ") else (",
    "  echo.",
    "  echo [OK] ดาวน์โหลดเสร็จเรียบร้อย!",
    ")",
    "",
    "pause",
    ""
  ].join("\r\n");
}

function createShContent(videoId) {
  const args = buildYtDlpArgs(videoId, "sh");
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "if ! command -v yt-dlp >/dev/null 2>&1; then",
    '  echo "[!] yt-dlp is not installed. Install it via Homebrew (brew install yt-dlp ffmpeg) or pip (pip install yt-dlp)."',
    "  exit 1",
    "fi",
    "",
    `echo "Downloading ${videoId}..."`,
    `yt-dlp ${args}`,
    'echo "[OK] Download complete!"',
    ""
  ].join("\n");
}

clearBtn.addEventListener("click", () => {
  urlInput.value = "";
  urlInput.focus();
  updateUI();
});

[urlInput, formatSelect, outputDirSelect, optSubs, optThumb].forEach((el) => {
  el.addEventListener("input", updateUI);
  el.addEventListener("change", updateUI);
});

copyCmdBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(commandPreview.textContent);
    showFeedback("คัดลอกคำสั่งเรียบร้อยแล้ว");
  } catch {
    showFeedback("ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาเลือกข้อความและกด Ctrl+C");
  }
});

copyInstallBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(installCmd.textContent);
    showFeedback("คัดลอกคำสั่งติดตั้งเรียบร้อยแล้ว");
  } catch {
    showFeedback("กรุณาคัดลอกคำสั่งติดตั้งด้วยตนเอง");
  }
});

downloadBatBtn.addEventListener("click", () => {
  const videoId = extractVideoId(urlInput.value);
  if (!videoId) return;
  downloadFile(`download-${videoId}.bat`, createBatContent(videoId));
  showFeedback(`ดาวน์โหลดไฟล์ download-${videoId}.bat แล้ว`);
});

downloadShBtn.addEventListener("click", () => {
  const videoId = extractVideoId(urlInput.value);
  if (!videoId) return;
  downloadFile(`download-${videoId}.sh`, createShContent(videoId));
  showFeedback(`ดาวน์โหลดไฟล์ download-${videoId}.sh แล้ว`);
});

updateUI();
