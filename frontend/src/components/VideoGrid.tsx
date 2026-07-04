"use client";

import type { Peer } from "@/types";
import VideoTile from "./VideoTile";

interface VideoGridProps {
  peers: Peer[];
  localStream: MediaStream | null;
  localSocketId: string | null;
  localDisplayName?: string;
  isMuted: boolean;
  isCameraOff: boolean;
  isSharingScreen: boolean;
}

function gridClass(total: number): string {
  if (total === 1) return "grid-cols-1";
  if (total <= 4) return "grid-cols-2";
  return "grid-cols-3";
}

function tileHeight(total: number): string {
  if (total === 1) return "h-full";
  if (total <= 2) return "h-full";
  return "h-64";
}

export default function VideoGrid({
  peers,
  localStream,
  localSocketId,
  localDisplayName,
  isMuted,
  isCameraOff,
  isSharingScreen,
}: VideoGridProps) {
  const total = peers.length + 1;

  return (
    <div className={`flex-1 grid ${gridClass(total)} gap-2 p-2 overflow-hidden`}>
      <div className={tileHeight(total)}>
        <VideoTile
          stream={localStream}
          peerId={localSocketId ?? "local"}
          label={localDisplayName}
          isLocal
          isMuted={isMuted}
          isCameraOff={isCameraOff}
          isSharingScreen={isSharingScreen}
        />
      </div>
      {peers.map((peer) => (
        <div key={peer.peerId} className={tileHeight(total)}>
          <VideoTile
            stream={peer.stream}
            peerId={peer.peerId}
            label={peer.displayName}
            isMuted={peer.isMuted}
            isCameraOff={peer.isCameraOff}
          />
        </div>
      ))}
    </div>
  );
}
