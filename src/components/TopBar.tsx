interface TopBarProps {
  onOpenCv: () => void;
}

export function TopBar({ onOpenCv }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-hairline)] bg-[var(--color-cream)]/92 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <a
          href="#top"
          className="font-serif text-xl font-medium tracking-tight text-[var(--color-espresso)] whitespace-nowrap shrink-0 transition-opacity duration-200 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-champagne)]"
        >
          Léonard Barbey
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--color-stone)]"
        >
          <a
            href="#teddy"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[var(--color-espresso)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-champagne)]"
          >
            Concierge
          </a>
          <a
            href="#experience"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[var(--color-espresso)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-champagne)]"
          >
            Experience
          </a>
          <a
            href="#credentials"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[var(--color-espresso)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-champagne)]"
          >
            Credentials
          </a>
          <a
            href="#contact"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[var(--color-espresso)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-champagne)]"
          >
            Contact
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCv}
            className="min-h-[40px] px-4 py-2 text-xs font-medium tracking-wide text-[var(--color-cream-elevated)] bg-[var(--color-espresso)] rounded-md transition-colors duration-150 hover:bg-[#332E27] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-champagne)]"
          >
            View CV
          </button>
        </div>
      </div>
    </header>
  );
}
