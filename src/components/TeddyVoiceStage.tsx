import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Mic, MicOff, PhoneOff, Send, Volume2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LEONARD_PROFILE,
  SUPPORTED_LANGUAGES,
  getLanguageOption,
  type SupportedLang,
} from '../data/leonardProfile';
import { useTeddyLive } from '../hooks/useTeddyLive';
import { AcousticPresence } from './AcousticPresence';

interface TeddyVoiceStageProps {
  language: SupportedLang;
  onSelectLanguage: (lang: SupportedLang) => void;
}

export function TeddyVoiceStage({ language, onSelectLanguage }: TeddyVoiceStageProps) {
  const [draftText, setDraftText] = useState('');
  const transcriptBoxRef = useRef<HTMLDivElement | null>(null);
  const langConfig = getLanguageOption(language);

  const {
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
  } = useTeddyLive(language);

  useEffect(() => {
    const box = transcriptBoxRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [transcript]);

  const isLive = status === 'listening' || status === 'speaking';
  const isConnecting = status === 'connecting';

  const statusText =
    status === 'connecting'
      ? langConfig.connectingLabel
      : status === 'speaking'
        ? langConfig.speakingLabel
        : status === 'listening'
          ? langConfig.listeningLabel
          : status === 'error'
            ? errorMessage ?? 'Unable to connect to Teddy.'
            : langConfig.idleLabel;

  const handlePrimaryAction = () => {
    if (isLive || isConnecting) {
      disconnect();
    } else {
      void connect();
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const clean = draftText.trim();
    if (!clean) return;
    setDraftText('');
    void sendTextPrompt(clean);
  };

  return (
    <section
      id="teddy"
      aria-labelledby="hero-heading"
      className="mx-auto max-w-6xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20"
    >
      <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12 lg:gap-12">
        {/* Left Editorial Column */}
        <div className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[var(--color-champagne)]">
              {LEONARD_PROFILE.headline}
            </p>

            <h1
              id="hero-heading"
              className="mt-4 font-serif text-[clamp(2.5rem,4.4vw,3.75rem)] font-medium leading-[1.06] tracking-[-0.02em] text-[var(--color-espresso)] text-balance"
            >
              Teddy, Voice Concierge for Léonard Barbey
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-[1.7] text-[var(--color-stone)]">
              {LEONARD_PROFILE.bio}
            </p>

            {/* 5-Language Selector */}
            <div className="mt-8">
              <p className="mb-2.5 text-xs font-medium text-[var(--color-stone)]">
                Concierge Voice Language · 5 Languages Fluent
              </p>
              <div
                role="group"
                aria-label="Select Teddy's active language"
                className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-cream-muted)] p-1"
              >
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const active = lang.code === language;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectLanguage(lang.code)}
                      className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 ease-editorial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)] ${
                        active
                          ? 'bg-[var(--color-cream-elevated)] text-[var(--color-espresso)] shadow-xs'
                          : 'text-[var(--color-stone)] hover:text-[var(--color-espresso)]'
                      }`}
                    >
                      {lang.nativeName}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Suggested Starters */}
          <div className="mt-10 border-t border-[var(--color-hairline)] pt-6">
            <p className="mb-3 text-xs font-medium text-[var(--color-stone)]">
              Suggested Enquiries
            </p>
            <div className="flex flex-col gap-2">
              {langConfig.prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendTextPrompt(prompt)}
                  className="group flex items-start justify-between gap-3 rounded-lg border border-transparent px-3 py-2 text-left text-sm text-[var(--color-espresso)] transition-colors duration-150 hover:border-[var(--color-hairline)] hover:bg-[var(--color-cream-elevated)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
                >
                  <span>{prompt}</span>
                  <span
                    aria-hidden="true"
                    className="mt-0.5 text-xs text-[var(--color-champagne)] opacity-60 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Interactive Live Voice Studio */}
        <div className="lg:col-span-7">
          <div
            data-testid="teddy-voice-studio"
            data-status={status}
            className="flex h-full flex-col justify-between rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-cream-elevated)] p-6 sm:p-8"
          >
            {/* Studio Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-hairline)] pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-stone)]">
                <Volume2 className="h-3.5 w-3.5 text-[var(--color-champagne)]" aria-hidden="true" />
                <span>Teddy</span>
                <span aria-hidden="true">·</span>
                <span>Professional Male Voice</span>
                <span aria-hidden="true">·</span>
                <span>{langConfig.nativeName}</span>
              </div>

              {transcript.length > 0 && (
                <button
                  type="button"
                  onClick={clearTranscript}
                  className="text-xs font-medium text-[var(--color-stone)] underline-offset-4 hover:text-[var(--color-espresso)] hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
                >
                  {langConfig.clearCta}
                </button>
              )}
            </div>

            {/* Center Presence & Controls */}
            <div className="flex flex-col items-center py-6 text-center">
              <AcousticPresence status={status} levelsRef={levelsRef} />

              <p
                role="status"
                aria-live="polite"
                className={`mt-2 min-h-[20px] max-w-md text-xs leading-relaxed font-medium ${
                  status === 'error' ? 'text-[#8C2D2D]' : 'text-[var(--color-stone)]'
                }`}
              >
                {statusText}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-lg px-6 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 ease-editorial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)] ${
                    isLive || isConnecting
                      ? 'border border-[var(--color-hairline)] bg-[var(--color-cream)] text-[var(--color-espresso)] hover:bg-[var(--color-cream-muted)]'
                      : 'bg-[var(--color-espresso)] text-[var(--color-cream-elevated)] hover:bg-[#332E27]'
                  }`}
                >
                  {isLive || isConnecting ? (
                    <>
                      <PhoneOff className="h-4 w-4" aria-hidden="true" />
                      {langConfig.endCta}
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      {langConfig.speakCta}
                    </>
                  )}
                </button>

                {isLive && micAvailable && (
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-pressed={isMuted}
                    aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)] ${
                      isMuted
                        ? 'border-[#B68973] bg-[#F4E6DF] text-[#6B2E1E]'
                        : 'border-[var(--color-hairline)] bg-[var(--color-cream)] text-[var(--color-espresso)] hover:bg-[var(--color-cream-muted)]'
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="h-4 w-4" aria-hidden="true" />
                        {langConfig.mutedLabel}
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" aria-hidden="true" />
                        {langConfig.micActiveLabel}
                      </>
                    )}
                  </button>
                )}
              </div>

              {notice === 'mic_unavailable' && (
                <p className="mt-3 max-w-md text-xs leading-relaxed text-[var(--color-stone)]">
                  {langConfig.micUnavailableNotice}
                </p>
              )}
            </div>

            {/* Greeting / Live Transcript Window */}
            <div className="border-t border-[var(--color-hairline)] pt-5">
              <div
                ref={transcriptBoxRef}
                aria-label="Conversation transcript"
                className="max-h-56 min-h-[124px] overflow-y-auto pr-1"
              >
                <AnimatePresence mode="wait">
                  {transcript.length === 0 ? (
                    <motion.div
                      key={language}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-1.5"
                    >
                      <p className="text-xs font-medium text-[var(--color-champagne)]">
                        Teddy · Concierge Preview
                      </p>
                      <p className="font-serif text-lg leading-relaxed text-[var(--color-espresso)]">
                        “{langConfig.greetingPreview}”
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="live-transcript"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="space-y-3"
                    >
                      {transcript.map((entry) => (
                        <div key={entry.id} className="space-y-0.5">
                          <p className="text-xs font-medium text-[var(--color-champagne)]">
                            {entry.speaker === 'teddy' ? 'Teddy' : 'You'}
                          </p>
                          <p className="text-sm leading-relaxed text-[var(--color-espresso)]">
                            {entry.text}
                          </p>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Direct Text Input to Live Session */}
              <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2">
                <label htmlFor="teddy-prompt-input" className="sr-only">
                  {langConfig.placeholder}
                </label>
                <input
                  id="teddy-prompt-input"
                  type="text"
                  value={draftText}
                  onChange={(event) => setDraftText(event.target.value)}
                  placeholder={langConfig.placeholder}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-cream)] px-4 py-2 text-sm text-[var(--color-espresso)] placeholder:text-[var(--color-stone)]/75 focus:border-[var(--color-champagne)] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Send message to Teddy"
                  disabled={!draftText.trim() || isConnecting}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-cream)] px-4 py-2 text-sm font-medium text-[var(--color-espresso)] transition-colors duration-150 hover:bg-[var(--color-cream-muted)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{langConfig.askCta}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
