"use client";

import React, { useEffect, useRef, useState } from "react";

interface FriendPost {
  id: string;
  handle: string;
  label: string;
  photos: string[];
  dateText: string;
}

const STORAGE_KEY = "fourcut_app_state_v1";

const INITIAL_FRIENDS: FriendPost[] = [
  {
    id: "friend-alice",
    handle: "@alice",
    label: "今日",
    dateText: "4cut 2026.12.16",
    photos: [
      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80",
    ],
  },
];

function getNext7AmRemaining(): string {
  const now = new Date();
  const next = new Date(now);
  next.setHours(7, 0, 0, 0);
  if (now >= next) {
    next.setDate(next.getDate() + 1);
  }
  const diffSec = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const s = String(diffSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function getTodayLabel(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `4cut ${y}.${m}.${day}`;
}

export default function Page() {
  const [myPhotos, setMyPhotos] = useState<string[]>([]);
  const [friends, setFriends] = useState<FriendPost[]>(INITIAL_FRIENDS);
  const [layoutMode, setLayoutMode] = useState<"vertical" | "grid">("vertical");
  const [countdown, setCountdown] = useState<string>("00:00:00");
  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [statusMessage, setStatusMessage] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.myPhotos)) {
          setMyPhotos(parsed.myPhotos.slice(0, 4));
        }
        if (Array.isArray(parsed.friends) && parsed.friends.length > 0) {
          setFriends(parsed.friends);
        }
        if (parsed.layoutMode === "vertical" || parsed.layoutMode === "grid") {
          setLayoutMode(parsed.layoutMode);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          myPhotos,
          friends,
          layoutMode,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [myPhotos, friends, layoutMode]);

  useEffect(() => {
    setCountdown(getNext7AmRemaining());
    const timer = setInterval(() => {
      setCountdown(getNext7AmRemaining());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startCamera = async (targetFacing?: "user" | "environment") => {
    const mode = targetFacing ?? facingMode;
    setCameraError("");
    setStatusMessage("");

    if (myPhotos.length >= 4) {
      setStatusMessage("今日の4枚は撮影済みだよ（リセットで撮り直し可能）");
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("このブラウザではカメラが使えません。HTTPSやChromeを確認してね。");
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode },
        audio: false,
      });
      streamRef.current = stream;
      setFacingMode(mode);
      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      setCameraError("カメラの許可がないか、起動できませんでした。ブラウザの設定を確認してね。");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || myPhotos.length >= 4) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 640;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

    setMyPhotos((prev) => {
      const next = [...prev, dataUrl].slice(0, 4);
      if (next.length >= 4) {
        stopCamera();
        setStatusMessage("今日の4cutが完成したよ！");
      } else {
        setStatusMessage(`${next.length}/4枚 撮影完了！`);
      }
      return next;
    });
  };

  const handleReset7Am = () => {
    stopCamera();
    setMyPhotos([]);
    setStatusMessage("朝7時リセットを実行したよ（0/4枚）");
  };

  const handleInvite = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
        setStatusMessage("招待URLをコピーしたよ！友達に送ってね");
      } else {
        setStatusMessage("URLを長押ししてコピーしてね");
      }
    } catch {
      setStatusMessage("URLをコピーして友達に送ってね");
    }
  };

  const handleSlotSetting = () => {
    setLayoutMode((prev) => (prev === "vertical" ? "grid" : "vertical"));
    setStatusMessage(
      layoutMode === "vertical" ? "2×2グリッド表示に切り替えたよ" : "縦1列4コマ表示に切り替えたよ"
    );
  };

  const nextShotNumber = Math.min(myPhotos.length + 1, 4);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-28">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-white">4cut</span>
              <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-mono text-amber-300">
                リセットまで {countdown}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleInvite}
              className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-100 active:scale-95"
            >
              +招待
            </button>
            <button
              type="button"
              onClick={handleSlotSetting}
              className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-100 active:scale-95"
            >
              {layoutMode === "vertical" ? "2×2枠" : "縦4コマ"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-6 px-4 pt-4">
        {statusMessage && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-200">
            {statusMessage}
          </div>
        )}

        {cameraError && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200">
            {cameraError}
          </div>
        )}

        {/* カメラ撮影モーダル領域 */}
        {cameraOpen && (
          <section className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300">
                {nextShotNumber}枚目を撮影中（{myPhotos.length}/4枚）
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    startCamera(facingMode === "environment" ? "user" : "environment")
                  }
                  className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200"
                >
                  カメラ切替
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs text-zinc-400"
                >
                  閉じる
                </button>
              </div>
            </div>
            <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={capturePhoto}
              className="mt-3 w-full rounded-xl bg-white py-3 text-sm font-extrabold text-zinc-950 active:scale-[0.99]"
            >
              シャッターを押す（{nextShotNumber}枚目）
            </button>
          </section>
        )}

        {/* 今日のあなたの4cut */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-extrabold tracking-tight text-white">
              今日のあなたの4cut ({myPhotos.length}/4枚)
            </h1>
            <button
              type="button"
              onClick={handleReset7Am}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-400 hover:text-white"
            >
              朝7時リセット(テスト)
            </button>
          </div>

          {/* 4コマフォトフレーム */}
          <div className="rounded-2xl border border-zinc-800 bg-black p-3 shadow-2xl">
            <div
              className={
                layoutMode === "grid"
                  ? "grid grid-cols-2 gap-2"
                  : "flex flex-col gap-2"
              }
            >
              {[0, 1, 2, 3].map((idx) => {
                const photo = myPhotos[idx];
                return (
                  <div
                    key={idx}
                    className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900"
                  >
                    {photo ? (
                      <img
                        src={photo}
                        alt={`4cut ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-bold text-zinc-600">
                        {idx + 1}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] font-mono text-zinc-400">
              <span>{getTodayLabel()}</span>
              <span>{myPhotos.length}/4</span>
            </div>
          </div>
        </section>

        {/* 友達の4cut */}
        <section className="space-y-3">
          <h2 className="text-base font-extrabold tracking-tight text-white">
            友達の4cut
          </h2>

          {friends.map((friend) => (
            <article
              key={friend.id}
              className="space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-white">
                    {friend.handle.replace("@", "").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="text-sm font-bold text-white">{friend.handle}</span>
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-300">
                    {friend.label}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-zinc-400">
                  {friend.dateText}
                </span>
              </div>

              <div className="rounded-xl bg-black p-2.5">
                <div
                  className={
                    layoutMode === "grid"
                      ? "grid grid-cols-2 gap-2"
                      : "flex flex-col gap-2"
                  }
                >
                  {friend.photos.slice(0, 4).map((url, i) => (
                    <div
                      key={i}
                      className="aspect-[4/3] w-full overflow-hidden rounded-md bg-zinc-900"
                    >
                      <img
                        src={url}
                        alt={`${friend.handle} ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </section>
      </main>

      {/* スマホ片手操作用の下部固定ボタン */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <button
            type="button"
            onClick={() => startCamera()}
            disabled={myPhotos.length >= 4}
            className="flex-1 rounded-full bg-white py-3.5 text-sm font-black text-zinc-950 shadow-lg transition active:scale-[0.98] disabled:bg-zinc-700 disabled:text-zinc-400"
          >
            {myPhotos.length >= 4
              ? "今日の4cut完了 (4/4枚)"
              : `カメラを起動（${nextShotNumber}枚目を撮る）`}
          </button>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
