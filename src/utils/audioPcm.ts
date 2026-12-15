/**
 * Pure PCM audio conversion utilities for Gemini Live API.
 * Input microphone stream: 16kHz signed 16-bit little-endian PCM.
 * Output model audio stream: 24kHz signed 16-bit little-endian PCM.
 */

export function float32ToInt16Pcm(float32: Float32Array): Int16Array {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return int16;
}

export function int16PcmToFloat32(int16: Int16Array): Float32Array {
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i += 1) {
    const sample = int16[i];
    float32[i] = sample < 0 ? sample / 0x8000 : sample / 0x7fff;
  }
  return float32;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = float32ToInt16Pcm(float32);
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  return uint8ArrayToBase64(bytes);
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const bytes = base64ToUint8Array(base64);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const int16 = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    int16[i] = view.getInt16(i * 2, true);
  }
  return int16PcmToFloat32(int16);
}

export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    sumSquares += v * v;
  }
  const rms = Math.sqrt(sumSquares / samples.length);
  return Math.min(1, rms * 3.2);
}

export function downsampleTo16k(samples: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000 || inputSampleRate <= 0 || samples.length === 0) {
    return samples;
  }
  const ratio = inputSampleRate / 16000;
  const outputLength = Math.max(1, Math.floor(samples.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(samples.length - 1, low + 1);
    const frac = srcIndex - low;
    result[i] = samples[low] * (1 - frac) + samples[high] * frac;
  }
  return result;
}
