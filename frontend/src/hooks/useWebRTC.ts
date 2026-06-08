"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { socket } from "@/lib/socket";
import type { Peer, WebRTCState } from "@/types";

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function useWebRTC(roomId: string): WebRTCState {
  const [peers, setPeers] = useState<Peer[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [localSocketId, setLocalSocketId] = useState<string | null>(null);

  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  // Stores video sender per peer so replaceTrack works even when track is null.
  const videoSenders = useRef<Map<string, RTCRtpSender>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidates = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const addPeer = useCallback((peerId: string) => {
    setPeers((prev) => {
      if (prev.some((p) => p.peerId === peerId)) return prev;
      return [...prev, { peerId, stream: null, isMuted: false, isCameraOff: false }];
    });
  }, []);

  const removePeer = useCallback((peerId: string) => {
    setPeers((prev) => prev.filter((p) => p.peerId !== peerId));
    const pc = peerConnections.current.get(peerId);
    if (pc) {
      pc.close();
      peerConnections.current.delete(peerId);
    }
    pendingCandidates.current.delete(peerId);
    videoSenders.current.delete(peerId);
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const pc = new RTCPeerConnection(RTC_CONFIG);

      // Always create a video sender so replaceTrack works after camera toggle.
      const videoTrack = localStreamRef.current?.getVideoTracks()[0];
      if (videoTrack && localStreamRef.current) {
        const sender = pc.addTrack(videoTrack, localStreamRef.current);
        videoSenders.current.set(peerId, sender);
      } else {
        // Camera is off — use a transceiver with no track so the m-line still exists.
        const transceiver = pc.addTransceiver("video", { direction: "sendrecv" });
        videoSenders.current.set(peerId, transceiver.sender);
      }

      localStreamRef.current?.getAudioTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        setPeers((prev) =>
          prev.map((p) => (p.peerId === peerId ? { ...p, stream: remoteStream } : p)),
        );
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit("ice-candidate", {
            targetSocketId: peerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        console.log(`[WebRTC] ${peerId} → ${pc.connectionState}`);
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          removePeer(peerId);
        }
      };

      peerConnections.current.set(peerId, pc);
      return pc;
    },
    [removePeer],
  );

  const drainCandidates = useCallback(
    async (peerId: string, pc: RTCPeerConnection) => {
      const buffered = pendingCandidates.current.get(peerId) ?? [];
      for (const c of buffered) {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      }
      pendingCandidates.current.set(peerId, []);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    // Defined at effect scope so cleanup can remove the exact reference.
    function onJoin() {
      console.log("[WebRTC] socket connected, joining room", roomId, "as", socket.id);
      setLocalSocketId(socket.id ?? null);
      socket.emit("join-room", { roomId });
    }

    async function handleExistingPeers(payload: { peers: string[] }) {
      console.log("[WebRTC] existing peers:", payload.peers);
      for (const peerId of payload.peers) {
        addPeer(peerId);
        const pc = createPeerConnection(peerId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("offer", { targetSocketId: peerId, offer });
      }
    }

    function handleUserJoined(payload: { socketId: string }) {
      console.log("[WebRTC] user joined:", payload.socketId);
      addPeer(payload.socketId);
      if (!peerConnections.current.has(payload.socketId)) {
        createPeerConnection(payload.socketId);
      }
    }

    async function handleOffer(payload: { fromSocketId: string; offer: RTCSessionDescriptionInit }) {
      console.log("[WebRTC] received offer from:", payload.fromSocketId);
      const { fromSocketId, offer } = payload;
      let pc = peerConnections.current.get(fromSocketId);
      if (!pc) {
        addPeer(fromSocketId);
        pc = createPeerConnection(fromSocketId);
      }
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await drainCandidates(fromSocketId, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("answer", { targetSocketId: fromSocketId, answer });
    }

    async function handleAnswer(payload: { fromSocketId: string; answer: RTCSessionDescriptionInit }) {
      console.log("[WebRTC] received answer from:", payload.fromSocketId);
      const pc = peerConnections.current.get(payload.fromSocketId);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
      await drainCandidates(payload.fromSocketId, pc);
    }

    async function handleIceCandidate(payload: { fromSocketId: string; candidate: RTCIceCandidateInit }) {
      const pc = peerConnections.current.get(payload.fromSocketId);
      if (pc && pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      } else {
        const buf = pendingCandidates.current.get(payload.fromSocketId) ?? [];
        buf.push(payload.candidate);
        pendingCandidates.current.set(payload.fromSocketId, buf);
      }
    }

    function handleUserLeft(payload: { socketId: string }) {
      console.log("[WebRTC] user left:", payload.socketId);
      removePeer(payload.socketId);
    }

    function handleRelayError(payload: { event: string; targetSocketId: string; reason: string }) {
      console.error("[WebRTC] relay-error:", payload);
    }

    function handleServerError(payload: { message: string }) {
      console.error("[WebRTC] server error:", payload.message);
    }

    socket.on("existing-peers", handleExistingPeers);
    socket.on("user-joined", handleUserJoined);
    socket.on("offer", handleOffer);
    socket.on("answer", handleAnswer);
    socket.on("ice-candidate", handleIceCandidate);
    socket.on("user-left", handleUserLeft);
    socket.on("relay-error", handleRelayError);
    socket.on("error", handleServerError);

    async function init() {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
      setLocalStream(stream);

      if (socket.connected) {
        onJoin();
      } else {
        // socket.once: join-room is emitted exactly once per connection.
        socket.once("connect", onJoin);
        socket.connect();
      }
    }

    init().catch(console.error);

    return () => {
      cancelled = true;

      socket.off("connect", onJoin);
      socket.off("existing-peers", handleExistingPeers);
      socket.off("user-joined", handleUserJoined);
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off("ice-candidate", handleIceCandidate);
      socket.off("user-left", handleUserLeft);
      socket.off("relay-error", handleRelayError);
      socket.off("error", handleServerError);

      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerConnections.current.forEach((pc) => pc.close());
      peerConnections.current.clear();
      videoSenders.current.clear();
      pendingCandidates.current.clear();

      socket.disconnect();
    };
  }, [roomId, addPeer, removePeer, createPeerConnection, drainCandidates]);

  const toggleMute = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsMuted(!track.enabled);
  }, []);

  const toggleCamera = useCallback(async () => {
    if (!isCameraOff) {
      // ── Turn OFF ─────────────────────────────────────────────────────────
      const videoTrack = localStreamRef.current?.getVideoTracks()[0];

      // Stop sending to all peers
      for (const sender of videoSenders.current.values()) {
        await sender.replaceTrack(null);
      }

      if (videoTrack) {
        localStreamRef.current?.removeTrack(videoTrack);
        videoTrack.stop(); // Releases hardware → LED off
        cameraTrackRef.current = null;
      }

      // New stream reference forces VideoTile useEffect to re-run
      const audioTracks = localStreamRef.current?.getAudioTracks() ?? [];
      const noVideoStream = new MediaStream(audioTracks);
      localStreamRef.current = noVideoStream;
      setLocalStream(noVideoStream);
      setIsCameraOff(true);
    } else {
      // ── Turn ON ──────────────────────────────────────────────────────────
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newVideoTrack = camStream.getVideoTracks()[0];

        // New stream reference forces VideoTile useEffect to re-run with video
        const audioTracks = localStreamRef.current?.getAudioTracks() ?? [];
        const withVideoStream = new MediaStream([...audioTracks, newVideoTrack]);
        localStreamRef.current = withVideoStream;
        cameraTrackRef.current = newVideoTrack;
        setLocalStream(withVideoStream);

        // Resume sending to all peers
        for (const sender of videoSenders.current.values()) {
          await sender.replaceTrack(newVideoTrack);
        }

        setIsCameraOff(false);
      } catch (err) {
        console.error("[Camera] failed to restart:", err);
      }
    }
  }, [isCameraOff]);

  const startScreenShare = useCallback(async () => {
    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    screenStreamRef.current = screenStream;
    const screenTrack = screenStream.getVideoTracks()[0];

    for (const sender of videoSenders.current.values()) {
      await sender.replaceTrack(screenTrack);
    }

    setIsSharingScreen(true);
    screenTrack.onended = () => stopScreenShare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;

    // Restore camera if it was live; otherwise leave null (camera was off).
    const cameraTrack = cameraTrackRef.current;
    const restoreTrack = cameraTrack?.readyState === "live" ? cameraTrack : null;
    for (const sender of videoSenders.current.values()) {
      sender.replaceTrack(restoreTrack);
    }

    setIsSharingScreen(false);
  }, []);

  const leaveRoom = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    peerConnections.current.forEach((pc) => pc.close());
    peerConnections.current.clear();
    videoSenders.current.clear();
    pendingCandidates.current.clear();
    socket.emit("leave-room");
    socket.disconnect();
    setPeers([]);
    setLocalStream(null);
    localStreamRef.current = null;
  }, []);

  return {
    peers,
    localStream,
    isMuted,
    isCameraOff,
    isSharingScreen,
    localSocketId,
    toggleMute,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    leaveRoom,
  };
}
