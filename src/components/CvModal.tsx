import { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { LEONARD_PROFILE } from '../data/leonardProfile';

interface CvModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CvModal({ isOpen, onClose }: CvModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1915]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-modal-title"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--color-hairline)] bg-[var(--color-cream-elevated)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--color-hairline)] px-6 py-4">
          <div>
            <h2 id="cv-modal-title" className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
              Léonard Barbey — Curriculum Vitae
            </h2>
            <p className="text-xs text-[var(--color-stone)]">
              Luxury Client Experience · Champagne &amp; Wine Tourism
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={LEONARD_PROFILE.contact.cvPdfPath}
              download="Leonard_Barbey_CV.pdf"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--color-hairline)] bg-[var(--color-cream)] px-4 py-2 text-xs font-medium text-[var(--color-espresso)] transition-colors duration-150 hover:bg-[var(--color-cream-muted)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close CV preview"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--color-hairline)] bg-[var(--color-cream)] text-[var(--color-espresso)] transition-colors duration-150 hover:bg-[var(--color-cream-muted)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[var(--color-cream-muted)]">
          <iframe
            src={LEONARD_PROFILE.contact.cvPdfPath}
            title="Léonard Barbey Curriculum Vitae PDF"
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
