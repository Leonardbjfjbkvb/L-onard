import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRmsLevel,
  downsampleTo16k,
  float32ToInt16Pcm,
  float32ToPcm16Base64,
  int16PcmToFloat32,
  pcm16Base64ToFloat32,
} from './audioPcm';

test('float32ToInt16Pcm clamps out-of-range values and converts accurately', () => {
  const input = new Float32Array([-1.5, -1.0, 0, 0.5, 1.0, 1.8]);
  const int16 = float32ToInt16Pcm(input);
  assert.equal(int16[0], -32768);
  assert.equal(int16[1], -32768);
  assert.equal(int16[2], 0);
  assert.equal(int16[3], 16384);
  assert.equal(int16[4], 32767);
  assert.equal(int16[5], 32767);
});

test('PCM16 base64 round-trip preserves waveform samples within quantization tolerance', () => {
  const original = new Float32Array([0, 0.25, -0.25, 0.75, -0.75, 0.99, -0.99]);
  const base64 = float32ToPcm16Base64(original);
  const decoded = pcm16Base64ToFloat32(base64);

  assert.equal(decoded.length, original.length);
  for (let i = 0; i < original.length; i += 1) {
    assert.ok(Math.abs(decoded[i] - original[i]) < 0.0002);
  }
});

test('int16PcmToFloat32 handles full negative and positive range', () => {
  const int16 = new Int16Array([-32768, 0, 32767]);
  const float32 = int16PcmToFloat32(int16);
  assert.equal(float32[0], -1);
  assert.equal(float32[1], 0);
  assert.ok(Math.abs(float32[2] - 1) < 0.0001);
});

test('computeRmsLevel returns 0 for silence and clamps loud signals to 1', () => {
  assert.equal(computeRmsLevel(new Float32Array(0)), 0);
  assert.equal(computeRmsLevel(new Float32Array([0, 0, 0, 0])), 0);
  const loud = new Float32Array([0.9, -0.9, 0.9, -0.9]);
  assert.equal(computeRmsLevel(loud), 1);
  const soft = new Float32Array([0.1, -0.1, 0.1, -0.1]);
  const level = computeRmsLevel(soft);
  assert.ok(level > 0.2 && level < 0.4);
});

test('downsampleTo16k converts 48kHz audio to 16kHz and passes through 16kHz unchanged', () => {
  const same = new Float32Array([0.1, 0.2, 0.3]);
  assert.equal(downsampleTo16k(same, 16000), same);

  const at48k = new Float32Array([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]);
  const down = downsampleTo16k(at48k, 48000);
  assert.equal(down.length, 3);
  assert.ok(Math.abs(down[0] - 0) < 0.001);
  assert.ok(Math.abs(down[1] - 0.3) < 0.001);
  assert.ok(Math.abs(down[2] - 0.6) < 0.001);
});
