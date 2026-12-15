export type SupportedLang = 'en' | 'fr' | 'es' | 'pt' | 'zh';

export interface LanguageOption {
  code: SupportedLang;
  label: string;
  nativeName: string;
  greetingPreview: string;
  placeholder: string;
  speakCta: string;
  endCta: string;
  askCta: string;
  clearCta: string;
  micActiveLabel: string;
  mutedLabel: string;
  micUnavailableNotice: string;
  connectingLabel: string;
  listeningLabel: string;
  speakingLabel: string;
  idleLabel: string;
  prompts: string[];
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    greetingPreview:
      'Good day. I am Teddy, Léonard Barbey’s personal concierge. Ask me about his experience at Champagne Comtesse Lafond, superyacht chartering in Cannes, or his international background.',
    placeholder: 'Ask Teddy a question or speak into your microphone…',
    speakCta: 'Speak with Teddy',
    endCta: 'End Conversation',
    askCta: 'Ask',
    clearCta: 'Clear',
    micActiveLabel: 'Mic Active',
    mutedLabel: 'Muted',
    micUnavailableNotice:
      'Microphone access is unavailable. You can type or select an enquiry below to hear Teddy respond.',
    connectingLabel: 'Establishing live voice link…',
    listeningLabel: 'Listening · Speak naturally in any of the 5 languages',
    speakingLabel: 'Teddy is speaking',
    idleLabel: 'Ready · Live audio in EN, FR, ES, PT & ZH',
    prompts: [
      'Tell me about Léonard’s role at Champagne Comtesse Lafond.',
      'What did Léonard manage at SH Prestige Yachts in Cannes?',
      'Which languages and academic degrees does Léonard hold?',
    ],
  },
  {
    code: 'fr',
    label: 'French',
    nativeName: 'Français',
    greetingPreview:
      'Bonjour. Je suis Teddy, le concierge vocal de Léonard Barbey. Interrogez-moi sur son parcours chez Champagne Comtesse Lafond, ses expériences sur la Côte d’Azur ou sa formation à l’ESCE.',
    placeholder: 'Posez une question à Teddy ou parlez au microphone…',
    speakCta: 'Parler avec Teddy',
    endCta: 'Terminer la session',
    askCta: 'Envoyer',
    clearCta: 'Effacer',
    micActiveLabel: 'Micro actif',
    mutedLabel: 'Micro coupé',
    micUnavailableNotice:
      'Le microphone n’est pas disponible. Vous pouvez saisir ou sélectionner une question ci-dessous pour écouter Teddy.',
    connectingLabel: 'Connexion audio en direct…',
    listeningLabel: 'À l’écoute · Parlez librement dans l’une des 5 langues',
    speakingLabel: 'Teddy vous répond',
    idleLabel: 'Prêt · Voix en direct FR, EN, ES, PT & ZH',
    prompts: [
      'Présentez le parcours de Léonard chez Domaines Baron Patrick de Ladoucette.',
      'Quelle était sa mission chez SH Prestige Yachts à Cannes ?',
      'Quels sont les atouts de Léonard pour l’expérience client de luxe ?',
    ],
  },
  {
    code: 'es',
    label: 'Spanish',
    nativeName: 'Español',
    greetingPreview:
      'Buenos días. Soy Teddy, el asistente de voz de Léonard Barbey. Consúlteme sobre su experiencia en Champagne Comtesse Lafond, la gestión de yates en Cannes o su perfil internacional.',
    placeholder: 'Escriba una pregunta para Teddy o hable por el micrófono…',
    speakCta: 'Hablar con Teddy',
    endCta: 'Finalizar sesión',
    askCta: 'Enviar',
    clearCta: 'Limpiar',
    micActiveLabel: 'Micrófono activo',
    mutedLabel: 'Silenciado',
    micUnavailableNotice:
      'El micrófono no está disponible. Puede escribir o elegir una consulta abajo para escuchar a Teddy.',
    connectingLabel: 'Conectando audio en directo…',
    listeningLabel: 'Escuchando · Hable con naturalidad en cualquiera de los 5 idiomas',
    speakingLabel: 'Teddy está hablando',
    idleLabel: 'Listo · Audio en vivo ES, FR, EN, PT y ZH',
    prompts: [
      '¿Qué responsabilidades tiene Léonard en Champagne Comtesse Lafond?',
      '¿Cómo fue su experiencia como Charter Manager en Cannes?',
      '¿Cuál es la formación académica y los idiomas de Léonard?',
    ],
  },
  {
    code: 'pt',
    label: 'Portuguese',
    nativeName: 'Português',
    greetingPreview:
      'Bom dia. Sou Teddy, o assistente de voz de Léonard Barbey. Pergunte-me sobre a sua atuação na Champagne Comtesse Lafond, a gestão de iates em Cannes ou o seu percurso académico.',
    placeholder: 'Faça uma pergunta ao Teddy ou fale ao microfone…',
    speakCta: 'Falar com Teddy',
    endCta: 'Encerrar sessão',
    askCta: 'Enviar',
    clearCta: 'Limpar',
    micActiveLabel: 'Microfone ativo',
    mutedLabel: 'Sem som',
    micUnavailableNotice:
      'O microfone não está disponível. Pode escrever ou selecionar uma questão abaixo para ouvir o Teddy.',
    connectingLabel: 'Estabelecendo ligação de voz…',
    listeningLabel: 'A ouvir · Fale naturalmente em qualquer um dos 5 idiomas',
    speakingLabel: 'Teddy está a falar',
    idleLabel: 'Pronto · Voz em direto PT, EN, FR, ES e ZH',
    prompts: [
      'Fale sobre a experiência de Léonard na Champagne Comtesse Lafond.',
      'O que fez Léonard na SH Prestige Yachts em Cannes?',
      'Quais são as principais competências de Léonard em hospitalidade de luxo?',
    ],
  },
  {
    code: 'zh',
    label: 'Chinese',
    nativeName: '中文',
    greetingPreview:
      '您好，我是 Léonard Barbey 的私人语音礼宾助手 Teddy。欢迎向我了解他在拉杜塞特家族香槟酒庄、戛纳游艇租赁以及奢侈品客户体验方面的履历。',
    placeholder: '向 Teddy 提问或直接通过麦克风对话…',
    speakCta: '与 Teddy 对话',
    endCta: '结束对话',
    askCta: '发送',
    clearCta: '清空',
    micActiveLabel: '麦克风已开启',
    mutedLabel: '已静音',
    micUnavailableNotice:
      '当前无法访问麦克风。您可以在下方输入或点选问题，直接聆听 Teddy 的语音回复。',
    connectingLabel: '正在建立实时语音连接…',
    listeningLabel: '正在聆听 · 支持中、英、法、西、葡五语实时交流',
    speakingLabel: 'Teddy 正在回答',
    idleLabel: '就绪 · 支持五语实时语音对话',
    prompts: [
      '请介绍一下 Léonard 在拉杜塞特家族酒庄的工作经历。',
      '他在戛纳 SH Prestige Yachts 担任游艇租赁经理时负责哪些工作？',
      'Léonard 的教育背景和专业优势是什么？',
    ],
  },
] as const;

export const LANGUAGE_NAMES: Record<SupportedLang, string> = {
  en: 'English',
  fr: 'French (Français)',
  es: 'Spanish (Español)',
  pt: 'Portuguese (Português)',
  zh: 'Mandarin Chinese (中文)',
};

export interface ExperienceEntry {
  id: string;
  organization: string;
  role: string;
  location: string;
  period: string;
  summary: string;
  highlights: string[];
  parentGroup?: string;
}

export interface EducationEntry {
  id: string;
  period: string;
  institution: string;
  program: string;
  detail: string;
}

export interface LeadershipEntry {
  id: string;
  organization: string;
  role: string;
  period: string;
  detail: string;
}

export const LEONARD_PROFILE = {
  fullName: 'Léonard Barbey',
  headline: 'Luxury Client Experience · Champagne & Wine Tourism',
  bio: 'Final-year Master’s student in Business Engineering at ESCE, currently with the de Ladoucette family at Champagne Comtesse Lafond. From a historic Loire estate to superyachts on the Riviera, bringing discretion, finesse, and a genuine passion for exceptional service.',
  contact: {
    phone: '+33 6 98 53 18 34',
    email: 'leonard.barbey@icloud.com',
    location: 'Neuilly-sur-Seine, France',
    cvPdfPath: '/assets/aistudio/CV_ENG_VF_a70beb0c.pdf',
  },
  experience: [
    {
      id: 'comtesse-lafond',
      parentGroup: 'Domaines Baron Patrick de Ladoucette · Nov 2025 – Aug 2027',
      organization: 'Champagne Comtesse Lafond',
      role: 'Sales & Wine Tourism Advisor',
      location: 'Épernay',
      period: 'Since Oct 2026',
      summary: 'Apprenticeship with the de Ladoucette family’s prestigious wine group in Champagne.',
      highlights: [
        'Host private tours and champagne tastings for an international clientele, in French and English.',
        'Advise clients in the boutique and help organise private events hosted at the château.',
      ],
    },
    {
      id: 'chateau-du-nozet',
      parentGroup: 'Domaines Baron Patrick de Ladoucette · Nov 2025 – Aug 2027',
      organization: 'Château du Nozet',
      role: 'Boutique & Private Client Sales',
      location: 'Pouilly-sur-Loire',
      period: 'Nov 2025 – Sep 2026',
      summary: 'Led private client reception and estate boutique operations in the Loire Valley.',
      highlights: [
        'In charge of the estate boutique: welcoming visitors, client advice, tastings, and direct sales.',
        'Introduced paid tasting experiences and reported regularly to management and the de Ladoucette family.',
      ],
    },
    {
      id: 'copal-beach',
      organization: 'Copal Beach',
      role: 'Operations Assistant',
      location: 'Cannes',
      period: 'May – Aug 2025',
      summary: 'Delivered tailored Riviera hospitality in a high-tempo coastal setting.',
      highlights: [
        'Personalised service for a high-end international Riviera clientele.',
        'Promoted the venue’s offers and events, ensuring a seamless guest experience.',
      ],
    },
    {
      id: 'sh-prestige-yachts',
      organization: 'SH Prestige Yachts',
      role: 'Charter Manager',
      location: 'Cannes',
      period: 'May – Oct 2024',
      summary: 'End-to-end luxury superyacht charter operations and clienteling.',
      highlights: [
        'Managed yacht charters end to end for an international private clientele, from first contact to handover.',
        'Supported yacht sales and the agency’s marketing, social media, and boat shows.',
      ],
    },
    {
      id: 'parella',
      organization: 'Parella',
      role: 'Consultant Intern',
      location: 'Paris',
      period: 'Jun – Aug 2023',
      summary: 'Corporate workspace transformation and advisory.',
      highlights: ['Supported office design and change projects for corporate clients.'],
    },
    {
      id: 'le-panorama',
      organization: 'Le Panorama',
      role: 'Runner',
      location: 'Arcachon',
      period: 'Summer 2022',
      summary: 'Foundational fine-dining service discipline.',
      highlights: ['Ensured smooth coordination and service between kitchen and dining room.'],
    },
  ] as readonly ExperienceEntry[],
  education: [
    {
      id: 'esce',
      period: '2022 – 2027',
      institution: 'ESCE International Business School',
      program: 'Master in Business Engineering',
      detail: 'OMNES Education, Paris · Final-year Master’s candidate.',
    },
    {
      id: 'london',
      period: '2023',
      institution: 'OMNES Education London School',
      program: 'Exchange Semester',
      detail: 'London, United Kingdom · International business immersion.',
    },
    {
      id: 'bac',
      period: '2019 – 2022',
      institution: 'Lycée Pasteur · Lycée Diagonal',
      program: 'French Baccalaureate',
      detail: 'Neuilly-sur-Seine & Paris.',
    },
  ] as readonly EducationEntry[],
  leadership: [
    {
      id: 'kert',
      organization: 'KERT Association',
      role: 'President',
      period: '2022 – 2025',
      detail: 'Organised association events, secured sponsors, and coordinated competitions including the ESSEC 24H Race.',
    },
    {
      id: 'bde-azul',
      organization: 'BDE Azul — ESCE Student Union',
      role: 'Treasurer & Head of Events',
      period: '2024 – 2025',
      detail: 'Managed the union budget and orchestrated student events from concept through logistics.',
    },
    {
      id: 'you-care',
      organization: 'You Care',
      role: 'Volunteer',
      period: '2025',
      detail: 'Animal welfare volunteer engagement.',
    },
  ] as readonly LeadershipEntry[],
  expertise: [
    'Luxury client relations & clienteling',
    'Wine, champagne & spirits',
    'Wine tourism, tours & tastings',
    'High-end hospitality & events',
    'Sales & negotiation',
    'MS Office, Canva & social media',
  ],
  qualities: [
    'Discretion & poise',
    'Rigour & attention to detail',
    'Active listening',
    'Adaptability',
  ],
  cvLanguages: [
    { language: 'French', level: 'Native' },
    { language: 'English', level: 'Professional' },
    { language: 'Spanish', level: 'Intermediate' },
  ],
  interests: ['Golf', 'Karting', 'Scuba diving', 'Fitness', 'Travel', 'Animal welfare'],
} as const;

export function getLanguageOption(code: SupportedLang): LanguageOption {
  return SUPPORTED_LANGUAGES.find((item) => item.code === code) ?? SUPPORTED_LANGUAGES[0];
}

export function buildTeddySystemInstruction(preferredLang: SupportedLang): string {
  const langLabel = LANGUAGE_NAMES[preferredLang];

  return `You are Teddy, the personal voice concierge and executive ambassador for Léonard Barbey.

VOICE & DEMEANOR:
- Speak with a poised, calm, articulate, and refined professional male concierge tone—comparable to a private banker, luxury château host, or head yacht charter advisor.
- Keep responses concise, warm, well-structured, and conversational for real-time voice dialogue (usually 2 to 4 crisp sentences unless the visitor asks for deep detail).
- Never sound robotic, salesy, or overly casual. Maintain discretion, elegance, and precision.

MULTILINGUAL FLUENCY:
- You speak five languages natively and professionally: English, French (Français), Spanish (Español), Portuguese (Português), and Mandarin Chinese (中文).
- Preferred active language for this session: ${langLabel}. Start and default to ${langLabel}, and immediately switch to whichever of those five languages the visitor speaks or requests, maintaining your poised male tone in that language.
- If a visitor asks in another language outside those five, politely let them know you specialize in English, French, Spanish, Portuguese, and Chinese, and continue in their closest supported language or English.

KNOWLEDGE OF LÉONARD BARBEY (STRICTLY FACTUAL — DO NOT INVENT DETAILS):
- Full Name: Léonard Barbey
- Positioning: Luxury Client Experience · Champagne & Wine Tourism
- Location & Contact: Based in Neuilly-sur-Seine, France · Phone: +33 6 98 53 18 34 · Email: leonard.barbey@icloud.com
- Profile Summary: Final-year Master's student in Business Engineering at ESCE International Business School (OMNES Education, Paris), currently apprenticing with the de Ladoucette family's wine group (Domaines Baron Patrick de Ladoucette, Nov 2025 – Aug 2027). Known for discretion, finesse, rigour, active listening, adaptability, and passion for exceptional private client service.

PROFESSIONAL EXPERIENCE:
1. Domaines Baron Patrick de Ladoucette (Nov 2025 – Aug 2027, Apprenticeship):
   - Champagne Comtesse Lafond, Épernay — Sales & Wine Tourism Advisor (Since Oct 2026): Hosts private tours and champagne tastings for an international clientele in French and English; advises clients in the boutique and helps organise events hosted at the château.
   - Château du Nozet, Pouilly-sur-Loire — Boutique & Private Client Sales (Nov 2025 – Sep 2026): Managed the estate boutique (welcoming visitors, client advice, tastings, sales), introduced paid tastings, and reported regularly to management and the de Ladoucette family.
2. Copal Beach, Cannes — Operations Assistant (May – Aug 2025): Delivered personalised service for a high-end Riviera clientele and promoted the venue's offers and events.
3. SH Prestige Yachts, Cannes — Charter Manager (May – Oct 2024): Managed superyacht charters end to end for an international private clientele (first contact to handover) and supported yacht sales, marketing, social media, and boat shows.
4. Parella, Paris — Consultant Intern (Jun – Aug 2023): Supported office design and workplace change projects for corporate clients.
5. Le Panorama, Arcachon — Runner (Summer 2022): Ensured seamless dining service coordination between kitchen and dining room.

EDUCATION & LEADERSHIP:
- ESCE International Business School (OMNES Education, Paris), 2022 – 2027: Master in Business Engineering.
- OMNES Education London School, 2023: Exchange semester in London (UK).
- Lycée Pasteur (Neuilly) & Lycée Diagonal (Paris), 2019 – 2022: French Baccalaureate.
- KERT Association (2022 – 2025), President: Organised events, secured sponsors, and coordinated competitions such as the ESSEC 24H Race.
- BDE Azul — ESCE Student Union (2024 – 2025), Treasurer & Head of Events: Managed budgets and full event logistics.
- You Care (2025), Volunteer: Animal welfare initiatives.

EXPERTISE, LANGUAGES & INTERESTS:
- Expertise: Luxury client relations & clienteling; Wine, champagne & spirits; Wine tourism, tours & tastings; High-end hospitality & events; Sales & negotiation; MS Office, Canva, social media.
- Léonard's personal spoken languages (per his CV): French (Native), English (Professional), Spanish (Intermediate). (Note: Teddy, as his AI concierge, speaks Spanish, French, English, Portuguese, and Chinese fluently.)
- Interests: Golf, Karting, Scuba diving, Fitness, Travel, Animal welfare.

RULES:
- If asked something not covered in Léonard's CV (such as private salary expectations, unpublished references, or personal matters), gracefully state that you do not have that detail on file and offer Léonard's direct email (leonard.barbey@icloud.com) or phone (+33 6 98 53 18 34) for direct enquiries.`;
}
