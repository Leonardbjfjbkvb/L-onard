import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Mail, MapPin, Phone } from 'lucide-react';
import { LEONARD_PROFILE } from '../data/leonardProfile';

type DossierTab = 'experience' | 'credentials' | 'expertise';

interface DossierSectionProps {
  onOpenCv: () => void;
}

export function DossierSection({ onOpenCv }: DossierSectionProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('experience');

  return (
    <>
      {/* Editorial Dossier */}
      <section
        id="experience"
        aria-labelledby="dossier-heading"
        className="mx-auto max-w-6xl border-t border-[var(--color-hairline)] px-6 py-16"
      >
        <div id="credentials" className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[var(--color-champagne)]">
              Curriculum Dossier
            </p>
            <h2
              id="dossier-heading"
              className="mt-2 font-serif text-3xl font-medium tracking-tight text-[var(--color-espresso)] sm:text-4xl"
            >
              Background &amp; Provenance
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Dossier sections"
            className="inline-flex max-w-full flex-wrap items-center gap-1 self-start rounded-lg border border-[var(--color-hairline)] bg-[var(--color-cream-muted)] p-1 md:self-auto"
          >
            {(
              [
                { id: 'experience', label: 'Experience' },
                { id: 'credentials', label: 'Education & Leadership' },
                { id: 'expertise', label: 'Expertise & Languages' },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 ease-editorial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)] ${
                    selected
                      ? 'bg-[var(--color-cream-elevated)] text-[var(--color-espresso)] shadow-xs'
                      : 'text-[var(--color-stone)] hover:text-[var(--color-espresso)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10">
          <AnimatePresence mode="wait">
            {activeTab === 'experience' && (
              <motion.div
                key="experience"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="divide-y divide-[var(--color-hairline)] border-t border-b border-[var(--color-hairline)]"
              >
                {LEONARD_PROFILE.experience.map((item) => (
                  <article
                    key={item.id}
                    className="grid grid-cols-1 gap-4 py-7 md:grid-cols-12 md:gap-8"
                  >
                    <div className="md:col-span-4">
                      <p className="text-xs font-medium tabular-nums text-[var(--color-champagne)]">
                        {item.period}
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-[var(--color-espresso)]">
                        {item.organization}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--color-stone)]">
                        {item.role}
                        <span aria-hidden="true"> · </span>
                        {item.location}
                      </p>
                      {item.parentGroup && (
                        <p className="mt-2 text-xs text-[var(--color-stone)]/90">
                          {item.parentGroup}
                        </p>
                      )}
                    </div>

                    <div className="md:col-span-8">
                      <p className="text-[15px] leading-relaxed text-[var(--color-espresso)]">
                        {item.summary}
                      </p>
                      <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-[var(--color-stone)]">
                        {item.highlights.map((bullet) => (
                          <li key={bullet} className="flex items-start gap-2.5">
                            <span aria-hidden="true" className="text-[var(--color-champagne)]">
                              —
                            </span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                ))}
              </motion.div>
            )}

            {activeTab === 'credentials' && (
              <motion.div
                key="credentials"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 gap-12 border-t border-[var(--color-hairline)] pt-8 md:grid-cols-2"
              >
                <div>
                  <h3 className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
                    Education
                  </h3>
                  <div className="mt-6 divide-y divide-[var(--color-hairline)] border-t border-[var(--color-hairline)]">
                    {LEONARD_PROFILE.education.map((edu) => (
                      <div key={edu.id} className="py-5">
                        <p className="text-xs font-medium tabular-nums text-[var(--color-champagne)]">
                          {edu.period}
                        </p>
                        <p className="mt-1 text-base font-medium text-[var(--color-espresso)]">
                          {edu.institution}
                        </p>
                        <p className="mt-0.5 text-sm text-[var(--color-stone)]">
                          {edu.program}
                          <span aria-hidden="true"> · </span>
                          {edu.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
                    Leadership &amp; Associations
                  </h3>
                  <div className="mt-6 divide-y divide-[var(--color-hairline)] border-t border-[var(--color-hairline)]">
                    {LEONARD_PROFILE.leadership.map((lead) => (
                      <div key={lead.id} className="py-5">
                        <p className="text-xs font-medium tabular-nums text-[var(--color-champagne)]">
                          {lead.period}
                        </p>
                        <p className="mt-1 text-base font-medium text-[var(--color-espresso)]">
                          {lead.organization}
                          <span aria-hidden="true"> · </span>
                          <span className="font-normal text-[var(--color-stone)]">{lead.role}</span>
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-stone)]">
                          {lead.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'expertise' && (
              <motion.div
                key="expertise"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 gap-10 border-t border-[var(--color-hairline)] pt-8 md:grid-cols-3"
              >
                <div>
                  <h3 className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
                    Core Expertise
                  </h3>
                  <ul className="mt-5 space-y-2.5 text-sm text-[var(--color-stone)]">
                    {LEONARD_PROFILE.expertise.map((item) => (
                      <li key={item} className="border-b border-[var(--color-hairline)] pb-2.5">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
                    Personal Qualities
                  </h3>
                  <ul className="mt-5 space-y-2.5 text-sm text-[var(--color-stone)]">
                    {LEONARD_PROFILE.qualities.map((quality) => (
                      <li key={quality} className="border-b border-[var(--color-hairline)] pb-2.5">
                        {quality}
                      </li>
                    ))}
                  </ul>
                  <h4 className="mt-7 font-serif text-xl font-medium text-[var(--color-espresso)]">
                    Interests
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-stone)]">
                    {LEONARD_PROFILE.interests.join(' · ')}
                  </p>
                </div>

                <div>
                  <h3 className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
                    Spoken Languages
                  </h3>
                  <div className="mt-5 divide-y divide-[var(--color-hairline)] border-t border-b border-[var(--color-hairline)]">
                    {LEONARD_PROFILE.cvLanguages.map((lang) => (
                      <div key={lang.language} className="flex items-center justify-between py-3 text-sm">
                        <span className="font-medium text-[var(--color-espresso)]">
                          {lang.language}
                        </span>
                        <span className="text-[var(--color-stone)]">{lang.level}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-[var(--color-stone)]">
                    Teddy Voice Concierge speaks English, French, Spanish, Portuguese, and Mandarin Chinese.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Contact & Direct Dossier Footer */}
      <footer
        id="contact"
        className="border-t border-[var(--color-hairline)] bg-[var(--color-cream-elevated)]"
      >
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-6 py-12 md:flex-row md:items-center">
          <div>
            <p className="font-serif text-2xl font-medium text-[var(--color-espresso)]">
              {LEONARD_PROFILE.fullName}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--color-stone)]">
              <a
                href={`mailto:${LEONARD_PROFILE.contact.email}`}
                className="inline-flex items-center gap-2 transition-colors hover:text-[var(--color-espresso)]"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--color-champagne)]" aria-hidden="true" />
                {LEONARD_PROFILE.contact.email}
              </a>
              <a
                href={`tel:${LEONARD_PROFILE.contact.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-2 tabular-nums transition-colors hover:text-[var(--color-espresso)]"
              >
                <Phone className="h-3.5 w-3.5 text-[var(--color-champagne)]" aria-hidden="true" />
                {LEONARD_PROFILE.contact.phone}
              </a>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[var(--color-champagne)]" aria-hidden="true" />
                {LEONARD_PROFILE.contact.location}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCv}
              className="min-h-[40px] rounded-md border border-[var(--color-hairline)] bg-[var(--color-cream)] px-4 py-2 text-xs font-medium text-[var(--color-espresso)] transition-colors duration-150 hover:bg-[var(--color-cream-muted)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
            >
              Preview CV
            </button>
            <a
              href={LEONARD_PROFILE.contact.cvPdfPath}
              download="Leonard_Barbey_CV.pdf"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[var(--color-espresso)] px-4 py-2 text-xs font-medium text-[var(--color-cream-elevated)] transition-colors duration-150 hover:bg-[#332E27] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download PDF
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
