import { useCallback, useEffect, useRef, useState } from 'react';
import type { SupportedLang } from '../data/leonardProfile';
import {
  computeRmsLevel,
  downsampleTo16k,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from '../utils/audioPcm';
import {
  appendTranscriptChunk,
  buildConstrainedGeminiWsUrl,
  buildConstrainedSetupPayload,
  finalizeActiveTranscripts,
  formatVoiceConnectionDiagnostic,
  parseRawGeminiLiveMessage,
  parseServerSseChunk,
  serializeConstrainedClientMessage,
  type ClientToServerMessage,
  type ServerToClientMessage,
  type TranscriptEntry,
} from '../utils/liveProtocol';

export type LiveConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'error';

export interface AudioLevelsRef {
  input: number;
  output: number;
}

const WORKLET_CODE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.offset = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    for (let i = 0; i < channel.length; i++) {
      this.buffer[this.offset++] = channel[i];
      if (this.offset >= this.buffer.length) {
        this.port.postMessage(this.buffer.slice(0));
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
`;

export function useTeddyLive(language: SupportedLang) {
  const [status, setStatus] = useState<LiveConnectionStatus>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const levelsRef = useRef<AudioLevelsRef>({ input: 0, output: 0 });
  const wsRef = useRef<WebSocket | null>(null);
  const sseAbortRef = useRef<AbortController | null>(null);
  const httpSessionIdRef = useRef<string | null>(null);
  const httpAudioQueueRef = useRef<ClientToServerMessage[]>([]);
  const httpFlushTimerRef = useRef<number | null>(null);
  const httpSendingRef = useRef<boolean>(false);
  const transportModeRef = useRef<'none' | 'ws' | 'direct_ws' | 'sse'>('none');

  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const micSinkGainRef = useRef<GainNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const statusRef = useRef<LiveConnectionStatus>('idle');
  const pendingTextRef = useRef<string | null>(null);
  const idCounterRef = useRef<number>(0);
  const languageRef = useRef<SupportedLang>(language);
  languageRef.current = language;

  const nextId = useCallback(() => {
    idCounterRef.current += 1;
    return `turn-${idCounterRef.current}`;
  }, []);

  const updateStatus = useCallback((next: LiveConnectionStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const stopPlaybackQueue = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    levelsRef.current.output = 0;
  }, []);

  const cleanupAudio = useCallback(() => {
    stopPlaybackQueue();

    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      workletNodeRef.current = null;
    }
    if (processorNodeRef.current) {
      try {
        processorNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorNodeRef.current = null;
    }
    if (micSinkGainRef.current) {
      try {
        micSinkGainRef.current.disconnect();
      } catch {
        // Ignore
      }
      micSinkGainRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    outputAnalyserRef.current = null;
    levelsRef.current = { input: 0, output: 0 };
  }, [stopPlaybackQueue]);

  const flushHttpInputQueue = useCallback(async () => {
    const sessionId = httpSessionIdRef.current;
    if (!sessionId || httpSendingRef.current || httpAudioQueueRef.current.length === 0) {
      return;
    }
    httpSendingRef.current = true;
    try {
      while (httpAudioQueueRef.current.length > 0 && httpSessionIdRef.current === sessionId) {
        const batch = httpAudioQueueRef.current.splice(0, 8);
        const res = await fetch(`/api/live/input/${encodeURIComponent(sessionId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: batch }),
          credentials: 'same-origin',
        });
        if (res.status === 404) {
          sseAbortRef.current?.abort();
          break;
        }
      }
    } catch {
      // Handled by active SSE stream error/close path
    } finally {
      httpSendingRef.current = false;
    }
  }, []);

  const sendClientMessage = useCallback(
    (msg: ClientToServerMessage) => {
      if (transportModeRef.current === 'ws') {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(msg));
        }
        return;
      }

      if (transportModeRef.current === 'direct_ws') {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(serializeConstrainedClientMessage(msg)));
        }
        return;
      }

      if (transportModeRef.current === 'sse' && httpSessionIdRef.current) {
        httpAudioQueueRef.current.push(msg);
        if (msg.type !== 'audio' || httpAudioQueueRef.current.length >= 2) {
          void flushHttpInputQueue();
        } else if (httpFlushTimerRef.current === null) {
          httpFlushTimerRef.current = window.setTimeout(() => {
            httpFlushTimerRef.current = null;
            void flushHttpInputQueue();
          }, 180);
        }
      }
    },
    [flushHttpInputQueue]
  );

  const teardownTransport = useCallback(() => {
    transportModeRef.current = 'none';

    if (httpFlushTimerRef.current !== null) {
      window.clearTimeout(httpFlushTimerRef.current);
      httpFlushTimerRef.current = null;
    }
    httpAudioQueueRef.current = [];
    httpSendingRef.current = false;

    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }

    const abortController = sseAbortRef.current;
    sseAbortRef.current = null;
    if (abortController) {
      abortController.abort();
    }

    const sessionId = httpSessionIdRef.current;
    httpSessionIdRef.current = null;
    if (sessionId) {
      void fetch(`/api/live/stop/${encodeURIComponent(sessionId)}`, {
        method: 'POST',
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => {});
    }
  }, []);

  const disconnect = useCallback(() => {
    pendingTextRef.current = null;
    teardownTransport();
    cleanupAudio();
    setTranscript((prev) => finalizeActiveTranscripts(prev));
    updateStatus('idle');
  }, [cleanupAudio, teardownTransport, updateStatus]);

  // Sample output audio amplitude for the visual ring while Teddy speaks
  useEffect(() => {
    let rafId = 0;
    const dataArray = new Uint8Array(64);
    const tick = () => {
      const analyser = outputAnalyserRef.current;
      if (analyser && activeSourcesRef.current.size > 0) {
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const centered = (dataArray[i] - 128) / 128;
          sum += centered * centered;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        levelsRef.current.output = Math.min(1, rms * 3.8);
      } else {
        levelsRef.current.output *= 0.85;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const scheduleOutputAudio = useCallback(
    (base64Pcm: string) => {
      const ctx = outputCtxRef.current;
      const analyser = outputAnalyserRef.current;
      if (!ctx || !analyser) return;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const float32 = pcm16Base64ToFloat32(base64Pcm);
      if (float32.length === 0) return;

      const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
      audioBuffer.getChannelData(0).set(float32);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(analyser);

      const startAt = Math.max(nextStartTimeRef.current, ctx.currentTime);
      source.start(startAt);
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      activeSourcesRef.current.add(source);
      if (statusRef.current !== 'speaking') {
        updateStatus('speaking');
      }

      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0 && statusRef.current === 'speaking') {
          updateStatus('listening');
        }
      };
    },
    [updateStatus]
  );

  const startMicCapture = useCallback(async () => {
    if (streamRef.current) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicAvailable(false);
      setNotice('mic_unavailable');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err) {
        const errorName = err instanceof DOMException ? err.name : '';
        if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
          throw err;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      streamRef.current = stream;
      setMicAvailable(true);
      setNotice(null);

      // Re-resume playback AudioContext in case iOS Safari suspended it during the mic prompt
      if (outputCtxRef.current?.state === 'suspended') {
        void outputCtxRef.current.resume().catch(() => {});
      }

      let inputCtx: AudioContext;
      try {
        inputCtx = new AudioContext({ sampleRate: 16000 });
      } catch {
        inputCtx = new AudioContext();
      }
      inputCtxRef.current = inputCtx;
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }

      let source: MediaStreamAudioSourceNode;
      try {
        source = inputCtx.createMediaStreamSource(stream);
      } catch {
        // Mobile browsers require matching the track hardware sample rate
        void inputCtx.close().catch(() => {});
        inputCtx = new AudioContext();
        inputCtxRef.current = inputCtx;
        if (inputCtx.state === 'suspended') {
          await inputCtx.resume();
        }
        source = inputCtx.createMediaStreamSource(stream);
      }

      // Route capture graph into a zero-gain node so browsers keep pulling frames without echoing mic to speakers
      const silentSink = inputCtx.createGain();
      silentSink.gain.value = 0;
      silentSink.connect(inputCtx.destination);
      micSinkGainRef.current = silentSink;

      const forwardPcm = (samples: Float32Array) => {
        if (isMutedRef.current || transportModeRef.current === 'none') {
          levelsRef.current.input = 0;
          return;
        }
        const resampled = downsampleTo16k(samples, inputCtx.sampleRate);
        levelsRef.current.input = computeRmsLevel(resampled);
        const base64 = float32ToPcm16Base64(resampled);
        sendClientMessage({ type: 'audio', data: base64 });
      };

      if (inputCtx.audioWorklet) {
        try {
          const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
          const workletUrl = URL.createObjectURL(blob);
          await inputCtx.audioWorklet.addModule(workletUrl);
          URL.revokeObjectURL(workletUrl);

          const workletNode = new AudioWorkletNode(inputCtx, 'pcm-capture-processor');
          workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
            forwardPcm(event.data);
          };
          source.connect(workletNode);
          workletNode.connect(silentSink);
          workletNodeRef.current = workletNode;
          return;
        } catch {
          // Fall back to ScriptProcessorNode below
        }
      }

      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (event) => {
        forwardPcm(event.inputBuffer.getChannelData(0));
      };
      source.connect(processor);
      processor.connect(silentSink);
      processorNodeRef.current = processor;
    } catch {
      setMicAvailable(false);
      setNotice('mic_unavailable');
    }
  }, [sendClientMessage]);

  const handleServerMessage = useCallback(
    (msg: ServerToClientMessage) => {
      if (msg.type === 'ready') {
        updateStatus('listening');
        void startMicCapture();
        if (pendingTextRef.current) {
          const promptText = pendingTextRef.current;
          pendingTextRef.current = null;
          setTranscript((prev) =>
            finalizeActiveTranscripts(appendTranscriptChunk(prev, 'user', promptText, nextId))
          );
          sendClientMessage({ type: 'text', text: promptText });
        }
        return;
      }

      if (msg.type === 'audio') {
        scheduleOutputAudio(msg.data);
        return;
      }

      if (msg.type === 'input_transcript') {
        setTranscript((prev) => appendTranscriptChunk(prev, 'user', msg.text, nextId));
        return;
      }

      if (msg.type === 'output_transcript') {
        setTranscript((prev) => appendTranscriptChunk(prev, 'teddy', msg.text, nextId));
        return;
      }

      if (msg.type === 'interrupted') {
        stopPlaybackQueue();
        setTranscript((prev) => finalizeActiveTranscripts(prev));
        updateStatus('listening');
        return;
      }

      if (msg.type === 'turn_complete') {
        setTranscript((prev) => finalizeActiveTranscripts(prev));
        if (activeSourcesRef.current.size === 0 && statusRef.current === 'speaking') {
          updateStatus('listening');
        }
        return;
      }

      if (msg.type === 'error') {
        setErrorMessage(msg.message);
        updateStatus('error');
        teardownTransport();
        cleanupAudio();
      }
    },
    [
      cleanupAudio,
      nextId,
      scheduleOutputAudio,
      sendClientMessage,
      startMicCapture,
      stopPlaybackQueue,
      teardownTransport,
      updateStatus,
    ]
  );

  const diagnoseBackendFailure = useCallback(async (fallbackDetail?: string): Promise<string> => {
    try {
      const res = await fetch('/api/health', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        return formatVoiceConnectionDiagnostic({
          lang: languageRef.current,
          isStaticHost: true,
        });
      }
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        hasApiKey?: boolean;
      } | null;
      if (!res.ok || !data || typeof data.ok !== 'boolean') {
        return formatVoiceConnectionDiagnostic({
          lang: languageRef.current,
          isStaticHost: true,
        });
      }
      if (data.hasApiKey === false) {
        return formatVoiceConnectionDiagnostic({
          lang: languageRef.current,
          hasApiKey: false,
        });
      }
      return formatVoiceConnectionDiagnostic({
        lang: languageRef.current,
        detail: fallbackDetail,
      });
    } catch {
      return formatVoiceConnectionDiagnostic({
        lang: languageRef.current,
        detail: fallbackDetail,
      });
    }
  }, []);

  const connectViaSse = useCallback(async () => {
    const abortController = new AbortController();
    sseAbortRef.current = abortController;

    try {
      const startRes = await fetch('/api/live/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: languageRef.current }),
        credentials: 'same-origin',
        signal: abortController.signal,
      });

      const startContentType = startRes.headers.get('content-type') ?? '';
      if (!startContentType.includes('application/json')) {
        const msg = await diagnoseBackendFailure();
        throw new Error(msg);
      }

      const payload = (await startRes.json().catch(() => ({}))) as {
        sessionId?: string;
        error?: string;
      };

      if (!startRes.ok || !payload.sessionId) {
        const msg = await diagnoseBackendFailure(payload.error);
        throw new Error(msg);
      }

      const sessionId = payload.sessionId;
      httpSessionIdRef.current = sessionId;
      transportModeRef.current = 'sse';

      const eventsRes = await fetch(`/api/live/events/${encodeURIComponent(sessionId)}`, {
        method: 'GET',
        headers: { Accept: 'text/event-stream' },
        credentials: 'same-origin',
        cache: 'no-store',
        signal: abortController.signal,
      });

      const eventsType = eventsRes.headers.get('content-type') ?? '';
      if (!eventsRes.ok || !eventsType.includes('text/event-stream') || !eventsRes.body) {
        const msg = await diagnoseBackendFailure(
          eventsRes.status === 404
            ? 'Live voice session expired before streaming started. Please try again.'
            : undefined
        );
        throw new Error(msg);
      }

      const reader = eventsRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (sseAbortRef.current === abortController) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseServerSseChunk(buffer);
        buffer = rest;
        for (const msg of events) {
          handleServerMessage(msg);
        }
      }

      if (sseAbortRef.current === abortController && statusRef.current !== 'error') {
        teardownTransport();
        cleanupAudio();
        setTranscript((prev) => finalizeActiveTranscripts(prev));
        updateStatus('idle');
      }
    } catch (err) {
      if (abortController.signal.aborted && sseAbortRef.current !== abortController) {
        return;
      }
      if (sseAbortRef.current === abortController) {
        const rawDetail = err instanceof Error ? err.message : undefined;
        const friendly = await diagnoseBackendFailure(rawDetail);
        if (statusRef.current !== 'error') {
          setErrorMessage(friendly);
          updateStatus('error');
        }
        teardownTransport();
        cleanupAudio();
      }
    }
  }, [cleanupAudio, diagnoseBackendFailure, handleServerMessage, teardownTransport, updateStatus]);

  const connectViaEphemeralToken = useCallback(async () => {
    try {
      const tokenRes = await fetch('/api/live/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: languageRef.current }),
        credentials: 'same-origin',
        cache: 'no-store',
      });

      const contentType = tokenRes.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        void connectViaSse();
        return;
      }

      const payload = (await tokenRes.json().catch(() => ({}))) as {
        token?: string;
        model?: string;
        voice?: string;
        systemInstruction?: string;
        error?: string;
      };

      if (tokenRes.status === 503) {
        const msg = await diagnoseBackendFailure(payload.error);
        setErrorMessage(msg);
        updateStatus('error');
        teardownTransport();
        cleanupAudio();
        return;
      }

      if (!tokenRes.ok || !payload.token || !payload.model || !payload.voice || !payload.systemInstruction) {
        void connectViaSse();
        return;
      }

      const directWs = new WebSocket(buildConstrainedGeminiWsUrl(payload.token));
      wsRef.current = directWs;
      transportModeRef.current = 'direct_ws';

      let receivedReady = false;
      let fellBackToSse = false;

      const triggerSseFallback = () => {
        if (fellBackToSse || receivedReady || wsRef.current !== directWs) return;
        fellBackToSse = true;
        window.clearTimeout(connectTimeout);
        directWs.onopen = null;
        directWs.onmessage = null;
        directWs.onerror = null;
        directWs.onclose = null;
        wsRef.current = null;
        try {
          directWs.close();
        } catch {
          // Ignore
        }
        void connectViaSse();
      };

      const connectTimeout = window.setTimeout(() => {
        if (!receivedReady) {
          triggerSseFallback();
        }
      }, 4000);

      directWs.onopen = () => {
        directWs.send(
          JSON.stringify(
            buildConstrainedSetupPayload({
              model: payload.model!,
              voice: payload.voice!,
              systemInstruction: payload.systemInstruction!,
            })
          )
        );
      };

      directWs.onmessage = async (event) => {
        let rawText: string;
        if (typeof event.data === 'string') {
          rawText = event.data;
        } else if (event.data instanceof Blob) {
          rawText = await event.data.text();
        } else if (event.data instanceof ArrayBuffer) {
          rawText = new TextDecoder().decode(event.data);
        } else {
          return;
        }

        const messages = parseRawGeminiLiveMessage(rawText, {
          lang: languageRef.current,
          model: payload.model,
          voice: payload.voice,
        });
        for (const msg of messages) {
          if (msg.type === 'ready') {
            receivedReady = true;
            window.clearTimeout(connectTimeout);
          }
          handleServerMessage(msg);
        }
      };

      directWs.onerror = () => {
        if (!receivedReady) {
          triggerSseFallback();
          return;
        }
        setErrorMessage('Teddy’s live voice connection was interrupted.');
        updateStatus('error');
        teardownTransport();
        cleanupAudio();
      };

      directWs.onclose = () => {
        window.clearTimeout(connectTimeout);
        if (wsRef.current !== directWs) return;
        if (!receivedReady && !fellBackToSse && statusRef.current === 'connecting') {
          triggerSseFallback();
          return;
        }
        wsRef.current = null;
        transportModeRef.current = 'none';
        cleanupAudio();
        setTranscript((prev) => finalizeActiveTranscripts(prev));
        if (statusRef.current !== 'error') {
          updateStatus('idle');
        }
      };
    } catch {
      void connectViaSse();
    }
  }, [cleanupAudio, connectViaSse, diagnoseBackendFailure, handleServerMessage, teardownTransport, updateStatus]);

  const connect = useCallback(
    async (options?: { initialPrompt?: string }) => {
      if (
        statusRef.current === 'connecting' ||
        statusRef.current === 'listening' ||
        statusRef.current === 'speaking'
      ) {
        return;
      }

      setErrorMessage(null);
      setNotice(null);
      updateStatus('connecting');
      pendingTextRef.current = options?.initialPrompt ?? null;

      try {
        let outputCtx: AudioContext;
        try {
          outputCtx = new AudioContext({ sampleRate: 24000 });
        } catch {
          outputCtx = new AudioContext();
        }
        outputCtxRef.current = outputCtx;
        // Unlock iOS Safari audio synchronously inside user gesture before any await
        if (outputCtx.state === 'suspended') {
          void outputCtx.resume().catch(() => {});
        }
        const unlockBuffer = outputCtx.createBuffer(1, 1, 24000);
        const unlockSource = outputCtx.createBufferSource();
        unlockSource.buffer = unlockBuffer;
        unlockSource.connect(outputCtx.destination);
        unlockSource.start(0);

        const analyser = outputCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.connect(outputCtx.destination);
        outputAnalyserRef.current = analyser;
        nextStartTimeRef.current = outputCtx.currentTime;
      } catch {
        // Proceed even if audio context initialization is deferred
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/live?lang=${languageRef.current}`
      );
      wsRef.current = ws;
      transportModeRef.current = 'ws';

      let receivedReady = false;
      let fellBack = false;

      const triggerFallback = () => {
        if (fellBack || receivedReady || wsRef.current !== ws) return;
        fellBack = true;
        window.clearTimeout(connectTimeout);
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        wsRef.current = null;
        try {
          ws.close();
        } catch {
          // Ignore
        }
        void connectViaEphemeralToken();
      };

      const connectTimeout = window.setTimeout(() => {
        if (!receivedReady) {
          triggerFallback();
        }
      }, 2200);

      ws.onmessage = (event) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(event.data as string) as ServerToClientMessage;
        } catch {
          return;
        }
        if (msg.type === 'ready') {
          receivedReady = true;
          window.clearTimeout(connectTimeout);
        }
        handleServerMessage(msg);
      };

      ws.onerror = () => {
        if (!receivedReady) {
          triggerFallback();
          return;
        }
        setErrorMessage('Teddy’s live voice connection was interrupted.');
        updateStatus('error');
        teardownTransport();
        cleanupAudio();
      };

      ws.onclose = () => {
        window.clearTimeout(connectTimeout);
        if (wsRef.current !== ws) return;
        if (!receivedReady && !fellBack && statusRef.current === 'connecting') {
          triggerFallback();
          return;
        }
        wsRef.current = null;
        transportModeRef.current = 'none';
        cleanupAudio();
        setTranscript((prev) => finalizeActiveTranscripts(prev));
        if (statusRef.current !== 'error') {
          updateStatus('idle');
        }
      };
    },
    [cleanupAudio, connectViaEphemeralToken, handleServerMessage, teardownTransport, updateStatus]
  );

  const sendTextPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      if (
        transportModeRef.current !== 'none' &&
        (statusRef.current === 'listening' || statusRef.current === 'speaking')
      ) {
        setTranscript((prev) =>
          finalizeActiveTranscripts(appendTranscriptChunk(prev, 'user', text, nextId))
        );
        sendClientMessage({ type: 'text', text });
        return;
      }

      await connect({ initialPrompt: text });
    },
    [connect, nextId, sendClientMessage]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (next) {
        levelsRef.current.input = 0;
      }
      return next;
    });
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript([]);
  }, []);

  // Sync language changes mid-session seamlessly
  useEffect(() => {
    if (
      transportModeRef.current !== 'none' &&
      (statusRef.current === 'listening' || statusRef.current === 'speaking')
    ) {
      sendClientMessage({ type: 'set_language', lang: language });
    }
  }, [language, sendClientMessage]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    status,
    isMuted,
    micAvailable,
    notice,
    errorMessage,
    transcript,
    levelsRef,
    connect,
    disconnect,
    sendTextPrompt,
    toggleMute,
    clearTranscript,
  };
}
