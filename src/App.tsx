import { useState } from 'react';
import { MotionConfig } from 'motion/react';
import type { SupportedLang } from './data/leonardProfile';
import { TopBar } from './components/TopBar';
import { TeddyVoiceStage } from './components/TeddyVoiceStage';
import { DossierSection } from './components/DossierSection';
import { CvModal } from './components/CvModal';

export default function App() {
  const [language, setLanguage] = useState<SupportedLang>('en');
  const [cvOpen, setCvOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="min-h-screen bg-[var(--color-cream)] text-[var(--color-espresso)]">
        <TopBar onOpenCv={() => setCvOpen(true)} />
        <main>
          <TeddyVoiceStage language={language} onSelectLanguage={setLanguage} />
          <DossierSection onOpenCv={() => setCvOpen(true)} />
        </main>
        <CvModal isOpen={cvOpen} onClose={() => setCvOpen(false)} />
      </div>
    </MotionConfig>
  );
}
