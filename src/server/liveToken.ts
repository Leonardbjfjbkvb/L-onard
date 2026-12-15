import { GoogleGenAI, Modality } from '@google/genai';
import { buildTeddySystemInstruction, type SupportedLang } from '../data/leonardProfile.ts';
import { LIVE_MODEL_NAME, TEDDY_VOICE_NAME } from '../utils/liveProtocol.ts';

// Ephemeral auth tokens (authTokens.create) require v1alpha on @google/genai >= 3.0.0.
const tokenAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY ?? '',
  apiVersion: 'v1alpha',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export interface EphemeralLiveSessionPayload {
  token: string;
  model: string;
  voice: string;
  lang: SupportedLang;
  systemInstruction: string;
}

export async function createLiveEphemeralSession(
  lang: SupportedLang
): Promise<EphemeralLiveSessionPayload> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing on the server.');
  }

  const now = Date.now();
  const expireTime = new Date(now + 15 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 60 * 1000).toISOString();
  const systemInstruction = buildTeddySystemInstruction(lang);
  const fullModel = `models/${LIVE_MODEL_NAME}`;

  const authToken = await tokenAi.authTokens.create({
    config: {
      uses: 1,
      expireTime,
      newSessionExpireTime,
      liveConnectConstraints: {
        model: fullModel,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: TEDDY_VOICE_NAME,
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
      },
    },
  });

  if (!authToken?.name) {
    throw new Error('Unable to mint an ephemeral Gemini 4 Live session token.');
  }

  return {
    token: authToken.name,
    model: fullModel,
    voice: TEDDY_VOICE_NAME,
    lang,
    systemInstruction,
  };
}
