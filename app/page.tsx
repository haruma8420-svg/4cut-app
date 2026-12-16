"use client";
import React, { useState, useEffect, useRef } from "react";

// モック友達投稿
const mockFriendsPosts = [
  {
    id: 1,
    user: "alice",
    photos: [
      "https://picsum.photos/id/1011/400/260",
      "https://picsum.photos/id/1012/400/260",
      "https://picsum.photos/id/1013/400/260",
      null,
    ],
    date: "2026.12.16",
  },
  {
    id: 2,
    user: "bob",
    photos: [
      "https://picsum.photos/id/1021/400/260",
      "https://picsum.photos/id/1022/400/260",
      "https://picsum.photos/id/1023/400/260",
      "https://picsum.photos/id/1024/400/260",
    ],
    date: "2026.12.16",
  },
];

function getTimeUntilNext7AM() {
  const now = new Date();
  const next7AM = new Date(now);
  next7AM.setHours(7, 0, 0, 0);
  if (now >= next7AM) {
    next7AM.setDate(next7AM.getDate() + 1);
  }
  const diff = next7AM - now;
  const hours = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, "0");
  const minutes = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, "0");
  const seconds = String(Math.floor((diff / 1000) % 60)).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function FourCutStrip({ photos, date, blurred = false, onSlotClick = null, highlightSlots = false }) {
  return (
    <div className="w-48 mx-auto bg-[#121212] p-2.5 pb-3 border border-neutral-800 shadow-xl select-none">
      <div className="flex flex-col space-y-1.5 relative">
        {photos.map((src, i) => (
          <div
            key={i}
            onClick={() => onSlotClick && onSlotClick(i)}
            className={`w-full h-28 bg-black overflow-hidden relative flex items-center justify-center ${
              highlightSlots ? "ring-2 ring-[#CCFF00] cursor-pointer" : ""
            }`}
          >
            {src ? (
              <img
                src={src}
                alt={`frame-${i + 1}`}
                className={`w-full h-full object-cover transition duration-300 ${
                  blurred ? "blur-md brightness-50 scale-105" : ""
                }`}
              />
            ) : (
              <span className="text-xs text-neutral-700 font-mono">
                {blurred ? "" : `${i + 1}`}
              </span>
            )}
            {highlightSlots && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-xs font-bold text-[#CCFF00]">
                {i + 1}コマ目と入替
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex justify-between items-center text-[10px] tracking-widest text-neutral-500 font-mono">
        <span>4cut</span>
        <span>{date}</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [activeTab, setActiveTab] = useState("feed");
  const [countdown, setCountdown] = useState("00:00:00");
  const [myPhotos, setMyPhotos] = useState([null, null, null, null]);
  const [shotCount, setShotCount] = useState(0);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [emptyFramePresets, setEmptyFramePresets] = useState([null, null, null]);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState("user");
  const [cameraTarget, setCameraTarget] = useState("main");
  const [cameraError, setCameraError] = useState("");

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const hasShotAtLeastOne = myPhotos.some((p) => p !== null);

  useEffect(() => {
    setCountdown(getTimeUntilNext7AM());
    const timer = setInterval(() => {
      setCountdown(getTimeUntilNext7AM());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      if (!isCameraOpen) return;
      setCameraError("");

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facingMode },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        setCameraError("カメラを起動できませんでした。ブラウザのカメラ許可を確認してください。");
      }
    }

    startCamera();

    return () => {
      active = false;
      if (!isCameraOpen && streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isCameraOpen, facingMode]);

  function closeCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  }

  function openCamera(target = "main") {
    if (target === "main" && isConfirmed) {
      alert("今日の4cutは確定済みです！次の朝7:00にリセットされます。");
      return;
    }
    setCameraTarget(target);
    setIsCameraOpen(true);
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (facingMode === "user") {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

    if (cameraTarget === "main") {
      if (shotCount < 4) {
        const updated = [...myPhotos];
        updated[shotCount] = dataUrl;
        setMyPhotos(updated);
        setShotCount(shotCount + 1);
      } else {
        setPendingPhoto(dataUrl);
      }
    } else {
      const updatedPresets = [...emptyFramePresets];
      updatedPresets[cameraTarget] = dataUrl;
      setEmptyFramePresets(updatedPresets);
    }

    closeCamera();
  }

  function handleReplaceSlot(slotIndex) {
    if (!pendingPhoto) return;
    const updated = [...myPhotos];
    updated[slotIndex] = pendingPhoto;
    setMyPhotos(updated);
    setShotCount(shotCount + 1);
    setPendingPhoto(null);
  }

  function handleConfirmToday() {
    if (!hasShotAtLeastOne) {
      alert("最低1枚は撮影しないと確定・公開できません！");
      return;
    }
    const finalized = [...myPhotos];
    for (let i = 1; i < 4; i++) {
      if (finalized[i] === null) {
        finalized[i] = emptyFramePresets[i - 1] || null;
      }
    }
    setMyPhotos(finalized);
    setIsConfirmed(true);
    setPendingPhoto(null);
  }

  function handleSimulateReset() {
    setMyPhotos([null, null, null, null]);
    setShotCount(0);
    setIsConfirmed(false);
    setPendingPhoto(null);
  }

  function handleClearPreset(presetIndex) {
    const updated = [...emptyFramePresets];
    updated[presetIndex] = null;
    setEmptyFramePresets(updated);
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-white max-w-md mx-auto border-x border-neutral-900 relative">
      <header className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-black/90 backdrop-blur border-b border-neutral-900">
        <button
          onClick={() => setActiveTab("feed")}
          className="text-xl font-black tracking-tighter text-white"
        >
          4cut
        </button>

        <div className="flex items-center space-x-3">
          <div className="text-xs font-mono text-neutral-400 bg-[#121212] px-2.5 py-1 rounded-full border border-neutral-800">
            リセットまで <span className="text-[#CCFF00] font-bold">{countdown}</span>
          </div>
          <button
            onClick={() => alert("招待リンクをコピーしました！友達にLINEで送ろう")}
            className="text-sm font-bold text-[#CCFF00] px-2 py-1"
            title="友達招待"
          >
            ＋招待
          </button>
          <button
            onClick={() => setActiveTab(activeTab === "feed" ? "settings" : "feed")}
            className={`text-xs px-2.5 py-1.5 rounded-full font-semibold border transition ${
              activeTab === "settings"
                ? "bg-[#CCFF00] text-black border-[#CCFF00]"
                : "bg-[#121212] text-white border-neutral-700"
            }`}
          >
            {activeTab === "settings" ? "戻る" : "空き枠設定"}
          </button>
        </div>
      </header>

      {isCameraOpen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between max-w-md mx-auto">
          <div className="flex items-center justify-between p-4 bg-black/80">
            <button
              onClick={closeCamera}
              className="text-sm text-neutral-300 px-3 py-1.5 rounded-lg bg-neutral-900"
            >
              閉じる
            </button>
            <span className="text-xs font-bold text-[#CCFF00]">
              {cameraTarget === "main"
                ? shotCount < 4
                  ? `${shotCount + 1}コマ目を撮影`
                  : "入れ替え用写真を撮影"
                : `${cameraTarget + 2}コマ目用の空き枠ポーズ`}
            </span>
            <button
              onClick={() => setFacingMode(facingMode === "user" ? "environment" : "user")}
              className="text-xs text-white px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700"
            >
              カメラ切替
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center bg-black overflow-hidden relative">
            {cameraError ? (
              <div className="p-6 text-center text-sm text-red-400">{cameraError}</div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full max-h-[65vh] object-cover ${
                  facingMode === "user" ? "scale-x-[-1]" : ""
                }`}
              />
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="p-6 bg-black flex justify-center items-center">
            <button
              onClick={capturePhoto}
              className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition"
              aria-label="シャッター"
            >
              <div className="w-16 h-16 rounded-full bg-[#CCFF00]" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto px-4 py-5 space-y-8">
        {activeTab === "settings" ? (
          <section className="space-y-5">
            <div>
              <h2 className="text-lg font-bold">空き枠のこだわり設定</h2>
              <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                1〜3枚しか撮れなかった日に、空いたコマへ自動で入るポーズ写真を事前にカメラで撮影・登録できます。未登録の枠は真っ黒のままになります。
              </p>
            </div>

            <div className="space-y-4">
              {[2, 3, 4].map((frameNum, idx) => {
                const presetImg = emptyFramePresets[idx];
                return (
                  <div
                    key={frameNum}
                    className="bg-[#121212] p-3.5 rounded-xl border border-neutral-800 flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-20 h-14 bg-black rounded border border-neutral-800 overflow-hidden flex items-center justify-center">
                        {presetImg ? (
                          <img src={presetImg} alt={`${frameNum}コマ目用`} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[10px] text-neutral-600">真っ黒</span>
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-bold">{frameNum}コマ目用ポーズ</div>
                        <div className="text-[11px] text-neutral-400">
                          {presetImg ? "登録済み（確定時に自動挿入）" : "未登録"}
                        </div>
                      </div>
                    </div>

                    <div className="flex space-x-2">
                      <button
                        onClick={() => openCamera(idx)}
                        className="text-xs bg-[#CCFF00] text-black font-bold px-3 py-1.5 rounded-lg"
                      >
                        カメラで登録
                      </button>
                      {presetImg && (
                        <button
                          onClick={() => handleClearPreset(idx)}
                          className="text-xs bg-neutral-800 text-neutral-300 px-2.5 py-1.5 rounded-lg"
                        >
                          削除
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <>
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-neutral-300">
                  今日のあなたの4cut ({Math.min(shotCount, 4)}/4枚)
                </h2>
                <button
                  onClick={handleSimulateReset}
                  className="text-[11px] text-neutral-500 underline"
                >
                  朝7時リセット(テスト)
                </button>
              </div>

              {pendingPhoto && (
                <div className="bg-[#121212] border border-[#CCFF00] p-3 rounded-xl text-center space-y-2">
                  <p className="text-xs font-bold text-[#CCFF00]">
                    5枚目以降です！下の4コマから入れ替えたい枠をタップしてください
                  </p>
                  <img
                    src={pendingPhoto}
                    alt="pending"
                    className="w-24 h-16 object-cover mx-auto rounded border border-neutral-700"
                  />
                </div>
              )}

              <FourCutStrip
                photos={myPhotos}
                date="2026.12.16"
                blurred={false}
                onSlotClick={pendingPhoto ? handleReplaceSlot : null}
                highlightSlots={Boolean(pendingPhoto)}
              />

              <div className="flex flex-col space-y-2 pt-2">
                {!isConfirmed ? (
                  <>
                    <button
                      onClick={() => openCamera("main")}
                      className="w-full py-3 rounded-xl font-bold text-sm bg-[#CCFF00] text-black active:scale-95 transition"
                    >
                      {shotCount < 4
                        ? `カメラを起動（${shotCount + 1}枚目を撮る）`
                        : "もう1枚撮る（好きな枠と入れ替え）"}
                    </button>

                    {hasShotAtLeastOne && (
                      <button
                        onClick={handleConfirmToday}
                        className="w-full py-2.5 rounded-xl font-semibold text-xs bg-[#121212] text-white border border-neutral-700 hover:border-neutral-500 transition"
                      >
                        今日の4cutを確定する（空き枠ポーズを反映）
                      </button>
                    )}
                  </>
                ) : (
                  <div className="text-center text-xs text-[#CCFF00] font-semibold py-2 bg-[#121212] rounded-xl border border-neutral-800">
                    ✓ 今日の4cutを公開しました！
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-6 pt-4 border-t border-neutral-900">
              <h2 className="text-sm font-bold text-neutral-300">友達の4cut</h2>

              {mockFriendsPosts.map(({ id, user, photos, date }) => (
                <div
                  key={id}
                  className="bg-[#121212] rounded-2xl p-4 border border-neutral-900 space-y-3 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">@{user}</span>
                    <span className="text-[11px] text-neutral-500">今日</span>
                  </div>

                  <div className="relative">
                    <FourCutStrip
                      photos={photos}
                      date={date}
                      blurred={!hasShotAtLeastOne}
                    />

                    {!hasShotAtLeastOne && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                        <div className="bg-black/85 border border-neutral-800 p-4 rounded-2xl space-y-2.5 max-w-[220px]">
                          <p className="text-xs font-bold text-white leading-snug">
                            今日の4cutを1枚撮ると、友達の投稿が見られます
                          </p>
                          <button
                            onClick={() => openCamera("main")}
                            className="w-full py-2 px-3 rounded-lg bg-[#CCFF00] text-black text-xs font-bold"
                          >
                            今すぐ1枚撮る
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}