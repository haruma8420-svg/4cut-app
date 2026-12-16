"use client";

import React, { useEffect, useRef, useState } from "react";

interface FriendPost {
  id: string;
  handle: string;
  label: string;
  photos: string[];
}

const STORAGE_KEY = "fourcut_app_state_v2";

const INITIAL_FRIENDS: FriendPost[] = [
  {
    id: "friend-alice",
    handle: "@alice",
    label: "今日",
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

export default function Page() {
  const [myPhotos, setMyPhotos] = useState<string[]>([]);
  const [friends, setFriends] = useState<FriendPost[]>(INITIAL_FRIENDS);
  const [slotCount, setSlotCount] = useState<number>(4);
  const [countdown, setCountdown] = useState<string>("13:11:24");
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
        if (typeof parsed.slotCount === "number" && parsed.slotCount >= 1 && parsed.slotCount <= 4) {
          setSlotCount(parsed.slotCount);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ myPhotos, friends, slotCount }));
    } catch {
      // ignore
    }
  }, [myPhotos, friends, slotCount]);

  useEffect(() => {
    setCountdown(getNext7AmRemaining());
    const timer = setInterval(() => {
      setCountdown(getNext7AmRemaining());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async (targetFacing?: "user" | "environment") => {
    const mode = targetFacing ?? facingMode;
    setCameraError("");
    setStatusMessage("");

    if (myPhotos.length >= slotCount) {
      setStatusMessage("今日の枠は埋まってるよ（リセットで撮り直し可能）");
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("このブラウザではカメラが使えません。");
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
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
      setCameraError("カメラの許可がないか、起動できませんでした。");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || myPhotos.length >= slotCount) return;

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

    setMyPhotos((prev) => {
      const next = [...prev, dataUrl].slice(0, slotCount);
      if (next.length >= slotCount) {
        stopCamera();
        setStatusMessage("撮影完了！");
      }
      return next;
    });
  };

  const handleReset7Am = () => {
    stopCamera();
    setMyPhotos([]);
    setStatusMessage("リセットしたよ");
  };

  const handleInvite = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        setStatusMessage("招待URLをコピーしたよ");
      }
    } catch {
      setStatusMessage("URLをコピーして友達に送ってね");
    }
  };

  const handleSlotSetting = () => {
    setSlotCount((prev) => {
      const next = prev === 4 ? 2 : 4;
      setMyPhotos((photos) => photos.slice(0, next));
      return next;
    });
  };

  const slots = Array.from({ length: slotCount }, (_, i) => i);

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#09090b", color: "#f4f4f5", paddingBottom: "88px" }}>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          borderBottom: "1px solid #27272a",
          backgroundColor: "rgba(9, 9, 11, 0.92)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "22px", fontWeight: 900, letterSpacing: "-0.02em", color: "#ffffff" }}>
            4カット
          </span>
          <span
            style={{
              fontSize: "12px",
              fontFamily: "monospace",
              padding: "4px 10px",
              borderRadius: "9999px",
              backgroundColor: "#18181b",
              border: "1px solid #27272a",
              color: "#facc15",
            }}
          >
            リセットまで {countdown}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            title="友達招待"
            onClick={handleInvite}
            style={{
              padding: "6px 12px",
              borderRadius: "9999px",
              border: "1px solid #3f3f46",
              backgroundColor: "#18181b",
              color: "#facc15",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            +招待
          </button>
          <button
            type="button"
            onClick={handleSlotSetting}
            style={{
              padding: "6px 12px",
              borderRadius: "9999px",
              border: "1px solid #3f3f46",
              backgroundColor: "#18181b",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            空き枠設定
          </button>
        </div>
      </header>

      <main style={{ maxWidth: "440px", margin: "0 auto", padding: "16px" }}>
        {statusMessage && (
          <div
            style={{
              marginBottom: "12px",
              padding: "8px 12px",
              borderRadius: "10px",
              backgroundColor: "#18181b",
              border: "1px solid #27272a",
              fontSize: "12px",
              color: "#e4e4e7",
            }}
          >
            {statusMessage}
          </div>
        )}

        {cameraError && (
          <div
            style={{
              marginBottom: "12px",
              padding: "8px 12px",
              borderRadius: "10px",
              backgroundColor: "#450a0a",
              border: "1px solid #991b1b",
              fontSize: "12px",
              color: "#fecaca",
            }}
          >
            {cameraError}
          </div>
        )}

        {cameraOpen && (
          <div
            style={{
              marginBottom: "20px",
              padding: "12px",
              borderRadius: "14px",
              backgroundColor: "#18181b",
              border: "1px solid #3f3f46",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#facc15" }}>
                {myPhotos.length + 1}枚目を撮影中
              </span>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  onClick={() => startCamera(facingMode === "environment" ? "user" : "environment")}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "6px",
                    border: "1px solid #3f3f46",
                    backgroundColor: "#27272a",
                    color: "#ffffff",
                    fontSize: "11px",
                  }}
                >
                  カメラ切替
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "6px",
                    border: "1px solid #3f3f46",
                    backgroundColor: "#27272a",
                    color: "#a1a1aa",
                    fontSize: "11px",
                  }}
                >
                  閉じる
                </button>
              </div>
            </div>

            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: "100%",
                aspectRatio: "4 / 3",
                objectFit: "cover",
                borderRadius: "10px",
                backgroundColor: "#000000",
              }}
            />

            <button
              type="button"
              onClick={capturePhoto}
              style={{
                marginTop: "10px",
                width: "100%",
                padding: "12px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#ffffff",
                color: "#09090b",
                fontWeight: 800,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              シャッターを押す
            </button>
          </div>
        )}

        <section>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "14px",
            }}
          >
            <h1 style={{ fontSize: "15px", fontWeight: 800, color: "#ffffff", margin: 0 }}>
              今日のあなたの4cut ({myPhotos.length}/{slotCount}枚)
            </h1>
            <button
              type="button"
              onClick={handleReset7Am}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                fontSize: "12px",
                color: "#a1a1aa",
                textDecoration: "underline",
                cursor: "pointer",
              }}
            >
              朝7時リセット(テスト)
            </button>
          </div>

          <div
            style={{
              width: "240px",
              margin: "0 auto",
              padding: "14px",
              backgroundColor: "#050505",
              border: "1px solid #18181b",
              borderRadius: "4px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            {slots.map((idx) => {
              const photo = myPhotos[idx];
              return (
                <div
                  key={idx}
                  onClick={() => !photo && startCamera()}
                  style={{
                    width: "100%",
                    aspectRatio: "4 / 3",
                    backgroundColor: "#0c0c0e",
                    border: "1px solid #18181b",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    cursor: photo ? "default" : "pointer",
                  }}
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={`cut ${idx + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <span style={{ fontSize: "14px", color: "#52525b", fontWeight: 600 }}>
                      {idx + 1}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section style={{ marginTop: "32px" }}>
          <h2 style={{ fontSize: "15px", fontWeight: 800, color: "#ffffff", marginBottom: "12px" }}>
            友達の4cut
          </h2>

          {friends.map((f) => (
            <div
              key={f.id}
              style={{
                padding: "12px",
                borderRadius: "10px",
                backgroundColor: "#111113",
                border: "1px solid #27272a",
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "8px" }}>
                {f.handle} <span style={{ color: "#a1a1aa", fontWeight: 400 }}>{f.label}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  backgroundColor: "#050505",
                  padding: "10px",
                }}
              >
                {f.photos.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`${f.handle}-${i + 1}`}
                    style={{
                      width: "100%",
                      aspectRatio: "4 / 3",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>

      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "12px 16px",
          backgroundColor: "rgba(9, 9, 11, 0.95)",
          borderTop: "1px solid #27272a",
        }}
      >
        <div style={{ maxWidth: "440px", margin: "0 auto" }}>
          <button
            type="button"
            onClick={() => startCamera()}
            disabled={myPhotos.length >= slotCount}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: "9999px",
              border: "none",
              backgroundColor: myPhotos.length >= slotCount ? "#27272a" : "#ffffff",
              color: myPhotos.length >= slotCount ? "#71717a" : "#09090b",
              fontWeight: 800,
              fontSize: "14px",
              cursor: myPhotos.length >= slotCount ? "default" : "pointer",
            }}
          >
            {myPhotos.length >= slotCount
              ? `撮影完了 (${myPhotos.length}/${slotCount}枚)`
              : `カメラを起動 (${myPhotos.length + 1}枚目を撮る)`}
          </button>
        </div>
      </div>

      <canvas ref={canvasRef} style={{ display: "none" }} />
    </div>
  );
}
