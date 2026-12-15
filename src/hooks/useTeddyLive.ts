import { useCallback, useEffect, useRef, useState } from 'react';
import type { SupportedLang } from '../data/leonardProfile';
import {
  computeRmsLevel,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from '../utils/audioPcm';
import {
  appendTranscriptChunk,
  finalizeActiveTranscripts,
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
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const statusRef = useRef<LiveConnectionStatus>('idle');
  const pendingTextRef = useRef<string | null>(null);
  const idCounterRef = useRef<number>(0);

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

  const disconnect = useCallback(() => {
    pendingTextRef.current = null;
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
    cleanupAudio();
    setTranscript((prev) => finalizeActiveTranscripts(prev));
    updateStatus('idle');
  }, [cleanupAudio, updateStatus]);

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
      audioBuffer.copyToChannel(new Float32Array(float32), 0);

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

  const startMicCapture = useCallback(async (ws: WebSocket) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicAvailable(false);
      setNotice('mic_unavailable');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      setMicAvailable(true);
      setNotice(null);

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }

      const source = inputCtx.createMediaStreamSource(stream);

      const forwardPcm = (samples: Float32Array) => {
        if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) {
          levelsRef.current.input = 0;
          return;
        }
        levelsRef.current.input = computeRmsLevel(samples);
        const base64 = float32ToPcm16Base64(samples);
        ws.send(JSON.stringify({ type: 'audio', data: base64 }));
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
          workletNode.connect(inputCtx.destination);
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
      processor.connect(inputCtx.destination);
      processorNodeRef.current = processor;
    } catch {
      setMicAvailable(false);
      setNotice('mic_unavailable');
    }
  }, []);

  const connect = useCallback(
    async (options?: { initialPrompt?: string }) => {
      if (statusRef.current === 'connecting' || statusRef.current === 'listening' || statusRef.current === 'speaking') {
        return;
      }

      setErrorMessage(null);
      setNotice(null);
      updateStatus('connecting');
      pendingTextRef.current = options?.initialPrompt ?? null;

      try {
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        outputCtxRef.current = outputCtx;
        if (outputCtx.state === 'suspended') {
          await outputCtx.resume();
        }
        const analyser = outputCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.connect(outputCtx.destination);
        outputAnalyserRef.current = analyser;
        nextStartTimeRef.current = outputCtx.currentTime;
      } catch {
        // Proceed even if audio context initialization is deferred
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/live?lang=${language}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(event.data as string) as ServerToClientMessage;
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          updateStatus('listening');
          void startMicCapture(ws);
          if (pendingTextRef.current) {
            const promptText = pendingTextRef.current;
            pendingTextRef.current = null;
            setTranscript((prev) =>
              finalizeActiveTranscripts(
                appendTranscriptChunk(prev, 'user', promptText, nextId)
              )
            );
            ws.send(JSON.stringify({ type: 'text', text: promptText }));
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
          cleanupAudio();
        }
      };

      ws.onerror = () => {
        setErrorMessage('Unable to connect to Teddy’s live voice service.');
        updateStatus('error');
        cleanupAudio();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          cleanupAudio();
          setTranscript((prev) => finalizeActiveTranscripts(prev));
          if (statusRef.current !== 'error') {
            updateStatus('idle');
          }
        }
      };
    },
    [cleanupAudio, language, nextId, scheduleOutputAudio, startMicCapture, stopPlaybackQueue, updateStatus]
  );

  const sendTextPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && (statusRef.current === 'listening' || statusRef.current === 'speaking')) {
        setTranscript((prev) =>
          finalizeActiveTranscripts(appendTranscriptChunk(prev, 'user', text, nextId))
        );
        ws.send(JSON.stringify({ type: 'text', text }));
        return;
      }

      await connect({ initialPrompt: text });
    },
    [connect, nextId]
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
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'set_language', lang: language }));
    }
  }, [language]);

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
