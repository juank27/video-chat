"use client";

interface ControlsProps {
  isMuted: boolean;
  isCameraOff: boolean;
  isSharingScreen: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void | Promise<void>;
  onStartScreenShare: () => Promise<void>;
  onStopScreenShare: () => void;
  onLeaveRoom: () => void;
  onToggleChat: () => void;
  isChatOpen: boolean;
  unreadCount?: number;
}

export default function Controls({
  isMuted,
  isCameraOff,
  isSharingScreen,
  onToggleMute,
  onToggleCamera,
  onStartScreenShare,
  onStopScreenShare,
  onLeaveRoom,
  onToggleChat,
  isChatOpen,
  unreadCount = 0,
}: ControlsProps) {
  return (
    <div className="flex items-center justify-center gap-3 py-4 bg-gray-900/80 backdrop-blur-sm border-t border-gray-800">
      {/* Mic */}
      <ControlButton
        onClick={onToggleMute}
        active={!isMuted}
        activeColor="bg-gray-700 hover:bg-gray-600"
        inactiveColor="bg-red-600 hover:bg-red-500"
        label={isMuted ? "Activar micrófono" : "Silenciar"}
      >
        {isMuted ? <MicOffIcon /> : <MicIcon />}
      </ControlButton>

      {/* Camera */}
      <ControlButton
        onClick={onToggleCamera}
        active={!isCameraOff}
        activeColor="bg-gray-700 hover:bg-gray-600"
        inactiveColor="bg-red-600 hover:bg-red-500"
        label={isCameraOff ? "Activar cámara" : "Apagar cámara"}
      >
        {isCameraOff ? <CameraOffIcon /> : <CameraIcon />}
      </ControlButton>

      {/* Screen Share */}
      <ControlButton
        onClick={isSharingScreen ? onStopScreenShare : onStartScreenShare}
        active={!isSharingScreen}
        activeColor="bg-gray-700 hover:bg-gray-600"
        inactiveColor="bg-indigo-600 hover:bg-indigo-500"
        label={isSharingScreen ? "Dejar de compartir" : "Compartir pantalla"}
      >
        <ScreenShareIcon />
      </ControlButton>

      {/* Chat */}
      <div className="relative">
        <ControlButton
          onClick={onToggleChat}
          active={!isChatOpen}
          activeColor="bg-gray-700 hover:bg-gray-600"
          inactiveColor="bg-gray-600 hover:bg-gray-500"
          label="Chat"
        >
          <ChatIcon />
        </ControlButton>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </div>

      {/* Leave */}
      <button
        onClick={onLeaveRoom}
        aria-label="Salir de la llamada"
        className="w-12 h-12 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center transition-colors"
      >
        <PhoneOffIcon />
      </button>
    </div>
  );
}

interface ControlButtonProps {
  onClick: () => void;
  active: boolean;
  activeColor: string;
  inactiveColor: string;
  label: string;
  children: React.ReactNode;
}

function ControlButton({ onClick, active, activeColor, inactiveColor, label, children }: ControlButtonProps) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${active ? activeColor : inactiveColor}`}
    >
      {children}
    </button>
  );
}

function MicIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
  );
}

function MicOffIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" clipRule="evenodd" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
    </svg>
  );
}

function CameraOffIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8zM3 3l18 18" />
    </svg>
  );
}

function ScreenShareIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  );
}

function PhoneOffIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a16.003 16.003 0 0114.995 14.77L18 20h-4l-1-4 2.5-2.5a11.015 11.015 0 00-6-6L7 10H3L1 8a16.003 16.003 0 014-5z" />
    </svg>
  );
}
