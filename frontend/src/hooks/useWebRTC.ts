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

export function useWebRTC(roomId: string, displayName: string): WebRTCState {
  const [peers, setPeers] = useState<Peer[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  // Join with mic muted and camera off — video hardware is only acquired when
  // the user explicitly turns the camera on (keeps the camera LED off).
  const [isMuted, setIsMuted] = useState(true);
  const [isCameraOff, setIsCameraOff] = useState(true);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [localSocketId, setLocalSocketId] = useState<string | null>(null);

  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  // Stores video sender per peer so replaceTrack works even when track is null.
  const videoSenders = useRef<Map<string, RTCRtpSender>>(new Map());
  // One synthetic MediaStream per peer, built from ontrack events. We can't use
  // event.streams[0]: offers created with a track-less transceiver carry no msid,
  // so streams[] arrives empty and the tile would never get anything to render.
  const remoteStreams = useRef<Map<string, MediaStream>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidates = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  // Broadcast current mic/video state to the room. isCameraOff means "no video
  // is being sent" — false while screen sharing even if the camera is off.
  const emitMediaState = useCallback(() => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    const muted = audioTrack ? !audioTrack.enabled : false;
    const videoOff =
      !screenStreamRef.current && cameraTrackRef.current?.readyState !== "live";
    socket.emit("media-state", { roomId, isMuted: muted, isCameraOff: videoOff });
  }, [roomId]);

  const addPeer = useCallback((peerId: string, peerDisplayName?: string) => {
    setPeers((prev) => {
      if (prev.some((p) => p.peerId === peerId)) return prev;
      // Everyone joins muted with camera off; media-state events correct this live.
      return [
        ...prev,
        { peerId, stream: null, displayName: peerDisplayName, isMuted: true, isCameraOff: true },
      ];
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
    remoteStreams.current.delete(peerId);
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string, isOfferer: boolean): RTCPeerConnection => {
      const pc = new RTCPeerConnection(RTC_CONFIG);

      // Always end up with a video sender so replaceTrack works after camera toggle.
      const videoTrack = localStreamRef.current?.getVideoTracks()[0];
      if (videoTrack && localStreamRef.current) {
        const sender = pc.addTrack(videoTrack, localStreamRef.current);
        videoSenders.current.set(peerId, sender);
      } else if (isOfferer) {
        // Camera off — a track-less transceiver so the m-line exists in our offer.
        const transceiver = pc.addTransceiver("video", { direction: "sendrecv" });
        videoSenders.current.set(peerId, transceiver.sender);
      }
      // Answerer with camera off adds NOTHING here: per JSEP only addTrack-created
      // transceivers get associated with incoming m-lines, so a pre-created one
      // would stay orphaned (its sender never transmits) and the negotiated m-line
      // would end up recvonly. The sender is adopted in handleOffer instead, from
      // the transceiver the remote offer creates.

      localStreamRef.current?.getAudioTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });

      pc.ontrack = (event) => {
        let stream = remoteStreams.current.get(peerId);
        if (!stream) {
          stream = new MediaStream();
          remoteStreams.current.set(peerId, stream);
        }
        stream.addTrack(event.track);
        const remoteStream = stream;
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
      socket.emit("join-room", { roomId, displayName: displayName || undefined });
      // Announce our initial muted/camera-off state to peers already in the room.
      emitMediaState();
    }

    async function handleExistingPeers(payload: {
      peers: { socketId: string; displayName?: string }[];
    }) {
      console.log("[WebRTC] existing peers:", payload.peers);
      for (const peer of payload.peers) {
        addPeer(peer.socketId, peer.displayName);
        const pc = createPeerConnection(peer.socketId, true);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("offer", { targetSocketId: peer.socketId, offer });
      }
    }

    function handleUserJoined(payload: { socketId: string; displayName?: string }) {
      console.log("[WebRTC] user joined:", payload.socketId);
      addPeer(payload.socketId, payload.displayName);
      if (!peerConnections.current.has(payload.socketId)) {
        createPeerConnection(payload.socketId, false);
      }
      // Re-broadcast our state so the newcomer sees mic/camera badges correctly.
      emitMediaState();
    }

    async function handleOffer(payload: { fromSocketId: string; offer: RTCSessionDescriptionInit }) {
      console.log("[WebRTC] received offer from:", payload.fromSocketId);
      const { fromSocketId, offer } = payload;
      let pc = peerConnections.current.get(fromSocketId);
      if (!pc) {
        addPeer(fromSocketId);
        pc = createPeerConnection(fromSocketId, false);
      }
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      // Adopt the video transceiver the remote offer created (or associated) as
      // our sender for this peer, and force sendrecv so the answered m-line lets
      // us transmit when the camera turns on later — all without renegotiation.
      const videoTransceiver = pc
        .getTransceivers()
        .find((t) => t.receiver.track.kind === "video");
      if (videoTransceiver) {
        videoTransceiver.direction = "sendrecv";
        videoSenders.current.set(fromSocketId, videoTransceiver.sender);
      }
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

    function handleMediaState(payload: { socketId: string; isMuted: boolean; isCameraOff: boolean }) {
      setPeers((prev) =>
        prev.map((p) =>
          p.peerId === payload.socketId
            ? { ...p, isMuted: payload.isMuted, isCameraOff: payload.isCameraOff }
            : p,
        ),
      );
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
    socket.on("media-state", handleMediaState);
    socket.on("user-left", handleUserLeft);
    socket.on("relay-error", handleRelayError);
    socket.on("error", handleServerError);

    async function init() {
      // Audio only — the camera is acquired on demand in toggleCamera so its
      // LED stays off until the user turns it on. Mic starts disabled (muted).
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      stream.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
      localStreamRef.current = stream;
      cameraTrackRef.current = null;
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
      socket.off("media-state", handleMediaState);
      socket.off("user-left", handleUserLeft);
      socket.off("relay-error", handleRelayError);
      socket.off("error", handleServerError);

      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerConnections.current.forEach((pc) => pc.close());
      peerConnections.current.clear();
      videoSenders.current.clear();
      pendingCandidates.current.clear();
      remoteStreams.current.clear();

      socket.disconnect();
    };
  }, [roomId, displayName, addPeer, removePeer, createPeerConnection, drainCandidates, emitMediaState]);

  const toggleMute = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsMuted(!track.enabled);
    emitMediaState();
  }, [emitMediaState]);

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
      emitMediaState();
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
        emitMediaState();
      } catch (err) {
        console.error("[Camera] failed to restart:", err);
      }
    }
  }, [isCameraOff, emitMediaState]);

  const startScreenShare = useCallback(async () => {
    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    screenStreamRef.current = screenStream;
    const screenTrack = screenStream.getVideoTracks()[0];

    for (const sender of videoSenders.current.values()) {
      await sender.replaceTrack(screenTrack);
    }

    setIsSharingScreen(true);
    emitMediaState();
    screenTrack.onended = () => stopScreenShare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emitMediaState]);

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
    emitMediaState();
  }, [emitMediaState]);

  const leaveRoom = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    peerConnections.current.forEach((pc) => pc.close());
    peerConnections.current.clear();
    videoSenders.current.clear();
    pendingCandidates.current.clear();
    remoteStreams.current.clear();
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
