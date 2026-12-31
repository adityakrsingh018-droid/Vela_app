import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  History,
  Laptop,
  Link2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorUp,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  ShieldCheck,
  Signal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getSocket } from '../lib/socket';
import { CallParticipant, CallQualityMode, useVelaStore } from '../store/useVelaStore';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

type ActiveDrawer = null | 'participants' | 'history' | 'notes';
type ActivePopover = null | 'e2ee' | 'quality' | 'link' | 'transfer';

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function buildSafetyFingerprint(seed: string): string[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const blocks: string[] = [];
  for (let b = 0; b < 12; b += 1) {
    hash ^= b * 97 + 13;
    hash = Math.imul(hash, 16777619);
    blocks.push(String(Math.abs(hash) % 100000).padStart(5, '0'));
  }
  return blocks;
}

function generateCallRoomLink(): string {
  const code = Math.random().toString(36).slice(2, 8) + '-' + Math.random().toString(36).slice(2, 6);
  return `https://vela.app/call/${code}`;
}

const QUALITY_OPTIONS: {
  id: CallQualityMode;
  label: string;
  desc: string;
  bitrate: string;
}[] = [
  { id: 'auto', label: 'Auto', desc: 'Adapts dynamically to network', bitrate: 'Adaptive' },
  { id: 'hd', label: 'HD', desc: '1080p video & crisp wideband audio', bitrate: '2.4 Mbps' },
  { id: 'data_saver', label: 'Data Saver', desc: 'Optimized for low-bandwidth mobile', bitrate: '180 kbps' },
];

export function CallModal() {
  const activeCall = useVelaStore((s) => s.activeCall);
  const incomingCallSignal = useVelaStore((s) => s.incomingCallSignal);
  const callHistory = useVelaStore((s) => s.callHistory);
  const contacts = useVelaStore((s) => s.contacts);
  const me = useVelaStore((s) => s.me);
  const theme = useVelaStore((s) => s.theme);

  const acceptCall = useVelaStore((s) => s.acceptCall);
  const setActiveCallConnected = useVelaStore((s) => s.setActiveCallConnected);
  const endCall = useVelaStore((s) => s.endCall);
  const endCallSilent = useVelaStore((s) => s.endCallSilent);
  const startCall = useVelaStore((s) => s.startCall);
  const toggleCallMute = useVelaStore((s) => s.toggleCallMute);
  const toggleCallCamera = useVelaStore((s) => s.toggleCallCamera);
  const toggleCallFacingMode = useVelaStore((s) => s.toggleCallFacingMode);
  const toggleCallSpeaker = useVelaStore((s) => s.toggleCallSpeaker);
  const toggleCallScreenShare = useVelaStore((s) => s.toggleCallScreenShare);
  const toggleCallMinimize = useVelaStore((s) => s.toggleCallMinimize);
  const setCallQualityMode = useVelaStore((s) => s.setCallQualityMode);
  const transferCallToDevice = useVelaStore((s) => s.transferCallToDevice);
  const toggleParticipantMute = useVelaStore((s) => s.toggleParticipantMute);
  const toggleParticipantPin = useVelaStore((s) => s.toggleParticipantPin);
  const inviteCallParticipant = useVelaStore((s) => s.inviteCallParticipant);
  const addCallTranscriptNote = useVelaStore((s) => s.addCallTranscriptNote);
  const clearCallHistory = useVelaStore((s) => s.clearCallHistory);
  const showToast = useVelaStore((s) => s.showToast);

  const [elapsed, setElapsed] = useState(0);
  const [drawer, setDrawer] = useState<ActiveDrawer>(null);
  const [popover, setPopover] = useState<ActivePopover>(null);
  const [noteInput, setNoteInput] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'missed'>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedFingerprint, setCopiedFingerprint] = useState(false);
  const [verifiedE2ee, setVerifiedE2ee] = useState(false);
  const [customLink, setCustomLink] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [hasLocalVideo, setHasLocalVideo] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const callIdRef = useRef<string | null>(null);
  const offerSentRef = useRef(false);

  const isDark = theme === 'dark';

  const cleanupMediaAndPeer = () => {
    pendingIceRef.current = [];
    offerSentRef.current = false;
    callIdRef.current = null;
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore close errors
      }
      pcRef.current = null;
    }
    remoteStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setHasRemoteVideo(false);
    setHasLocalVideo(false);
    setMediaNotice(null);
  };

  const acquireLocalMedia = async (wantVideo: boolean, facing: 'user' | 'environment') => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Camera & microphone unavailable in this browser.');
      return null;
    }
    if (wantVideo) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { facingMode: facing },
        });
        setMediaNotice(null);
        setHasLocalVideo(stream.getVideoTracks().length > 0);
        return stream;
      } catch {
        // Gracefully degrade to audio-only
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
          setMediaNotice('Camera unavailable — continuing with audio only.');
          setHasLocalVideo(false);
          return audioOnly;
        } catch {
          setMediaNotice('Microphone/camera permission denied — signaling active without local media.');
          setHasLocalVideo(false);
          return null;
        }
      }
    }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMediaNotice(null);
      setHasLocalVideo(false);
      return audioStream;
    } catch {
      setMediaNotice('Microphone permission denied — you can still listen or reconnect.');
      setHasLocalVideo(false);
      return null;
    }
  };

  const createPeerConnection = (peerId: string, callId: string, callType: 'audio' | 'video') => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
    }
    const pc = new RTCPeerConnection(ICE_SERVERS);
    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      getSocket()?.emit('call:ice', {
        callId,
        fromUserId: me.id,
        toUserId: peerId,
        type: callType === 'video' ? 'video' : 'voice',
        candidate: ev.candidate.toJSON(),
      });
    };

    pc.ontrack = (ev) => {
      ev.streams[0]?.getTracks().forEach((track) => {
        if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
          remoteStream.addTrack(track);
        }
      });
      if (!ev.streams[0]) {
        remoteStream.addTrack(ev.track);
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
      if (remoteStream.getVideoTracks().length > 0) {
        setHasRemoteVideo(true);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setActiveCallConnected();
      } else if (pc.connectionState === 'failed') {
        setMediaNotice('Peer connection lost — check network or retry.');
      }
    };

    pcRef.current = pc;
    return pc;
  };

  const flushPendingIce = async (pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.splice(0);
    for (const c of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore stale ICE candidate
      }
    }
  };

  // Attach socket signaling listeners while a call is active
  useEffect(() => {
    if (!activeCall) {
      cleanupMediaAndPeer();
      return;
    }
    const sock = getSocket();
    if (!sock) return;

    const onAnswer = async (payload: { callId?: string; fromUserId?: string; sdp?: RTCSessionDescriptionInit }) => {
      const pc = pcRef.current;
      if (!pc || !payload?.sdp) return;
      if (callIdRef.current && payload.callId && payload.callId !== callIdRef.current) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingIce(pc);
        setActiveCallConnected();
      } catch {
        setMediaNotice('Could not complete WebRTC answer handshake.');
      }
    };

    const onIce = async (payload: { callId?: string; candidate?: RTCIceCandidateInit }) => {
      if (!payload?.candidate) return;
      if (callIdRef.current && payload.callId && payload.callId !== callIdRef.current) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // ignore
        }
      } else {
        pendingIceRef.current.push(payload.candidate);
      }
    };

    const onRemoteEnd = (payload: { callId?: string }) => {
      if (callIdRef.current && payload?.callId && payload.callId !== callIdRef.current) return;
      showToast('Call ended');
      cleanupMediaAndPeer();
      endCallSilent();
    };

    const onRemoteReject = (payload: { callId?: string }) => {
      if (callIdRef.current && payload?.callId && payload.callId !== callIdRef.current) return;
      showToast('Call declined');
      cleanupMediaAndPeer();
      endCallSilent();
    };

    sock.on('call:answer', onAnswer);
    sock.on('call:ice', onIce);
    sock.on('call:end', onRemoteEnd);
    sock.on('call:reject', onRemoteReject);

    return () => {
      sock.off('call:answer', onAnswer);
      sock.off('call:ice', onIce);
      sock.off('call:end', onRemoteEnd);
      sock.off('call:reject', onRemoteReject);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCall?.contactId, activeCall?.direction]);

  // Outgoing call: acquire media, create PeerConnection, emit real call:offer
  useEffect(() => {
    if (!activeCall || activeCall.direction !== 'outgoing' || activeCall.status !== 'ringing') return;
    if (offerSentRef.current) return;
    offerSentRef.current = true;

    let cancelled = false;
    const peerId = activeCall.contactId;
    const callType = activeCall.type;
    const derivedCallId =
      activeCall.callLink?.split('call=')[1]?.split('&')[0] ||
      `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    callIdRef.current = derivedCallId;

    void (async () => {
      const pc = createPeerConnection(peerId, derivedCallId, callType);
      const stream = await acquireLocalMedia(callType === 'video', activeCall.facingMode || 'user');
      if (cancelled) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      if (stream) {
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }
      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: callType === 'video',
        });
        await pc.setLocalDescription(offer);
        getSocket()?.emit('call:offer', {
          callId: derivedCallId,
          fromUserId: me.id,
          toUserId: peerId,
          type: callType === 'video' ? 'video' : 'voice',
          sdp: offer,
        });
      } catch {
        setMediaNotice('Failed to initialize WebRTC offer.');
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCall?.contactId, activeCall?.direction, activeCall?.status]);

  // Incoming call: Accept handler acquires media, sets remote offer, emits real call:answer
  const handleAcceptIncomingCall = async () => {
    if (!activeCall) return;
    const peerId = incomingCallSignal?.fromUserId || activeCall.contactId;
    const callType = activeCall.type;
    const callId = incomingCallSignal?.callId || `call-${Date.now()}`;
    callIdRef.current = callId;
    acceptCall();

    const pc = createPeerConnection(peerId, callId, callType);
    const stream = await acquireLocalMedia(callType === 'video', activeCall.facingMode || 'user');
    if (stream) {
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    }

    const remoteOffer = incomingCallSignal?.sdp as RTCSessionDescriptionInit | undefined;
    if (remoteOffer && remoteOffer.type) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(remoteOffer));
        await flushPendingIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        getSocket()?.emit('call:answer', {
          callId,
          chatId: incomingCallSignal?.chatId,
          fromUserId: me.id,
          toUserId: peerId,
          type: callType === 'video' ? 'video' : 'voice',
          sdp: answer,
        });
      } catch {
        setMediaNotice('WebRTC answer negotiation failed.');
      }
    }
  };

  // Sync mute state to real audio track
  useEffect(() => {
    if (!localStreamRef.current || !activeCall) return;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !activeCall.muted;
    });
  }, [activeCall?.muted]);

  // Sync camera off state to real video track
  useEffect(() => {
    if (!localStreamRef.current || !activeCall) return;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = !activeCall.cameraOff;
    });
  }, [activeCall?.cameraOff]);

  // Sync screen share via getDisplayMedia
  const handleToggleScreenShare = async () => {
    if (!activeCall) return;
    if (activeCall.screenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      const videoSender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (camTrack && videoSender) {
        try {
          await videoSender.replaceTrack(camTrack);
        } catch {
          // ignore
        }
      }
      toggleCallScreenShare();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast('Screen sharing is not supported in this browser');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = displayStream;
      const screenTrack = displayStream.getVideoTracks()[0];
      if (screenTrack) {
        screenTrack.onended = () => {
          const camTrack = localStreamRef.current?.getVideoTracks()[0];
          const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
          if (camTrack && sender) void sender.replaceTrack(camTrack).catch(() => {});
          screenStreamRef.current = null;
          if (useVelaStore.getState().activeCall?.screenSharing) {
            toggleCallScreenShare();
          }
        };
        const videoSender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(screenTrack);
        } else {
          pcRef.current?.addTrack(screenTrack, displayStream);
        }
      }
      toggleCallScreenShare();
    } catch {
      showToast('Screen sharing cancelled or denied');
    }
  };

  // Switch front/rear camera track cleanly when available
  const handleSwitchCamera = async () => {
    if (!activeCall) return;
    const nextFacing = activeCall.facingMode === 'environment' ? 'user' : 'environment';
    toggleCallFacingMode();
    if (localStreamRef.current && navigator.mediaDevices?.getUserMedia) {
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing },
        });
        const newTrack = newStream.getVideoTracks()[0];
        if (newTrack) {
          const oldTrack = localStreamRef.current.getVideoTracks()[0];
          if (oldTrack) {
            localStreamRef.current.removeTrack(oldTrack);
            oldTrack.stop();
          }
          localStreamRef.current.addTrack(newTrack);
          const videoSender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
          if (videoSender) await videoSender.replaceTrack(newTrack);
          if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
          setHasLocalVideo(true);
        }
        showToast(`Switched to ${nextFacing === 'user' ? 'front' : 'rear'} camera`);
      } catch {
        showToast(`Preferred camera: ${nextFacing === 'user' ? 'front' : 'rear'}`);
      }
    } else {
      showToast(`Switched to ${nextFacing === 'user' ? 'front' : 'rear'} camera`);
    }
  };

  const handleEndCall = () => {
    cleanupMediaAndPeer();
    endCall();
  };

  useEffect(() => {
    return () => {
      cleanupMediaAndPeer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Timer for connected calls
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected' || !activeCall.startedAt) {
      setElapsed(0);
      return;
    }
    const tick = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - (activeCall.startedAt || Date.now())) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeCall?.status, activeCall?.startedAt]);

  // Reset per-call local UI state when call changes/ends
  useEffect(() => {
    if (!activeCall) {
      setDrawer(null);
      setPopover(null);
      setCustomLink(null);
      setRemovedIds([]);
      setVerifiedE2ee(false);
    }
  }, [activeCall?.contactId, activeCall]);

  // Escape key: close popover/drawer first, then minimize active call or decline incoming
  useEffect(() => {
    if (!activeCall) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (popover) {
        setPopover(null);
      } else if (drawer) {
        setDrawer(null);
      } else if (activeCall.status === 'connected' && !activeCall.minimized) {
        toggleCallMinimize();
      } else if (activeCall.status === 'incoming') {
        handleEndCall();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCall, popover, drawer, toggleCallMinimize]);

  const fingerprintBlocks = useMemo(() => {
    if (!activeCall) return [];
    return buildSafetyFingerprint(`${me.handle}:${activeCall.contactId}:${activeCall.contactName}`);
  }, [activeCall?.contactId, activeCall?.contactName, me.handle]);

  const missedCalls = useMemo(
    () => callHistory.filter((c) => c.direction === 'missed'),
    [callHistory]
  );

  if (!activeCall) return null;

  const isVideo = activeCall.type === 'video';
  const qualityMode: CallQualityMode = activeCall.qualityMode || 'auto';
  const facingMode = activeCall.facingMode || 'user';
  const speakerOn = activeCall.speakerOn !== false;
  const currentCallLink = customLink || activeCall.callLink || generateCallRoomLink();

  const rawParticipants: CallParticipant[] =
    activeCall.participants && activeCall.participants.length > 0
      ? activeCall.participants
      : [
          {
            id: activeCall.contactId,
            name: activeCall.contactName,
            avatarColor: activeCall.avatarColor,
            muted: false,
            cameraOff: activeCall.cameraOff,
            isSpeaking: activeCall.status === 'connected',
          },
        ];

  const participants = rawParticipants.filter((p) => !removedIds.includes(p.id));
  const isGroupCall = Boolean(activeCall.isGroup || participants.length > 1);
  const pinnedParticipant = participants.find((p) => p.pinned) || null;
  const invitableContacts = contacts.filter(
    (c) => !c.isAI && c.id !== 'me' && !participants.some((p) => p.id === c.id)
  );

  const qualityColor =
    qualityMode === 'data_saver'
      ? 'text-amber-400'
      : activeCall.quality === 'excellent'
        ? 'text-emerald-400'
        : activeCall.quality === 'good'
          ? 'text-amber-400'
          : 'text-rose-400';

  const qualityLabel =
    qualityMode === 'hd'
      ? 'HD · 1080p'
      : qualityMode === 'data_saver'
        ? 'Data Saver'
        : `Auto · ${activeCall.quality}`;

  const transferDevices =
    me.linkedDevices && me.linkedDevices.length > 0
      ? me.linkedDevices
      : [
          { id: 'web', name: 'Vela Web', platform: 'Browser', location: 'Local', lastActive: 'Now', current: true, trusted: true },
          { id: 'desktop', name: 'Vela Desktop', platform: 'Electron', location: 'Local', lastActive: '2h ago', trusted: true },
          { id: 'mobile', name: 'Vela Mobile', platform: 'iOS / Android', location: 'Local', lastActive: 'Today', trusted: true },
          { id: 'tablet', name: 'Vela Tablet', platform: 'iPadOS', location: 'Local', lastActive: '2d ago', trusted: true },
        ];

  const displayedHistory = historyFilter === 'missed' ? missedCalls : callHistory;

  const copyText = (text: string, label: string, onDone: () => void) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    onDone();
    showToast(label);
  };

  const handleAddNote = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = noteInput.trim();
    const content =
      trimmed ||
      `[${formatDuration(elapsed)}] Key takeaway captured during call with ${activeCall.contactName}.`;
    addCallTranscriptNote(content);
    setNoteInput('');
    showToast('Saved transcript note');
  };

  const handleGenerateAiNote = () => {
    const summary = `[${formatDuration(elapsed)}] AI Note: Action items aligned with ${
      isGroupCall ? `${participants.length} participants` : activeCall.contactName
    }. Follow up in chat with timeline.`;
    addCallTranscriptNote(summary);
    showToast('Added AI call note');
  };

  const handleRemoveParticipant = (participantId: string, name: string) => {
    setRemovedIds((prev) => [...prev, participantId]);
    showToast(`Removed ${name} from call`);
  };

  const deviceIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('mobile') || lower.includes('phone')) return <Smartphone className="h-4 w-4" />;
    if (lower.includes('tablet') || lower.includes('ipad')) return <Tablet className="h-4 w-4" />;
    if (lower.includes('desktop') || lower.includes('electron')) return <Laptop className="h-4 w-4" />;
    return <Monitor className="h-4 w-4" />;
  };

  // Surface classes respecting dark/light mode while keeping Midnight Blue + Mint Teal identity
  const panelSurface = isDark
    ? 'border-white/15 bg-slate-950/90 text-white'
    : 'border-slate-200/90 bg-white/95 text-slate-900';
  const panelMutedText = isDark ? 'text-slate-300' : 'text-slate-600';
  const panelBorder = isDark ? 'border-white/10' : 'border-slate-200';
  const chipBg = isDark
    ? 'bg-white/10 text-white hover:bg-white/20'
    : 'bg-slate-100 text-slate-800 hover:bg-slate-200';

  // ---------------------------------------------------------------------------
  // Minimized floating PiP controls (Feature #15)
  // ---------------------------------------------------------------------------
  if (activeCall.minimized && activeCall.status !== 'incoming') {
    return (
      <div
        role="region"
        aria-label={`Minimized call with ${activeCall.contactName}`}
        className="fixed bottom-20 right-3 z-50 md:bottom-6 md:right-6 flex max-w-[calc(100vw-1.5rem)] items-center gap-2.5 rounded-2xl border border-[#14B8A6]/40 bg-[#0F172A]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-xl"
      >
        <button
          type="button"
          onClick={toggleCallMinimize}
          aria-label="Expand call overlay"
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ring-2 ring-[#14B8A6]/60"
          style={{ backgroundColor: activeCall.avatarColor }}
        >
          {getInitials(activeCall.contactName)}
          {activeCall.status === 'connected' && (
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0F172A] bg-emerald-400" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">
            {isGroupCall ? `${activeCall.contactName} (${participants.length})` : activeCall.contactName}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5EEAD4]">
            <Signal className={`h-3 w-3 shrink-0 ${qualityColor}`} aria-hidden="true" />
            <span className="truncate">
              {activeCall.status === 'connected' ? formatDuration(elapsed) : 'Ringing…'}
              {activeCall.transferredDevice ? ` · ${activeCall.transferredDevice}` : ''}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleCallMute}
            aria-label={activeCall.muted ? 'Unmute microphone' : 'Mute microphone'}
            className={`rounded-full p-2 transition ${
              activeCall.muted
                ? 'bg-rose-500/90 text-white hover:bg-rose-600'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {activeCall.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
          {isVideo && (
            <button
              type="button"
              onClick={toggleCallCamera}
              aria-label={activeCall.cameraOff ? 'Turn camera on' : 'Turn camera off'}
              className={`rounded-full p-2 transition ${
                activeCall.cameraOff
                  ? 'bg-white text-[#0F172A] hover:bg-slate-200'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {activeCall.cameraOff ? <VideoOff className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={toggleCallMinimize}
            aria-label="Expand call overlay"
            className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleEndCall}
            aria-label="End call"
            className="rounded-full bg-rose-600 p-2 text-white transition hover:bg-rose-500"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Incoming call notification modal (Feature #3)
  // ---------------------------------------------------------------------------
  if (activeCall.status === 'incoming') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Incoming ${activeCall.type} call from ${activeCall.contactName}`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      >
        <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-[#1E3A8A] via-[#13295E] to-[#0F172A] p-7 text-center text-white shadow-2xl">
          <div className="mb-4 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#5EEAD4]">
              <PhoneIncoming className="h-3.5 w-3.5" aria-hidden="true" />
              Incoming {isGroupCall ? 'Group ' : ''}
              {isVideo ? 'Video' : 'Voice'} Call
            </span>
          </div>

          <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full ring-4 ring-[#14B8A6]/45 ring-offset-4 ring-offset-[#13295E] animate-pulse">
            <div
              className="flex h-full w-full items-center justify-center rounded-full text-2xl font-bold shadow-lg"
              style={{ backgroundColor: activeCall.avatarColor }}
            >
              {getInitials(activeCall.contactName)}
            </div>
          </div>

          <h2 className="text-2xl font-bold tracking-tight">{activeCall.contactName}</h2>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
            End-to-end encrypted Vela Call
          </p>

          <div className="mt-8 flex items-center justify-center gap-8">
            <button
              type="button"
              onClick={handleEndCall}
              aria-label="Decline incoming call"
              className="group flex flex-col items-center gap-2"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg transition group-hover:scale-105 group-hover:bg-rose-500">
                <PhoneOff className="h-6 w-6" />
              </span>
              <span className="text-xs font-medium text-slate-200">Decline</span>
            </button>

            <button
              type="button"
              onClick={() => void handleAcceptIncomingCall()}
              aria-label="Accept incoming call"
              className="group flex flex-col items-center gap-2"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#14B8A6] text-[#0F172A] shadow-lg transition group-hover:scale-105 group-hover:bg-[#2DD4BF]">
                {isVideo ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
              </span>
              <span className="text-xs font-medium text-slate-200">Accept</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Full active call overlay (Features #1-#17)
  // ---------------------------------------------------------------------------
  const toggleDrawer = (target: ActiveDrawer) => {
    setPopover(null);
    setDrawer((curr) => (curr === target ? null : target));
  };

  const togglePopover = (target: ActivePopover) => {
    setPopover((curr) => (curr === target ? null : target));
  };

  const gridColsClass =
    participants.length <= 1
      ? 'grid-cols-1 max-w-md'
      : participants.length === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl'
        : 'grid-cols-2 lg:grid-cols-3 max-w-5xl';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Active ${isGroupCall ? 'group ' : ''}${activeCall.type} call with ${activeCall.contactName}`}
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0B4F55] text-white"
    >
      {/* Top Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0F172A]/45 px-3 py-3 backdrop-blur-xl md:px-6">
        {/* Left: E2EE Badge + Quality Selector + Timer */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Feature #16: E2EE badge & safety fingerprint popover */}
          <button
            type="button"
            onClick={() => togglePopover('e2ee')}
            aria-label="View end-to-end encryption safety fingerprint"
            aria-expanded={popover === 'e2ee'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
              verifiedE2ee
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-[#14B8A6]/40 bg-[#14B8A6]/15 text-[#99F6E4] hover:bg-[#14B8A6]/25'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{verifiedE2ee ? 'Verified' : 'E2EE'}</span>
          </button>

          {/* Feature #13: Adaptive Call Quality indicator & manual selector */}
          <button
            type="button"
            onClick={() => togglePopover('quality')}
            aria-label="Adjust call quality mode"
            aria-expanded={popover === 'quality'}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium transition hover:bg-white/20"
          >
            <Signal className={`h-3.5 w-3.5 ${qualityColor}`} aria-hidden="true" />
            <span className="capitalize">{qualityLabel}</span>
          </button>

          <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-100">
            {activeCall.status === 'connected'
              ? formatDuration(elapsed)
              : activeCall.status === 'ringing'
                ? 'Ringing…'
                : 'Connecting…'}
          </span>

          {activeCall.transferredDevice && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#14B8A6]/20 px-2.5 py-1 text-[11px] font-medium text-[#5EEAD4]">
              <Laptop className="h-3 w-3" aria-hidden="true" />
              {activeCall.transferredDevice}
            </span>
          )}
        </div>

        {/* Right: Share Link, Transfer, Participants, Missed/History, Notes, Minimize */}
        <div className="flex items-center gap-1.5">
          {/* Feature #5: Shareable Call Link */}
          <button
            type="button"
            onClick={() => togglePopover('link')}
            aria-label="Shareable call link"
            aria-expanded={popover === 'link'}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              popover === 'link'
                ? 'bg-[#14B8A6] text-[#0F172A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Link</span>
          </button>

          {/* Feature #14: Call Transfer */}
          <button
            type="button"
            onClick={() => togglePopover('transfer')}
            aria-label="Transfer call to another device"
            aria-expanded={popover === 'transfer'}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              popover === 'transfer'
                ? 'bg-[#14B8A6] text-[#0F172A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Laptop className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Transfer</span>
          </button>

          {/* Feature #11: Participant Management */}
          <button
            type="button"
            onClick={() => toggleDrawer('participants')}
            aria-label="Manage call participants"
            aria-expanded={drawer === 'participants'}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              drawer === 'participants'
                ? 'bg-[#14B8A6] text-[#0F172A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{participants.length}</span>
          </button>

          {/* Features #4 & #12: Missed & Full Call History */}
          <button
            type="button"
            onClick={() => toggleDrawer('history')}
            aria-label="Open call history and missed calls"
            aria-expanded={drawer === 'history'}
            className={`relative inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              drawer === 'history'
                ? 'bg-[#14B8A6] text-[#0F172A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">History</span>
            {missedCalls.length > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                {missedCalls.length}
              </span>
            )}
          </button>

          {/* Feature #17: Live Transcript / AI Notes */}
          <button
            type="button"
            onClick={() => toggleDrawer('notes')}
            aria-label="Toggle live transcript and AI notes"
            aria-expanded={drawer === 'notes'}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              drawer === 'notes'
                ? 'bg-[#14B8A6] text-[#0F172A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Notes</span>
            {activeCall.transcriptNotes.length > 0 && (
              <span className="rounded-full bg-[#0F172A]/40 px-1.5 py-0.5 text-[10px]">
                {activeCall.transcriptNotes.length}
              </span>
            )}
          </button>

          {/* Feature #15: Minimize to Floating PiP */}
          <button
            type="button"
            onClick={toggleCallMinimize}
            aria-label="Minimize call to floating picture-in-picture"
            className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
        </div>

        {/* Popover: E2EE Safety Fingerprint */}
        {popover === 'e2ee' && (
          <div
            role="dialog"
            aria-label="E2EE safety fingerprint"
            className={`absolute left-3 top-14 z-30 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-4 shadow-2xl backdrop-blur-xl md:left-6 ${panelSurface}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#14B8A6]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold">End-to-End Encrypted</h3>
                  <p className={`text-[11px] ${panelMutedText}`}>
                    Compare safety code with {activeCall.contactName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPopover(null)}
                aria-label="Close E2EE popover"
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`mt-3 grid grid-cols-4 gap-1.5 rounded-xl border p-3 font-mono text-xs tabular-nums ${panelBorder} ${isDark ? 'bg-white/5' : 'bg-slate-50'}`}>
              {fingerprintBlocks.map((block, i) => (
                <span key={i} className="text-center tracking-wide">
                  {block}
                </span>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(fingerprintBlocks.join(' '), 'Safety fingerprint copied', () => {
                    setCopiedFingerprint(true);
                    window.setTimeout(() => setCopiedFingerprint(false), 1800);
                  })
                }
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${chipBg}`}
              >
                {copiedFingerprint ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedFingerprint ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setVerifiedE2ee((v) => !v);
                  showToast(!verifiedE2ee ? 'Call marked as verified' : 'Verification cleared');
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  verifiedE2ee
                    ? 'bg-emerald-500 text-white hover:bg-emerald-400'
                    : 'bg-[#14B8A6] text-[#0F172A] hover:bg-[#2DD4BF]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {verifiedE2ee ? 'Verified' : 'Mark Verified'}
              </button>
            </div>
          </div>
        )}

        {/* Popover: Adaptive Call Quality Selector */}
        {popover === 'quality' && (
          <div
            role="dialog"
            aria-label="Call quality selector"
            className={`absolute left-3 top-14 z-30 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl md:left-24 ${panelSurface}`}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Call Quality</h3>
              <button
                type="button"
                onClick={() => setPopover(null)}
                aria-label="Close quality selector"
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {QUALITY_OPTIONS.map((opt) => {
                const selected = qualityMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCallQualityMode(opt.id);
                      showToast(`Call quality set to ${opt.label}`);
                      setPopover(null);
                    }}
                    className={`flex w-full items-start justify-between rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-[#14B8A6] bg-[#14B8A6]/15'
                        : `${panelBorder} ${isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}`
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className={`text-[11px] ${panelMutedText}`}>{opt.desc}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium">
                      {opt.bitrate}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Popover: Shareable Call Link Generator */}
        {popover === 'link' && (
          <div
            role="dialog"
            aria-label="Shareable call link"
            className={`absolute right-3 top-14 z-30 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-4 shadow-2xl backdrop-blur-xl md:right-6 ${panelSurface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <Link2 className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Shareable Call Link
              </h3>
              <button
                type="button"
                onClick={() => setPopover(null)}
                aria-label="Close call link popover"
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`mt-1 text-xs ${panelMutedText}`}>
              Anyone with this encrypted room link can join this call.
            </p>
            <div className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${panelBorder} ${isDark ? 'bg-white/5' : 'bg-slate-50'}`}>
              <span className="flex-1 truncate font-mono">{currentCallLink}</span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(currentCallLink, 'Call link copied to clipboard', () => {
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 1800);
                  })
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#14B8A6] px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-[#2DD4BF]"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomLink(generateCallRoomLink());
                  setCopiedLink(false);
                  showToast('Generated new call link');
                }}
                aria-label="Generate new call link"
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition ${chipBg}`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                New
              </button>
            </div>
          </div>
        )}

        {/* Popover: Call Transfer between devices */}
        {popover === 'transfer' && (
          <div
            role="dialog"
            aria-label="Transfer call to device"
            className={`absolute right-3 top-14 z-30 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-4 shadow-2xl backdrop-blur-xl md:right-6 ${panelSurface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <Laptop className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Transfer Call
              </h3>
              <button
                type="button"
                onClick={() => setPopover(null)}
                aria-label="Close call transfer modal"
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`mt-1 text-xs ${panelMutedText}`}>
              Move this active call seamlessly to another signed-in device.
            </p>
            <div className="mt-3 space-y-2">
              {transferDevices.map((dev) => {
                const isActiveTarget = activeCall.transferredDevice === dev.name;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => {
                      transferCallToDevice(dev.name);
                      setPopover(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      isActiveTarget
                        ? 'border-[#14B8A6] bg-[#14B8A6]/15'
                        : `${panelBorder} ${isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}`
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E3A8A]/40 text-[#5EEAD4]">
                      {deviceIcon(dev.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{dev.name}</p>
                      <p className={`truncate text-[11px] ${panelMutedText}`}>
                        {dev.platform} · {dev.current ? 'This device' : dev.lastActive}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-[#14B8A6]">
                      {isActiveTarget ? 'Active' : 'Move'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Stage */}
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-3 py-5 md:px-6">
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
        {mediaNotice && (
          <div className="mb-3 max-w-md rounded-xl border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-center text-xs text-amber-100 backdrop-blur">
            {mediaNotice}
          </div>
        )}
        {/* Screen Sharing Banner (Feature #10) */}
        {activeCall.screenSharing && (
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#14B8A6]/50 bg-[#14B8A6]/20 px-4 py-1.5 text-xs font-medium text-[#99F6E4]">
            <MonitorUp className="h-3.5 w-3.5" aria-hidden="true" />
            You are sharing your screen
            <button
              type="button"
              onClick={() => void handleToggleScreenShare()}
              className="ml-1 rounded-full bg-[#0F172A]/40 px-2 py-0.5 text-[11px] hover:bg-[#0F172A]/60"
            >
              Stop
            </button>
          </div>
        )}

        {/* Group Multi-Tile Grid (Feature #2) OR 1:1 Stage (Feature #1) */}
        {isGroupCall ? (
          <div className="flex w-full max-w-5xl flex-col items-center gap-4">
            {pinnedParticipant && (
              <div className="relative flex w-full max-w-2xl flex-col items-center justify-center rounded-3xl border-2 border-[#14B8A6]/70 bg-[#0F172A]/55 p-6 shadow-2xl backdrop-blur">
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#14B8A6] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                  <Pin className="h-3 w-3" aria-hidden="true" />
                  Pinned Speaker
                </span>
                <div
                  className="mb-3 flex h-24 w-24 items-center justify-center rounded-full border-4 border-white/25 text-2xl font-bold shadow-xl"
                  style={{ backgroundColor: pinnedParticipant.avatarColor }}
                >
                  {getInitials(pinnedParticipant.name)}
                </div>
                <p className="text-lg font-bold">{pinnedParticipant.name}</p>
                <p className="text-xs text-[#5EEAD4]">
                  {pinnedParticipant.muted ? 'Muted' : 'Speaking'} · {isVideo ? 'Video' : 'Voice'}
                </p>
              </div>
            )}

            <div className={`grid w-full gap-3 ${gridColsClass}`}>
              {participants.map((p) => (
                <div
                  key={p.id}
                  className={`relative flex aspect-[4/3] sm:aspect-video flex-col items-center justify-center rounded-2xl border p-4 backdrop-blur transition ${
                    p.pinned
                      ? 'border-[#14B8A6] bg-[#14B8A6]/15'
                      : p.isSpeaking && !p.muted
                        ? 'border-emerald-400/70 bg-white/10'
                        : 'border-white/15 bg-[#0F172A]/45'
                  }`}
                >
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                    {p.muted && (
                      <span className="rounded-full bg-rose-500/90 p-1 text-white" title="Muted">
                        <MicOff className="h-3 w-3" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleParticipantPin(p.id)}
                      aria-label={p.pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
                      className="rounded-full bg-black/35 p-1 text-white hover:bg-black/60"
                    >
                      {p.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                    </button>
                  </div>

                  <div
                    className={`flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-white/25 text-xl font-bold shadow-lg ${
                      p.isSpeaking && !p.muted ? 'ring-4 ring-emerald-400/45' : ''
                    }`}
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {getInitials(p.name)}
                  </div>
                  <p className="mt-2.5 truncate max-w-full text-sm font-semibold">{p.name}</p>
                  <p className="text-[11px] text-slate-300">
                    {p.muted ? 'Muted' : p.isSpeaking ? 'Speaking…' : 'Listening'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center w-full max-w-3xl">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`${
                isVideo && hasRemoteVideo ? 'block' : 'hidden'
              } w-full max-h-[60vh] rounded-3xl border border-white/15 bg-slate-950 object-cover shadow-2xl mb-4`}
            />
            {(!isVideo || !hasRemoteVideo) && (
              <div className="relative mb-6">
                <div
                  className={`absolute -inset-4 rounded-full bg-[#14B8A6]/25 blur-2xl transition-opacity ${
                    activeCall.status === 'connected' ? 'opacity-100 animate-pulse' : 'opacity-40'
                  }`}
                />
                <div
                  className={`relative flex h-32 w-32 md:h-40 md:w-40 items-center justify-center rounded-full border-4 border-white/25 text-4xl font-bold shadow-2xl ${
                    isVideo && !activeCall.cameraOff ? 'ring-4 ring-[#14B8A6]/65' : ''
                  }`}
                  style={{ backgroundColor: activeCall.avatarColor }}
                >
                  {getInitials(activeCall.contactName)}
                </div>
              </div>
            )}

            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
              {activeCall.contactName}
            </h2>
            <p className="mt-1.5 text-sm text-[#5EEAD4]">
              {activeCall.screenSharing
                ? 'Sharing your screen · E2EE active'
                : activeCall.status === 'ringing'
                  ? 'Calling via Vela WebRTC…'
                  : isVideo
                    ? activeCall.cameraOff
                      ? 'Camera off · Audio active'
                      : `Video Call · ${facingMode === 'user' ? 'Front' : 'Rear'} Camera`
                    : speakerOn
                      ? 'Voice Call · Speaker On'
                      : 'Voice Call · Earpiece Mode'}
            </p>

            {/* Animated audio wave bars */}
            {activeCall.status === 'connected' && !activeCall.muted && (
              <div className="mt-5 flex h-6 items-end gap-1.5" aria-hidden="true">
                {[40, 85, 60, 100, 50, 75, 45].map((h, i) => (
                  <span
                    key={i}
                    className="w-1.5 rounded-full bg-[#5EEAD4]/90 animate-pulse"
                    style={{ height: `${h}%`, animationDelay: `${i * 120}ms` }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Local Self-Preview PiP */}
        {isVideo && (
          <div className="absolute bottom-4 left-3 hidden sm:flex h-36 w-28 overflow-hidden flex-col items-center justify-center rounded-2xl border border-white/20 bg-[#0F172A]/80 p-2 text-center shadow-xl backdrop-blur">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={`${
                !activeCall.cameraOff && hasLocalVideo ? 'block' : 'hidden'
              } absolute inset-0 h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
            />
            {activeCall.cameraOff ? (
              <>
                <VideoOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
                <span className="mt-1 text-[11px] text-slate-300">Camera Off</span>
              </>
            ) : !hasLocalVideo ? (
              <>
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-semibold ring-2 ring-[#14B8A6]/60"
                  style={{ backgroundColor: me.avatarColor }}
                >
                  {getInitials(me.name)}
                </div>
                <span className="mt-2 text-[11px] font-medium text-[#5EEAD4]">
                  You · {facingMode === 'user' ? 'Front' : 'Rear'}
                </span>
              </>
            ) : (
              <span className="absolute bottom-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                You
              </span>
            )}
          </div>
        )}

        {/* Drawer: Participant Management (Feature #11) */}
        {drawer === 'participants' && (
          <aside
            aria-label="Call participant management"
            className={`absolute bottom-3 right-3 top-3 z-20 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl border p-4 shadow-2xl backdrop-blur-xl ${panelSurface}`}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${panelBorder}`}>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Users className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Participants ({participants.length})
              </h3>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                aria-label="Close participants panel"
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1">
              {participants.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 ${panelBorder} ${isDark ? 'bg-white/5' : 'bg-slate-50'}`}
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {getInitials(p.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">
                      {p.name}
                      {p.id === 'me' ? ' (You)' : ''}
                    </p>
                    <p className={`text-[10px] ${panelMutedText}`}>
                      {p.pinned ? 'Pinned · ' : ''}
                      {p.muted ? 'Muted' : 'Mic active'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleParticipantMute(p.id)}
                      aria-label={p.muted ? `Unmute ${p.name}` : `Mute ${p.name}`}
                      className={`rounded-lg p-1.5 text-xs transition ${
                        p.muted
                          ? 'bg-rose-500/20 text-rose-400'
                          : `${chipBg}`
                      }`}
                    >
                      {p.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleParticipantPin(p.id)}
                      aria-label={p.pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
                      className={`rounded-lg p-1.5 text-xs transition ${
                        p.pinned
                          ? 'bg-[#14B8A6] text-[#0F172A]'
                          : `${chipBg}`
                      }`}
                    >
                      {p.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                    {p.id !== 'me' && participants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveParticipant(p.id, p.name)}
                        aria-label={`Remove ${p.name}`}
                        className="rounded-lg bg-rose-500/15 p-1.5 text-rose-400 transition hover:bg-rose-500/25"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {/* Invite more contacts */}
              <div className={`mt-4 border-t pt-3 ${panelBorder}`}>
                <p className={`mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${panelMutedText}`}>
                  <UserPlus className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                  Invite Contacts
                </p>
                {invitableContacts.length === 0 ? (
                  <p className={`text-xs ${panelMutedText}`}>All contacts are already in this call.</p>
                ) : (
                  <div className="space-y-1.5">
                    {invitableContacts.slice(0, 6).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => inviteCallParticipant(c.id)}
                        className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left transition ${panelBorder} ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: c.avatarColor }}
                          >
                            {getInitials(c.name)}
                          </span>
                          <span className="truncate text-xs font-medium">{c.name}</span>
                        </div>
                        <span className="rounded-full bg-[#14B8A6]/20 px-2 py-0.5 text-[10px] font-semibold text-[#14B8A6]">
                          Invite
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Drawer: Call History & Missed Calls Quick Drawer (Features #4 & #12) */}
        {drawer === 'history' && (
          <aside
            aria-label="Call history and missed calls"
            className={`absolute bottom-3 right-3 top-3 z-20 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl border p-4 shadow-2xl backdrop-blur-xl ${panelSurface}`}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${panelBorder}`}>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <History className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Call History
              </h3>
              <div className="flex items-center gap-1">
                {callHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCallHistory}
                    aria-label="Clear call history"
                    className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawer(null)}
                  aria-label="Close call history drawer"
                  className="rounded-lg p-1 opacity-70 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => setHistoryFilter('all')}
                className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  historyFilter === 'all' ? 'bg-[#14B8A6] text-[#0F172A]' : chipBg
                }`}
              >
                All ({callHistory.length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('missed')}
                className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  historyFilter === 'missed' ? 'bg-rose-500 text-white' : chipBg
                }`}
              >
                Missed ({missedCalls.length})
              </button>
            </div>

            <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1">
              {displayedHistory.length === 0 ? (
                <p className={`py-6 text-center text-xs ${panelMutedText}`}>
                  {historyFilter === 'missed' ? 'No missed calls 🎉' : 'No recent calls yet.'}
                </p>
              ) : (
                displayedHistory.map((rec) => (
                  <div
                    key={rec.id}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${panelBorder} ${isDark ? 'bg-white/5' : 'bg-slate-50'}`}
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: rec.avatarColor }}
                    >
                      {getInitials(rec.contactName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-xs font-semibold ${rec.direction === 'missed' ? 'text-rose-400' : ''}`}>
                        {rec.contactName}
                      </p>
                      <p className={`flex items-center gap-1 text-[10px] ${panelMutedText}`}>
                        {rec.direction === 'missed' ? (
                          <PhoneMissed className="h-3 w-3 text-rose-400" />
                        ) : rec.direction === 'incoming' ? (
                          <PhoneIncoming className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <PhoneOutgoing className="h-3 w-3 text-[#14B8A6]" />
                        )}
                        <span className="capitalize">{rec.direction}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(rec.timestamp)}</span>
                        {rec.duration > 0 && <span>· {formatDuration(rec.duration)}</span>}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startCall(rec.contactId, rec.type, rec.isGroup)}
                      aria-label={`Call ${rec.contactName} back`}
                      className={`rounded-full p-2 transition ${chipBg}`}
                    >
                      {rec.type === 'video' ? (
                        <Video className="h-3.5 w-3.5" />
                      ) : (
                        <PhoneCall className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}

        {/* Drawer: Live Transcript / AI Notes (Feature #17) */}
        {drawer === 'notes' && (
          <aside
            aria-label="Live call transcript and AI notes"
            className={`absolute bottom-3 right-3 top-3 z-20 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl border p-4 shadow-2xl backdrop-blur-xl ${panelSurface}`}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${panelBorder}`}>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Live Transcript & AI Notes
              </h3>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                aria-label="Close transcript notes"
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateAiNote}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#14B8A6] px-3 py-2 text-xs font-semibold text-white shadow transition hover:opacity-95"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Capture AI Call Summary Note
            </button>

            <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
              {activeCall.transcriptNotes.length === 0 ? (
                <p className={panelMutedText}>
                  Capture timestamped notes, transcript snippets, or AI-generated action items during your call.
                </p>
              ) : (
                activeCall.transcriptNotes.map((note, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-2.5 ${panelBorder} ${isDark ? 'bg-white/5 text-slate-100' : 'bg-slate-50 text-slate-800'}`}
                  >
                    {note}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add call note…"
                aria-label="Call transcript note"
                className={`flex-1 rounded-xl border px-3 py-2 text-xs focus:border-[#14B8A6] focus:outline-none ${panelBorder} ${
                  isDark ? 'bg-white/10 text-white placeholder-slate-400' : 'bg-slate-50 text-slate-900 placeholder-slate-500'
                }`}
              />
              <button
                type="submit"
                aria-label="Save transcript note"
                className="rounded-xl bg-[#14B8A6] px-3 py-2 text-[#0F172A] transition hover:bg-[#2DD4BF]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
          </aside>
        )}
      </main>

      {/* Bottom Controls Bar (Features #6, #7, #8, #9, #10, #17, End) */}
      <footer className="relative z-20 flex flex-wrap items-center justify-center gap-2.5 border-t border-white/10 bg-[#0F172A]/60 px-3 py-4 backdrop-blur-xl sm:gap-3.5 md:px-6">
        {/* Feature #6: Mute / Unmute */}
        <button
          type="button"
          onClick={toggleCallMute}
          aria-label={activeCall.muted ? 'Unmute microphone' : 'Mute microphone'}
          title={activeCall.muted ? 'Unmute' : 'Mute'}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition sm:h-13 sm:w-13 ${
            activeCall.muted
              ? 'bg-white text-[#0F172A] hover:bg-slate-200'
              : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {activeCall.muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {/* Feature #7: Camera On / Off */}
        <button
          type="button"
          onClick={toggleCallCamera}
          aria-label={activeCall.cameraOff ? 'Turn camera on' : 'Turn camera off'}
          title={activeCall.cameraOff ? 'Camera On' : 'Camera Off'}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition sm:h-13 sm:w-13 ${
            activeCall.cameraOff
              ? 'bg-white text-[#0F172A] hover:bg-slate-200'
              : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {activeCall.cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
        </button>

        {/* Feature #8: Switch Front / Rear Camera (facingMode) */}
        <button
          type="button"
          onClick={() => void handleSwitchCamera()}
          aria-label={`Switch camera (currently ${facingMode === 'user' ? 'front' : 'rear'})`}
          title={`Camera: ${facingMode === 'user' ? 'Front' : 'Rear'}`}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:h-13 sm:w-13"
        >
          <RefreshCw className="h-5 w-5" />
        </button>

        {/* Feature #9: Speaker / Earpiece Audio Output Toggle */}
        <button
          type="button"
          onClick={() => {
            toggleCallSpeaker();
            showToast(speakerOn ? 'Switched to earpiece' : 'Switched to speaker');
          }}
          aria-label={speakerOn ? 'Switch audio output to earpiece' : 'Switch audio output to speaker'}
          title={speakerOn ? 'Speaker On' : 'Earpiece'}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition sm:h-13 sm:w-13 ${
            speakerOn
              ? 'bg-white/15 text-white hover:bg-white/25'
              : 'bg-amber-400 text-[#0F172A] hover:bg-amber-300'
          }`}
        >
          {speakerOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>

        {/* Feature #10: Screen Sharing Toggle */}
        <button
          type="button"
          onClick={() => void handleToggleScreenShare()}
          aria-label={activeCall.screenSharing ? 'Stop screen sharing' : 'Share screen'}
          title={activeCall.screenSharing ? 'Stop Sharing' : 'Share Screen'}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition sm:h-13 sm:w-13 ${
            activeCall.screenSharing
              ? 'bg-[#14B8A6] text-[#0F172A] hover:bg-[#2DD4BF]'
              : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          <MonitorUp className="h-5 w-5" />
        </button>

        {/* Quick Note */}
        <button
          type="button"
          onClick={() => handleAddNote()}
          aria-label="Add quick live transcript note"
          title="Quick Note"
          className="hidden sm:flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:h-13 sm:w-13"
        >
          <FileText className="h-5 w-5" />
        </button>

        {/* End Call */}
        <button
          type="button"
          onClick={handleEndCall}
          aria-label="End call"
          className="flex h-12 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white shadow-lg transition hover:bg-rose-500 sm:h-13 sm:px-6"
        >
          <PhoneOff className="h-5 w-5" />
          <span className="hidden sm:inline">End</span>
        </button>
      </footer>
    </div>
  );
}

export default CallModal;
