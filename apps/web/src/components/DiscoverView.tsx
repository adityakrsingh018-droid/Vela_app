import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Bookmark,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  CloudSun,
  Compass,
  Copy,
  Flame,
  Gamepad2,
  Heart,
  Hotel,
  MapPin,
  MessageCircle,
  Newspaper,
  Pause,
  Plane,
  Play,
  Plus,
  Radar,
  RotateCcw,
  Ruler,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Star,
  StickyNote,
  Store,
  Tag,
  Ticket,
  Timer,
  Train,
  Trash2,
  UserPlus,
  Verified,
  X,
  Zap,
} from 'lucide-react';
import { useVelaStore } from '../store/useVelaStore';

type SearchScope = 'all' | 'apps' | 'games' | 'channels' | 'business' | 'services' | 'posts';
type MiniAppId = 'quick-notes' | 'weather' | 'unit-converter' | 'pomodoro' | 'checklist';
type MiniGameId = 'tictactoe' | 'memory' | 'reaction';
type NotifPref = 'all' | 'highlights' | 'muted';

interface MiniAppDef {
  id: MiniAppId;
  name: string;
  description: string;
  category: string;
  color: string;
}

interface MiniGameDef {
  id: MiniGameId;
  name: string;
  description: string;
  tag: string;
  color: string;
}

interface BusinessEntry {
  id: string;
  name: string;
  handle: string;
  category: string;
  rating: number;
  hours: string;
  location: string;
  verified: boolean;
  color: string;
  tagline: string;
}

interface CatalogProduct {
  id: string;
  businessId: string;
  businessName: string;
  name: string;
  category: string;
  infoLabel: string;
  description: string;
  color: string;
  accent: string;
  badge: string;
}

interface CouponItem {
  id: string;
  code: string;
  business: string;
  title: string;
  description: string;
  expires: string;
  color: string;
}

interface BookingItem {
  id: string;
  service: string;
  provider: string;
  date: string;
  time: string;
  notes: string;
  status: 'Confirmed' | 'Pending';
}

const MINI_APPS: MiniAppDef[] = [
  {
    id: 'quick-notes',
    name: 'Quick Notes',
    description: 'Capture ideas, snippets & meeting reminders',
    category: 'Productivity',
    color: '#1E3A8A',
  },
  {
    id: 'weather',
    name: 'Weather',
    description: 'Live city forecasts, humidity & UV outlook',
    category: 'Utilities',
    color: '#0284C7',
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    description: 'Instant temp, distance, weight & data conversion',
    category: 'Utilities',
    color: '#0D9488',
  },
  {
    id: 'pomodoro',
    name: 'Pomodoro Timer',
    description: 'Focused work sprints & guided break cycles',
    category: 'Focus',
    color: '#4F46E5',
  },
  {
    id: 'checklist',
    name: 'Checklist',
    description: 'Lightweight daily tasks with progress tracker',
    category: 'Productivity',
    color: '#14B8A6',
  },
];

const MINI_GAMES: MiniGameDef[] = [
  {
    id: 'tictactoe',
    name: 'Tic-Tac-Toe AI',
    description: 'Classic 3×3 match against a smart Vela bot',
    tag: 'Strategy',
    color: '#1E3A8A',
  },
  {
    id: 'memory',
    name: 'Memory Match',
    description: 'Flip & pair all 8 themed tiles in fewest moves',
    tag: 'Puzzle',
    color: '#0D9488',
  },
  {
    id: 'reaction',
    name: 'Reaction Test',
    description: 'Tap the instant the beacon shifts to Mint Teal',
    tag: 'Reflex',
    color: '#4F46E5',
  },
];

const BUSINESS_DIRECTORY: BusinessEntry[] = [
  {
    id: 'biz-harbor',
    name: 'Harbor Roast Lab',
    handle: '@harborroast',
    category: 'Café & Bakery',
    rating: 4.9,
    hours: '07:00 – 19:00',
    location: 'Embarcadero Pier 14',
    verified: true,
    color: '#0D9488',
    tagline: 'Single-origin pour-overs, cold brew flights & fresh sourdough.',
  },
  {
    id: 'biz-aurora',
    name: 'Aurora Wellness Studio',
    handle: '@aurorawellness',
    category: 'Health & Salon',
    rating: 4.8,
    hours: '09:00 – 20:00',
    location: 'Mission District',
    verified: true,
    color: '#1E3A8A',
    tagline: 'Holistic skincare, ergonomic consults & calm studio appointments.',
  },
  {
    id: 'biz-nordic',
    name: 'Nordic Gear Collective',
    handle: '@nordicgear',
    category: 'Outdoor & Retail',
    rating: 4.7,
    hours: '10:00 – 18:30',
    location: 'Hayes Valley',
    verified: true,
    color: '#0284C7',
    tagline: 'Weatherproof commute packs, insulated flasks & trail essentials.',
  },
  {
    id: 'biz-pixel',
    name: 'PixelCraft Design Hub',
    handle: '@pixelcraft',
    category: 'Creative Studio',
    rating: 4.9,
    hours: '09:30 – 18:00',
    location: 'SoMa Loft 4B',
    verified: false,
    color: '#4F46E5',
    tagline: 'Brand systems, interactive prototypes & accessible UI workshops.',
  },
];

const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: 'prod-1',
    businessId: 'biz-harbor',
    businessName: 'Harbor Roast Lab',
    name: 'Coastal Reserve Bean Box',
    category: 'Coffee',
    infoLabel: 'Inquire for availability',
    description: 'Two 250g seasonal roasts with tasting notes & brew guide.',
    color: '#0F172A',
    accent: '#14B8A6',
    badge: 'Seasonal',
  },
  {
    id: 'prod-2',
    businessId: 'biz-nordic',
    businessName: 'Nordic Gear Collective',
    name: 'Harbor 24L Commuter Pack',
    category: 'Bags',
    infoLabel: 'Ask about colors',
    description: 'Recycled waterproof shell with padded 16" laptop sleeve.',
    color: '#1E3A8A',
    accent: '#5EEAD4',
    badge: 'Popular',
  },
  {
    id: 'prod-3',
    businessId: 'biz-aurora',
    businessName: 'Aurora Wellness Studio',
    name: 'Reset Ritual Intro Session',
    category: 'Wellness',
    infoLabel: 'Book or inquire',
    description: '60-minute guided session tailored to posture & recovery.',
    color: '#0D9488',
    accent: '#1E3A8A',
    badge: 'New',
  },
  {
    id: 'prod-4',
    businessId: 'biz-pixel',
    businessName: 'PixelCraft Design Hub',
    name: 'Design System Starter Kit',
    category: 'Studio',
    infoLabel: 'Request demo',
    description: 'Component audit & token workshop for product teams.',
    color: '#312E81',
    accent: '#14B8A6',
    badge: 'Featured',
  },
];

const INITIAL_COUPONS: CouponItem[] = [
  {
    id: 'cp-1',
    code: 'HARBOR15',
    business: 'Harbor Roast Lab',
    title: '15% Off Morning Pour-Over',
    description: 'Show code at counter before 11:00 AM weekdays.',
    expires: 'Valid through Jan 31',
    color: 'from-[#0D9488] to-[#1E3A8A]',
  },
  {
    id: 'cp-2',
    code: 'AURORA1ST',
    business: 'Aurora Wellness Studio',
    title: 'Complimentary Consultation',
    description: 'First-time visitors receive a 15-min wellness intro.',
    expires: 'Valid through Feb 15',
    color: 'from-[#1E3A8A] to-[#4F46E5]',
  },
  {
    id: 'cp-3',
    code: 'TRAIL20',
    business: 'Nordic Gear Collective',
    title: 'Free Waterproof Pouch',
    description: 'Available with any commuter pack inquiry in store.',
    expires: 'Valid through Feb 28',
    color: 'from-[#0284C7] to-[#14B8A6]',
  },
];

const WEATHER_CITIES = [
  { city: 'San Francisco', tempC: 18, cond: 'Partly Cloudy', humidity: '62%', wind: '14 km/h', uv: 'Moderate (4)' },
  { city: 'Tokyo', tempC: 21, cond: 'Clear Skies', humidity: '48%', wind: '9 km/h', uv: 'High (6)' },
  { city: 'London', tempC: 13, cond: 'Light Breeze', humidity: '74%', wind: '18 km/h', uv: 'Low (2)' },
  { city: 'New York', tempC: 19, cond: 'Sunny', humidity: '55%', wind: '11 km/h', uv: 'Moderate (5)' },
  { city: 'Reykjavik', tempC: 7, cond: 'Crisp & Clear', humidity: '68%', wind: '22 km/h', uv: 'Low (1)' },
];

const NEARBY_DEMO = [
  { id: 'nb-1', name: 'Devon Park', handle: '@devonp', dist: '120 m', bio: 'Coffee roaster & hiker', color: '#0284C7' },
  { id: 'nb-2', name: 'Nadia Chen', handle: '@nadiac', dist: '340 m', bio: 'Mobile UX designer', color: '#14B8A6' },
  { id: 'nb-3', name: 'Samir Patel', handle: '@samirp', dist: '680 m', bio: 'Photographer • Harbor District', color: '#4F46E5' },
];

const PUBLIC_SERVICES = [
  {
    id: 'ps-1',
    title: 'Coastal Weather Advisory',
    category: 'Weather Alert',
    status: 'Clear',
    detail: 'Light marine layer expected after 7 PM. Mild visibility across bridges.',
    tone: 'teal',
  },
  {
    id: 'ps-2',
    title: 'Metro Blue & Green Lines',
    category: 'Transit Status',
    status: 'On Time',
    detail: 'All downtown trains operating on standard 6-minute headway.',
    tone: 'teal',
  },
  {
    id: 'ps-3',
    title: 'Civic Directory & Libraries',
    category: 'Civic Info',
    status: 'Open',
    detail: 'Central Library, Permits Desk & Parks Info open until 18:00 today.',
    tone: 'blue',
  },
  {
    id: 'ps-4',
    title: 'Harbor Ferry Terminal',
    category: 'Transit Status',
    status: 'Minor Delay',
    detail: 'Pier 14 ferry departing 8 min behind schedule due to tide.',
    tone: 'amber',
  },
];

const MEMORY_EMOJIS = ['🌊', '🚀', '☕', '🎧', '🌿', '🧭', '✨', '🎯'];

const TRAVEL_CARDS = [
  {
    id: 'tr-1',
    type: 'Flight',
    title: 'VL 418 • SFO → HND',
    meta: 'Departs 11:25 AM • Gate G4',
    status: 'On Time',
    icon: Plane,
  },
  {
    id: 'tr-2',
    type: 'Stay',
    title: 'Harborview Kyoto Ryokan',
    meta: 'Check-in 3:00 PM • 3 nights',
    status: 'Confirmed',
    icon: Hotel,
  },
  {
    id: 'tr-3',
    type: 'Transit',
    title: 'Airport Express Pass',
    meta: 'Digital route schedule saved',
    status: 'Ready',
    icon: Train,
  },
];

const checkWinner = (board: (string | null)[]) => {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every(Boolean) ? 'draw' : null;
};

const createShuffledDeck = () => {
  const pairs = [...MEMORY_EMOJIS, ...MEMORY_EMOJIS].map((emoji, idx) => ({
    id: idx,
    emoji,
    matched: false,
  }));
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs;
};

export function DiscoverView() {
  const officialAccounts = useVelaStore((s) => s.officialAccounts ?? []);
  const moments = useVelaStore((s) => s.moments ?? []);
  const contacts = useVelaStore((s) => s.contacts ?? []);
  const addContact = useVelaStore((s) => s.addContact);
  const openDirectChat = useVelaStore((s) => s.openDirectChat);
  const sendMessage = useVelaStore((s) => s.sendMessage);
  const setActiveTab = useVelaStore((s) => s.setActiveTab);
  const showToast = useVelaStore((s) => s.showToast);

  // Integrated search
  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');

  // Modals
  const [activeApp, setActiveApp] = useState<MiniAppDef | null>(null);
  const [activeGame, setActiveGame] = useState<MiniGameDef | null>(null);
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null);

  // Followed channels + notif prefs
  const [followedIds, setFollowedIds] = useState<Record<string, boolean>>({});
  const [notifPrefs, setNotifPrefs] = useState<Record<string, NotifPref>>({});
  const [bookmarkedPosts, setBookmarkedPosts] = useState<Record<string, boolean>>({});

  // Coupons state
  const [claimedCoupons, setClaimedCoupons] = useState<Record<string, 'claimed' | 'redeemed'>>({});

  // Appointments state
  const [bookingService, setBookingService] = useState('Salon & Styling');
  const [bookingProvider, setBookingProvider] = useState('Aurora Wellness Studio');
  const [bookingDate, setBookingDate] = useState('2027-01-12');
  const [bookingTime, setBookingTime] = useState('10:30 AM');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookings, setBookings] = useState<BookingItem[]>([
    {
      id: 'bk-1',
      service: 'Wellness Consult',
      provider: 'Aurora Wellness Studio',
      date: '2027-01-08',
      time: '02:00 PM',
      notes: 'Initial ergonomic review',
      status: 'Confirmed',
    },
  ]);

  // Quick Notes state
  const [notes, setNotes] = useState<string[]>([
    'Book ferry tickets for Saturday morning',
    'Ask Maya about Midnight Blue token contrast',
  ]);
  const [noteDraft, setNoteDraft] = useState('');

  // Weather state
  const [cityIdx, setCityIdx] = useState(0);
  const [useFahrenheit, setUseFahrenheit] = useState(false);

  // Unit Converter state
  const [unitType, setUnitType] = useState<'temp' | 'distance' | 'weight' | 'data'>('temp');
  const [unitVal, setUnitVal] = useState('20');
  const [swapUnit, setSwapUnit] = useState(false);

  // Pomodoro state
  const [pomoMode, setPomoMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [pomoSeconds, setPomoSeconds] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoCompleted, setPomoCompleted] = useState(0);

  // Checklist state
  const [tasks, setTasks] = useState<{ id: string; text: string; done: boolean }[]>([
    { id: 't1', text: 'Review Discover mini-app flows', done: true },
    { id: 't2', text: 'Reply to Maya in Launch Crew', done: false },
    { id: 't3', text: 'Plan weekend Kyoto itinerary', done: false },
  ]);
  const [taskDraft, setTaskDraft] = useState('');

  // Tic-Tac-Toe state
  const [tttBoard, setTttBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [tttWinner, setTttWinner] = useState<string | null>(null);
  const [tttScore, setTttScore] = useState({ you: 0, ai: 0, draw: 0 });

  // Memory Match state
  const [deck, setDeck] = useState(createShuffledDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [lockBoard, setLockBoard] = useState(false);

  // Reaction Test state
  const [reactPhase, setReactPhase] = useState<'idle' | 'waiting' | 'ready' | 'done' | 'early'>('idle');
  const [reactMs, setReactMs] = useState<number | null>(null);
  const [reactBest, setReactBest] = useState<number | null>(null);
  const [reactHistory, setReactHistory] = useState<number[]>([]);
  const reactTimerRef = useRef<number | null>(null);
  const reactStartRef = useRef<number>(0);

  // Shake / Nearby state
  const [scanning, setScanning] = useState(false);
  const [nearbyVisible, setNearbyVisible] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveApp(null);
        setActiveGame(null);
        setActiveAccountId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pomodoro tick
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSeconds((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          if (pomoMode === 'focus') setPomoCompleted((c) => c + 1);
          showToast(pomoMode === 'focus' ? 'Focus session complete!' : 'Break finished!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, showToast]);

  // Memory match comparison
  useEffect(() => {
    if (flipped.length !== 2) return;
    setLockBoard(true);
    const [a, b] = flipped;
    const timer = window.setTimeout(() => {
      if (deck[a].emoji === deck[b].emoji) {
        setDeck((prev) =>
          prev.map((card, idx) => (idx === a || idx === b ? { ...card, matched: true } : card))
        );
      }
      setFlipped([]);
      setLockBoard(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [flipped, deck]);

  // Clean reaction timer on unmount
  useEffect(() => {
    return () => {
      if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
    };
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const matches = (str: string) => !q || str.toLowerCase().includes(q);

  const filteredApps = useMemo(
    () => MINI_APPS.filter((a) => matches(`${a.name} ${a.description} ${a.category}`)),
    [q]
  );
  const filteredGames = useMemo(
    () => MINI_GAMES.filter((g) => matches(`${g.name} ${g.description} ${g.tag}`)),
    [q]
  );
  const filteredAccounts = useMemo(
    () => officialAccounts.filter((acc) => matches(`${acc.name} ${acc.handle} ${acc.bio}`)),
    [officialAccounts, q]
  );
  const filteredBusinesses = useMemo(
    () => BUSINESS_DIRECTORY.filter((b) => matches(`${b.name} ${b.category} ${b.tagline} ${b.location}`)),
    [q]
  );
  const filteredProducts = useMemo(
    () => CATALOG_PRODUCTS.filter((p) => matches(`${p.name} ${p.businessName} ${p.category} ${p.description}`)),
    [q]
  );
  const filteredServices = useMemo(
    () => PUBLIC_SERVICES.filter((ps) => matches(`${ps.title} ${ps.category} ${ps.detail}`)),
    [q]
  );
  const filteredPosts = useMemo(
    () => moments.filter((m) => matches(`${m.authorName} ${m.text} ${m.location ?? ''}`)),
    [moments, q]
  );

  const activeAccount = officialAccounts.find((a) => a.id === activeAccountId) ?? null;

  const showSection = (key: SearchScope) => scope === 'all' || scope === key;

  const handleInquiryInChat = (businessName: string, productName?: string) => {
    const firstNonAi = contacts.find((c) => !c.isAI);
    const inquiryText = productName
      ? `Hi ${businessName}! I’d love to inquire about "${productName}". Is it currently available?`
      : `Hi ${businessName}! I found you on Vela Discover and have a quick question.`;
    if (firstNonAi) {
      openDirectChat(firstNonAi.id);
      const chatId =
        useVelaStore
          .getState()
          .chats.find((c) => c.type === 'direct' && c.participants.includes(firstNonAi.id))?.id ??
        `chat-${firstNonAi.id}`;
      sendMessage(chatId, { text: inquiryText });
      showToast(`Inquiry opened for ${businessName}`);
    } else {
      setActiveTab('chats');
      showToast(`Ready to chat with ${businessName}`);
    }
  };

  const handleTttClick = (index: number) => {
    if (tttBoard[index] || tttWinner) return;
    const next = [...tttBoard];
    next[index] = 'X';
    const w1 = checkWinner(next);
    if (w1) {
      setTttBoard(next);
      setTttWinner(w1);
      setTttScore((s) => ({
        ...s,
        you: w1 === 'X' ? s.you + 1 : s.you,
        draw: w1 === 'draw' ? s.draw + 1 : s.draw,
      }));
      return;
    }
    // AI pick: winning move -> block -> center -> corner -> first empty
    const empty = next.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
    let aiIdx = empty[0];
    for (const candidate of empty) {
      const test = [...next];
      test[candidate] = 'O';
      if (checkWinner(test) === 'O') {
        aiIdx = candidate;
        break;
      }
    }
    if (aiIdx === empty[0]) {
      for (const candidate of empty) {
        const test = [...next];
        test[candidate] = 'X';
        if (checkWinner(test) === 'X') {
          aiIdx = candidate;
          break;
        }
      }
    }
    if (next[aiIdx] === null && checkWinner(next) === null) {
      if (empty.includes(4) && aiIdx === empty[0] && next[empty[0]] !== 'O') aiIdx = 4;
      next[aiIdx] = 'O';
    }
    const w2 = checkWinner(next);
    setTttBoard(next);
    if (w2) {
      setTttWinner(w2);
      setTttScore((s) => ({
        ...s,
        ai: w2 === 'O' ? s.ai + 1 : s.ai,
        draw: w2 === 'draw' ? s.draw + 1 : s.draw,
      }));
    }
  };

  const resetTtt = () => {
    setTttBoard(Array(9).fill(null));
    setTttWinner(null);
  };

  const handleMemoryFlip = (idx: number) => {
    if (lockBoard || flipped.includes(idx) || deck[idx].matched) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) setMoves((m) => m + 1);
  };

  const resetMemory = () => {
    setDeck(createShuffledDeck());
    setFlipped([]);
    setMoves(0);
    setLockBoard(false);
  };

  const startReaction = () => {
    if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
    setReactPhase('waiting');
    setReactMs(null);
    const delay = 1400 + Math.floor(Math.random() * 2400);
    reactTimerRef.current = window.setTimeout(() => {
      reactStartRef.current = performance.now();
      setReactPhase('ready');
    }, delay);
  };

  const tapReaction = () => {
    if (reactPhase === 'waiting') {
      if (reactTimerRef.current) window.clearTimeout(reactTimerRef.current);
      setReactPhase('early');
      return;
    }
    if (reactPhase === 'ready') {
      const elapsed = Math.round(performance.now() - reactStartRef.current);
      setReactMs(elapsed);
      setReactPhase('done');
      setReactBest((prev) => (prev === null || elapsed < prev ? elapsed : prev));
      setReactHistory((prev) => [elapsed, ...prev].slice(0, 5));
    }
  };

  const handleShake = () => {
    setScanning(true);
    setNearbyVisible(false);
    window.setTimeout(() => {
      setScanning(false);
      setNearbyVisible(true);
      showToast('Found 3 Vela users nearby');
    }, 850);
  };

  const renderAppIcon = (id: MiniAppId) => {
    switch (id) {
      case 'quick-notes':
        return <StickyNote className="h-5 w-5" />;
      case 'weather':
        return <CloudSun className="h-5 w-5" />;
      case 'unit-converter':
        return <Ruler className="h-5 w-5" />;
      case 'pomodoro':
        return <Timer className="h-5 w-5" />;
      case 'checklist':
        return <CheckSquare className="h-5 w-5" />;
    }
  };

  const weather = WEATHER_CITIES[cityIdx];
  const displayTemp = useFahrenheit ? `${Math.round((weather.tempC * 9) / 5 + 32)}°F` : `${weather.tempC}°C`;

  const numVal = parseFloat(unitVal) || 0;
  const convertedUnit = (() => {
    if (unitType === 'temp') {
      return swapUnit
        ? `${(((numVal - 32) * 5) / 9).toFixed(1)} °C`
        : `${((numVal * 9) / 5 + 32).toFixed(1)} °F`;
    }
    if (unitType === 'distance') {
      return swapUnit
        ? `${(numVal / 0.621371).toFixed(2)} km`
        : `${(numVal * 0.621371).toFixed(2)} mi`;
    }
    if (unitType === 'weight') {
      return swapUnit
        ? `${(numVal / 2.20462).toFixed(2)} kg`
        : `${(numVal * 2.20462).toFixed(2)} lb`;
    }
    return swapUnit
      ? `${(numVal * 1024).toFixed(0)} MB`
      : `${(numVal / 1024).toFixed(3)} GB`;
  })();

  const sourceUnitLabel = (() => {
    if (unitType === 'temp') return swapUnit ? '°F' : '°C';
    if (unitType === 'distance') return swapUnit ? 'mi' : 'km';
    if (unitType === 'weight') return swapUnit ? 'lb' : 'kg';
    return swapUnit ? 'GB' : 'MB';
  })();

  const pomoTotal = pomoMode === 'focus' ? 25 * 60 : pomoMode === 'short' ? 5 * 60 : 15 * 60;
  const pomoFmt = `${String(Math.floor(pomoSeconds / 60)).padStart(2, '0')}:${String(
    pomoSeconds % 60
  ).padStart(2, '0')}`;
  const memoryComplete = deck.every((c) => c.matched);
  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 px-4 py-6 dark:bg-vela-deep md:px-8">
      <div className="mx-auto w-full max-w-5xl space-y-6 pb-24">
        {/* Header + Integrated Search */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-vela-midnight to-vela-teal text-white shadow-md">
                <Compass className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Discover Ecosystem
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mini Apps, Arcade Games, Channels, Local Businesses & Public Services
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-vela-teal/30 bg-vela-teal/10 px-3 py-1 text-[11px] font-medium text-vela-teal-dark dark:text-vela-teal-light">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Non-Payment Ecosystem
            </span>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search apps, games, channels…"
              aria-label="Search Discover ecosystem"
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-vela-teal dark:border-slate-800 dark:bg-vela-slate dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Scope pills */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Discover categories">
            {(
              [
                ['all', 'All'],
                ['apps', 'Mini Apps'],
                ['games', 'Games'],
                ['channels', 'Channels'],
                ['business', 'Businesses'],
                ['services', 'Services'],
                ['posts', 'Posts'],
              ] as [SearchScope, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={scope === key}
                onClick={() => setScope(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  scope === key
                    ? 'bg-vela-midnight text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-vela-teal/60 dark:border-slate-800 dark:bg-vela-slate dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {/* Mini Apps */}
        {showSection('apps') && filteredApps.length > 0 && (
          <section aria-label="Mini Apps">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Mini Apps
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {filteredApps.length} utilities ready
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setActiveApp(app)}
                  className="group flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-vela-teal/60 hover:shadow-md dark:border-slate-800 dark:bg-vela-slate"
                >
                  <div
                    className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm transition group-hover:scale-105"
                    style={{ backgroundColor: app.color }}
                  >
                    {renderAppIcon(app.id)}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{app.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {app.description}
                  </p>
                  <span className="mt-2.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {app.category}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Mini Games Arcade */}
        {showSection('games') && filteredGames.length > 0 && (
          <section aria-label="Mini Games Arcade">
            <div className="mb-3 flex items-center gap-2">
              <Gamepad2 className="h-4 w-4 text-vela-teal" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Mini Games Arcade
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {filteredGames.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => {
                    if (game.id === 'reaction') {
                      setReactPhase('idle');
                      setReactMs(null);
                    }
                    setActiveGame(game);
                  }}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-vela-teal/60 hover:shadow-md dark:border-slate-800 dark:bg-vela-slate"
                >
                  <div
                    className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                    style={{ backgroundColor: game.color }}
                  >
                    {game.id === 'reaction' ? (
                      <Zap className="h-6 w-6" />
                    ) : game.id === 'memory' ? (
                      <Flame className="h-6 w-6" />
                    ) : (
                      <Gamepad2 className="h-6 w-6" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {game.name}
                      </h3>
                      <span className="rounded-full bg-vela-teal/15 px-2 py-0.5 text-[10px] font-semibold text-vela-teal-dark dark:text-vela-teal-light">
                        {game.tag}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {game.description}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-vela-midnight dark:text-vela-teal-light">
                      <Play className="h-3 w-3" /> Play now
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Official Accounts & Channels */}
        {showSection('channels') && filteredAccounts.length > 0 && (
          <section aria-label="Official Accounts and Channels">
            <div className="mb-3 flex items-center gap-2">
              <Newspaper className="h-4 w-4 text-vela-teal" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Official Accounts & Channels
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredAccounts.map((acc) => {
                const isFollowing = Boolean(followedIds[acc.id]);
                const pref: NotifPref = notifPrefs[acc.id] ?? 'highlights';
                return (
                  <div
                    key={acc.id}
                    className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-vela-teal/60 dark:border-slate-800 dark:bg-vela-slate"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveAccountId(acc.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div
                          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white"
                          style={{ backgroundColor: acc.avatarColor }}
                        >
                          {acc.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {acc.name}
                            </h3>
                            {acc.verified && (
                              <Verified className="h-4 w-4 flex-shrink-0 text-vela-teal" aria-label="Verified" />
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {acc.handle} · {acc.followers} followers
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFollowedIds((prev) => ({ ...prev, [acc.id]: !prev[acc.id] }));
                          showToast(
                            isFollowing ? `Unfollowed ${acc.name}` : `Subscribed to ${acc.name}`
                          );
                        }}
                        className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                          isFollowing
                            ? 'bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                            : 'bg-vela-midnight text-white hover:bg-vela-navy'
                        }`}
                      >
                        {isFollowing ? 'Subscribed' : 'Follow'}
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">{acc.bio}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      {acc.posts[0] && (
                        <button
                          type="button"
                          onClick={() => setActiveAccountId(acc.id)}
                          className="max-w-full truncate rounded-xl bg-slate-50 px-3 py-1.5 text-left text-[11px] font-medium text-vela-midnight hover:bg-slate-100 dark:bg-vela-deep/70 dark:text-vela-teal-light"
                        >
                          Latest: {acc.posts[0].title}
                        </button>
                      )}
                      {isFollowing && (
                        <button
                          type="button"
                          onClick={() => {
                            const next: NotifPref =
                              pref === 'all' ? 'highlights' : pref === 'highlights' ? 'muted' : 'all';
                            setNotifPrefs((p) => ({ ...p, [acc.id]: next }));
                            showToast(`Alerts for ${acc.name}: ${next}`);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          {pref === 'muted' ? (
                            <BellOff className="h-3 w-3" />
                          ) : (
                            <Bell className="h-3 w-3 text-vela-teal" />
                          )}
                          {pref === 'all' ? 'All alerts' : pref === 'highlights' ? 'Highlights' : 'Muted'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Business Discovery & Shopping Catalog */}
        {showSection('business') && (filteredBusinesses.length > 0 || filteredProducts.length > 0) && (
          <section aria-label="Business Discovery and Shopping Catalog" className="space-y-5">
            {filteredBusinesses.length > 0 && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Store className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Business Discovery Directory
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredBusinesses.map((biz) => (
                    <div
                      key={biz.id}
                      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-bold text-white"
                            style={{ backgroundColor: biz.color }}
                          >
                            {biz.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {biz.name}
                              </h3>
                              {biz.verified && <Verified className="h-3.5 w-3.5 text-vela-teal" />}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {biz.category} · {biz.hours}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          <Star className="h-3 w-3 fill-current" /> {biz.rating}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">{biz.tagline}</p>
                      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {biz.location}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleInquiryInChat(biz.name)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-vela-midnight px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-vela-navy"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Message
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredProducts.length > 0 && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Shopping Catalog Browse
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Inquiry-only catalog
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                    >
                      <div className="relative h-28 w-full overflow-hidden">
                        <svg viewBox="0 0 240 120" className="h-full w-full" aria-hidden="true">
                          <defs>
                            <linearGradient id={`g-${prod.id}`} x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor={prod.color} />
                              <stop offset="100%" stopColor={prod.accent} />
                            </linearGradient>
                          </defs>
                          <rect width="240" height="120" fill={`url(#g-${prod.id})`} />
                          <circle cx="195" cy="28" r="46" fill="#FFFFFF" fillOpacity="0.14" />
                          <circle cx="48" cy="108" r="38" fill="#FFFFFF" fillOpacity="0.1" />
                          <text
                            x="120"
                            y="70"
                            textAnchor="middle"
                            fill="#FFFFFF"
                            fontFamily="Inter, sans-serif"
                            fontSize="28"
                            fontWeight="700"
                            opacity="0.92"
                          >
                            {prod.category.slice(0, 3).toUpperCase()}
                          </text>
                        </svg>
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                          {prod.badge}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-3.5">
                        <p className="text-[10px] font-medium text-vela-teal-dark dark:text-vela-teal-light">
                          {prod.businessName}
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                          {prod.name}
                        </h3>
                        <p className="mt-1 flex-1 text-xs text-slate-500 dark:text-slate-400">
                          {prod.description}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleInquiryInChat(prod.businessName, prod.name)}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-vela-teal/15 px-3 py-2 text-xs font-semibold text-vela-teal-dark transition hover:bg-vela-teal hover:text-vela-deep dark:text-vela-teal-light"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Inquire in Chat
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Digital Coupons */}
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Ticket className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Digital Coupons (Demo Promo Codes)
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {INITIAL_COUPONS.map((cp) => {
                  const status = claimedCoupons[cp.id];
                  return (
                    <div
                      key={cp.id}
                      className={`flex flex-col justify-between rounded-2xl bg-gradient-to-br ${cp.color} p-4 text-white shadow-sm`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                            {cp.business}
                          </span>
                          <Tag className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold">{cp.title}</h3>
                        <p className="mt-1 text-xs opacity-90">{cp.description}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/20 pt-3">
                        <span className="rounded-lg bg-black/25 px-2.5 py-1 font-mono text-xs font-semibold tracking-wide">
                          {cp.code}
                        </span>
                        {!status ? (
                          <button
                            type="button"
                            onClick={() => {
                              setClaimedCoupons((prev) => ({ ...prev, [cp.id]: 'claimed' }));
                              void navigator.clipboard?.writeText(cp.code).catch(() => {});
                              showToast(`Claimed code ${cp.code}`);
                            }}
                            className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-vela-deep hover:bg-slate-100"
                          >
                            Claim
                          </button>
                        ) : status === 'claimed' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setClaimedCoupons((prev) => ({ ...prev, [cp.id]: 'redeemed' }));
                              showToast(`Marked ${cp.code} as redeemed`);
                            }}
                            className="rounded-full bg-vela-teal px-3 py-1 text-[11px] font-semibold text-vela-deep"
                          >
                            Redeem Demo
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold">
                            <Check className="h-3 w-3" /> Redeemed
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Appointment Booking + Travel Services */}
        {showSection('services') && (
          <section aria-label="Appointments, Travel and Public Services" className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Appointment Booking */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <div className="mb-3 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Appointment Booking
                  </h2>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const created: BookingItem = {
                      id: `bk-${Date.now()}`,
                      service: bookingService,
                      provider: bookingProvider,
                      date: bookingDate,
                      time: bookingTime,
                      notes: bookingNotes.trim() || 'Standard visit',
                      status: 'Confirmed',
                    };
                    setBookings((prev) => [created, ...prev]);
                    setBookingNotes('');
                    showToast(`Booked ${bookingService} for ${bookingDate}`);
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <select
                      value={bookingService}
                      onChange={(e) => setBookingService(e.target.value)}
                      aria-label="Service type"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    >
                      <option>Salon & Styling</option>
                      <option>Health Clinic Checkup</option>
                      <option>Design Consultation</option>
                      <option>Wellness Consult</option>
                    </select>
                    <select
                      value={bookingProvider}
                      onChange={(e) => setBookingProvider(e.target.value)}
                      aria-label="Provider"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    >
                      <option>Aurora Wellness Studio</option>
                      <option>PixelCraft Design Hub</option>
                      <option>Harbor Clinic Desk</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      aria-label="Appointment date"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    />
                    <select
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                      aria-label="Appointment time"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    >
                      <option>09:30 AM</option>
                      <option>10:30 AM</option>
                      <option>01:00 PM</option>
                      <option>02:30 PM</option>
                      <option>04:15 PM</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                      placeholder="Notes for provider (optional)"
                      aria-label="Booking notes"
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-vela-midnight px-4 py-2 text-xs font-semibold text-white transition hover:bg-vela-navy"
                    >
                      Book
                    </button>
                  </div>
                </form>

                <div className="mt-4 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Saved Bookings ({bookings.length})
                  </p>
                  {bookings.map((bk) => (
                    <div
                      key={bk.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-vela-deep/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {bk.service} · {bk.provider}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {bk.date} at {bk.time}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBookings((prev) => prev.filter((item) => item.id !== bk.id));
                          showToast('Booking removed');
                        }}
                        aria-label={`Cancel ${bk.service} booking`}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Travel Services */}
              <div className="flex flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Plane className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Travel Services
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('ai');
                      showToast('Opened Vela AI trip planner');
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-vela-teal/15 px-3 py-1 text-[11px] font-semibold text-vela-teal-dark hover:bg-vela-teal/25 dark:text-vela-teal-light"
                  >
                    <Sparkles className="h-3 w-3" /> Plan with AI
                  </button>
                </div>
                <div className="space-y-2.5">
                  {TRAVEL_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <div
                        key={card.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50 p-3.5 dark:border-slate-700/70 dark:bg-vela-deep/70"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-vela-midnight/10 text-vela-midnight dark:bg-vela-teal/15 dark:text-vela-teal-light">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                              {card.type}
                            </p>
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {card.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {card.meta}
                            </p>
                          </div>
                        </div>
                        <span className="flex-shrink-0 rounded-full bg-vela-teal/15 px-2.5 py-0.5 text-[10px] font-semibold text-vela-teal-dark dark:text-vela-teal-light">
                          {card.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Public Service Integrations */}
            {filteredServices.length > 0 && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Public Service Integrations
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredServices.map((ps) => (
                    <div
                      key={ps.id}
                      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" /> {ps.category}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            ps.tone === 'amber'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : ps.tone === 'blue'
                                ? 'bg-vela-midnight/10 text-vela-midnight dark:bg-blue-500/20 dark:text-blue-300'
                                : 'bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                          }`}
                        >
                          {ps.status}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                        {ps.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{ps.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Community Posts Search Results */}
        {showSection('posts') && filteredPosts.length > 0 && (
          <section aria-label="Community Posts">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Community Posts
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('social')}
                className="text-xs font-medium text-vela-teal-dark hover:underline dark:text-vela-teal-light"
              >
                Open Moments →
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredPosts.slice(0, 4).map((post) => (
                <div
                  key={post.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {post.authorName}
                    </span>
                    <span className="text-[11px] text-slate-400">{post.location || 'Moments'}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {post.text}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3" /> {post.likes.length}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3 w-3" /> {post.comments.length}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Shake / Nearby Discovery */}
        <section
          aria-label="Nearby and Shake discovery"
          className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-vela-midnight via-vela-navy to-vela-deep p-6 text-white shadow-md"
        >
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-vela-teal/20 text-vela-teal-light ${
                  scanning ? 'animate-spin' : ''
                }`}
              >
                <Radar className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold">Shake & Nearby</h2>
                <p className="text-xs text-slate-300">
                  Discover people sharing Vela moments around you (demo radar)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleShake}
              disabled={scanning}
              className="rounded-full bg-vela-teal px-5 py-2.5 text-xs font-semibold text-vela-deep shadow-lg transition hover:bg-vela-teal-light disabled:opacity-60"
            >
              {scanning ? 'Scanning…' : 'Shake to Scan'}
            </button>
          </div>

          {nearbyVisible && (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {NEARBY_DEMO.map((person) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      style={{ backgroundColor: person.color }}
                    >
                      {person.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{person.name}</p>
                      <p className="text-[10px] text-vela-teal-light">{person.dist} away</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addContact({
                        name: person.name,
                        handle: person.handle,
                        avatarColor: person.color,
                        bio: person.bio,
                        online: true,
                        lastSeen: 'Nearby',
                      });
                      showToast(`Added ${person.name} to Contacts`);
                    }}
                    aria-label={`Add ${person.name}`}
                    className="rounded-full bg-vela-teal/25 p-1.5 text-vela-teal-light hover:bg-vela-teal hover:text-vela-deep"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Mini App Modal */}
      {activeApp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeApp.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: activeApp.color }}
                >
                  {renderAppIcon(activeApp.id)}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeApp.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveApp(null)}
                aria-label="Close mini app"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeApp.id === 'quick-notes' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!noteDraft.trim()) return;
                    setNotes((prev) => [noteDraft.trim(), ...prev]);
                    setNoteDraft('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Add a quick note…"
                    aria-label="New quick note"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                  <button
                    type="submit"
                    aria-label="Save quick note"
                    className="rounded-xl bg-vela-teal px-3 py-2 text-vela-deep hover:bg-vela-teal-light"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
                <div className="max-h-60 space-y-2 overflow-y-auto">
                  {notes.map((n, i) => (
                    <div
                      key={`${n}-${i}`}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:bg-vela-deep dark:text-slate-100"
                    >
                      <span>{n}</span>
                      <button
                        type="button"
                        onClick={() => setNotes((prev) => prev.filter((_, idx) => idx !== i))}
                        aria-label="Delete note"
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeApp.id === 'weather' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {WEATHER_CITIES.map((c, idx) => (
                      <button
                        key={c.city}
                        type="button"
                        onClick={() => setCityIdx(idx)}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          cityIdx === idx
                            ? 'bg-vela-midnight text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {c.city}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setUseFahrenheit((v) => !v)}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    °{useFahrenheit ? 'F' : 'C'}
                  </button>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-vela-midnight to-vela-teal p-5 text-white">
                  <p className="text-xs opacity-85">{weather.city}</p>
                  <p className="mt-1 text-4xl font-bold">{displayTemp}</p>
                  <p className="text-sm font-medium">{weather.cond}</p>
                  <div className="mt-4 flex flex-wrap gap-4 text-xs opacity-90">
                    <span>Humidity: {weather.humidity}</span>
                    <span>Wind: {weather.wind}</span>
                    <span>UV: {weather.uv}</span>
                  </div>
                </div>
              </div>
            )}

            {activeApp.id === 'unit-converter' && (
              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-1.5">
                  {(['temp', 'distance', 'weight', 'data'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setUnitType(t)}
                      className={`rounded-xl py-2 text-xs font-semibold capitalize ${
                        unitType === t
                          ? 'bg-vela-midnight text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={unitVal}
                    onChange={(e) => setUnitVal(e.target.value)}
                    aria-label="Value to convert"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setSwapUnit((s) => !s)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Swap
                  </button>
                </div>
                <div className="rounded-2xl bg-vela-teal/15 p-4 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {numVal} {sourceUnitLabel} =
                  </p>
                  <p className="mt-1 text-2xl font-bold text-vela-midnight dark:text-vela-teal-light">
                    {convertedUnit}
                  </p>
                </div>
              </div>
            )}

            {activeApp.id === 'pomodoro' && (
              <div className="space-y-4 text-center">
                <div className="flex gap-2">
                  {(
                    [
                      ['focus', 'Focus 25m', 25 * 60],
                      ['short', 'Break 5m', 5 * 60],
                      ['long', 'Long 15m', 15 * 60],
                    ] as const
                  ).map(([mode, label, secs]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setPomoRunning(false);
                        setPomoMode(mode);
                        setPomoSeconds(secs);
                      }}
                      className={`flex-1 rounded-xl py-2 text-xs font-semibold ${
                        pomoMode === mode
                          ? 'bg-vela-midnight text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-full bg-gradient-to-br from-vela-midnight/10 to-vela-teal/20">
                  <div className="text-center">
                    <p className="font-mono text-4xl font-bold text-slate-900 dark:text-white">
                      {pomoFmt}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {Math.round(((pomoTotal - pomoSeconds) / pomoTotal) * 100)}% complete
                    </p>
                  </div>
                </div>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPomoRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-vela-teal px-5 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
                  >
                    {pomoRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {pomoRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPomoRunning(false);
                      setPomoSeconds(pomoTotal);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="mr-1 inline h-3.5 w-3.5" />
                  Completed focus sessions: <strong>{pomoCompleted}</strong>
                </p>
              </div>
            )}

            {activeApp.id === 'checklist' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!taskDraft.trim()) return;
                    setTasks((prev) => [
                      ...prev,
                      { id: `t-${Date.now()}`, text: taskDraft.trim(), done: false },
                    ]);
                    setTaskDraft('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={taskDraft}
                    onChange={(e) => setTaskDraft(e.target.value)}
                    placeholder="Add a checklist item…"
                    aria-label="New checklist task"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                  <button
                    type="submit"
                    aria-label="Add task"
                    className="rounded-xl bg-vela-teal px-3 py-2 text-vela-deep hover:bg-vela-teal-light"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {doneCount} of {tasks.length} done
                    </span>
                    {doneCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setTasks((prev) => prev.filter((t) => !t.done))}
                        className="text-vela-teal-dark hover:underline dark:text-vela-teal-light"
                      >
                        Clear completed
                      </button>
                    )}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full bg-vela-teal transition-all"
                      style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-vela-deep"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setTasks((prev) =>
                            prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
                          )
                        }
                        className="flex flex-1 items-center gap-2 text-left text-xs"
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            task.done
                              ? 'border-vela-teal bg-vela-teal text-vela-deep'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {task.done && <Check className="h-3 w-3" />}
                        </span>
                        <span
                          className={
                            task.done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-800 dark:text-slate-100'
                          }
                        >
                          {task.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                        aria-label="Delete task"
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mini Game Modal */}
      {activeGame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeGame.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: activeGame.color }}
                >
                  <Gamepad2 className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeGame.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveGame(null)}
                aria-label="Close mini game"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeGame.id === 'tictactoe' && (
              <div className="space-y-4">
                <div className="flex justify-around rounded-2xl bg-slate-50 py-2.5 text-xs dark:bg-vela-deep">
                  <span>
                    You (X): <strong>{tttScore.you}</strong>
                  </span>
                  <span>
                    Draws: <strong>{tttScore.draw}</strong>
                  </span>
                  <span>
                    Vela AI (O): <strong>{tttScore.ai}</strong>
                  </span>
                </div>
                <div className="mx-auto grid max-w-[240px] grid-cols-3 gap-2">
                  {tttBoard.map((val, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleTttClick(idx)}
                      aria-label={`Square ${idx + 1} ${val || 'empty'}`}
                      className={`flex h-20 items-center justify-center rounded-2xl text-2xl font-bold transition ${
                        val === 'X'
                          ? 'bg-vela-midnight/15 text-vela-midnight dark:text-vela-teal-light'
                          : val === 'O'
                            ? 'bg-vela-teal/20 text-vela-teal-dark dark:text-vela-teal-light'
                            : 'bg-slate-100 hover:bg-slate-200 dark:bg-vela-deep dark:hover:bg-slate-800'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {tttWinner === 'draw'
                      ? 'It’s a draw!'
                      : tttWinner === 'X'
                        ? 'You won! 🎉'
                        : tttWinner === 'O'
                          ? 'Vela AI wins!'
                          : 'Your turn (X)'}
                  </p>
                  <button
                    type="button"
                    onClick={resetTtt}
                    className="inline-flex items-center gap-1 rounded-full bg-vela-teal px-3.5 py-1.5 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> New Game
                  </button>
                </div>
              </div>
            )}

            {activeGame.id === 'memory' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Moves: <strong>{moves}</strong>
                  </span>
                  <span>
                    Matched:{' '}
                    <strong>
                      {deck.filter((c) => c.matched).length / 2} / {MEMORY_EMOJIS.length}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={resetMemory}
                    className="inline-flex items-center gap-1 font-semibold text-vela-teal-dark hover:underline dark:text-vela-teal-light"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {deck.map((card, idx) => {
                    const isOpen = card.matched || flipped.includes(idx);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleMemoryFlip(idx)}
                        aria-label={isOpen ? `Card ${card.emoji}` : 'Hidden card'}
                        className={`flex h-16 items-center justify-center rounded-2xl text-2xl transition ${
                          card.matched
                            ? 'bg-vela-teal/25 ring-1 ring-vela-teal'
                            : isOpen
                              ? 'bg-vela-midnight text-white'
                              : 'bg-slate-100 text-slate-400 hover:bg-slate-200 dark:bg-vela-deep dark:hover:bg-slate-800'
                        }`}
                      >
                        {isOpen ? card.emoji : '?'}
                      </button>
                    );
                  })}
                </div>
                {memoryComplete && (
                  <p className="rounded-xl bg-vela-teal/15 p-2.5 text-center text-xs font-semibold text-vela-teal-dark dark:text-vela-teal-light">
                    Cleared in {moves} moves! Nicely done.
                  </p>
                )}
              </div>
            )}

            {activeGame.id === 'reaction' && (
              <div className="space-y-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    if (reactPhase === 'idle' || reactPhase === 'done' || reactPhase === 'early') {
                      startReaction();
                    } else {
                      tapReaction();
                    }
                  }}
                  className={`flex h-44 w-full flex-col items-center justify-center rounded-3xl text-white shadow-inner transition ${
                    reactPhase === 'ready'
                      ? 'bg-vela-teal text-vela-deep'
                      : reactPhase === 'waiting'
                        ? 'bg-vela-midnight'
                        : reactPhase === 'early'
                          ? 'bg-rose-600'
                          : 'bg-slate-800'
                  }`}
                >
                  <Zap className="mb-2 h-8 w-8" />
                  <p className="text-lg font-bold">
                    {reactPhase === 'idle' && 'Tap to Start'}
                    {reactPhase === 'waiting' && 'Wait for Mint Teal…'}
                    {reactPhase === 'ready' && 'TAP NOW!'}
                    {reactPhase === 'early' && 'Too soon! Tap to retry'}
                    {reactPhase === 'done' && `${reactMs} ms`}
                  </p>
                  <p className="mt-1 text-xs opacity-80">
                    {reactPhase === 'done' ? 'Tap again to beat your score' : 'Quick reflex check'}
                  </p>
                </button>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Best: <strong>{reactBest !== null ? `${reactBest} ms` : '—'}</strong>
                  </span>
                  <span>
                    Last: {reactHistory.length ? reactHistory.map((r) => `${r}ms`).join(', ') : '—'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Official Account Reader Modal */}
      {activeAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeAccount.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-bold text-white"
                  style={{ backgroundColor: activeAccount.avatarColor }}
                >
                  {activeAccount.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activeAccount.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeAccount.handle} · {activeAccount.followers}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveAccountId(null)}
                aria-label="Close channel reader"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{activeAccount.bio}</p>

            <div className="mt-5 space-y-3">
              {activeAccount.posts.map((post) => {
                const saved = Boolean(bookmarkedPosts[post.id]);
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-700 dark:bg-vela-deep/70"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {post.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setBookmarkedPosts((prev) => ({ ...prev, [post.id]: !prev[post.id] }));
                          showToast(saved ? 'Removed bookmark' : 'Saved article');
                        }}
                        aria-label="Bookmark article"
                        className={`rounded-lg p-1 ${
                          saved ? 'text-vela-teal' : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {post.summary}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{post.reads.toLocaleString()} reads</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(post.title).catch(() => {});
                          showToast('Article title copied');
                        }}
                        className="inline-flex items-center gap-1 hover:text-vela-teal"
                      >
                        <Copy className="h-3 w-3" /> Share
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DiscoverView;
