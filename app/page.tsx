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
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ myPhotos, friends, slotCount })
      );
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
    setSlotCount((prev) => (prev === 4 ? 2 :
