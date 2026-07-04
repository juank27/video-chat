"use client";

import { useEffect, useRef } from "react";

interface VideoTileProps {
  stream: MediaStream | null;
  peerId: string;
  isLocal?: boolean;
  isMuted?: boolean;
  isCameraOff?: boolean;
  isSharingScreen?: boolean;
  label?: string;
}

export default function VideoTile({
  stream,
  peerId,
  isLocal = false,
  isMuted = false,
  isCameraOff = false,
  isSharingScreen = false,
  label,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
    return () => {
      if (el) el.srcObject = null;
    };
  }, [stream]);

  return (
    <div className="relative w-full h-full bg-gray-800 rounded-xl overflow-hidden flex items-center justify-center">
      {/* Avatar placeholder shown on top when camera is off */}
      {isCameraOff && !isSharingScreen && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400 z-10">
          <div className="w-16 h-16 rounded-full bg-gray-700 flex items-center justify-center text-2xl font-bold text-white">
            {(label ?? peerId).slice(0, 2).toUpperCase()}
          </div>
          <span className="text-sm">Cámara apagada</span>
        </div>
      )}

      {/* Video element always stays mounted so srcObject is never lost on remount */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        {...(isLocal ? { muted: true } : {})}
        className={`w-full h-full object-cover${isLocal && !isSharingScreen ? " video-mirror" : ""}${isCameraOff && !isSharingScreen ? " invisible" : ""}`}
      />

      {/* Label */}
      <div className="absolute bottom-2 left-2 bg-black/50 rounded px-2 py-0.5 text-xs text-white">
        {isLocal ? (label ? `${label} (Tú)` : "Tú") : (label ?? peerId.slice(0, 8))}
      </div>

      {/* Status badges */}
      <div className="absolute top-2 right-2 flex gap-1">
        {isMuted && (
          <span className="bg-red-600/80 rounded-full p-1" title="Silenciado">
            <MicOffIcon />
          </span>
        )}
        {isCameraOff && (
          <span className="bg-red-600/80 rounded-full p-1" title="Cámara apagada">
            <CameraOffIcon />
          </span>
        )}
      </div>
    </div>
  );
}

function MicOffIcon() {
  return (
    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6" />
      <path d="M17 16.95A7 7 0 015 12v-2m14 0v2a7 7 0 01-.11 1.23M12 20v4M8 20h8" />
    </svg>
  );
}

function CameraOffIcon() {
  return (
    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M21 21H3a2 2 0 01-2-2V8a2 2 0 012-2h3m3-3h6l2 3h4a2 2 0 012 2v9.34" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}
