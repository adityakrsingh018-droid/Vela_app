import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Briefcase,
  Check,
  Clock,
  Copy,
  Edit3,
  Globe,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquareText,
  Package,
  Phone,
  Plus,
  Radio,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Users,
  Verified,
  X,
} from 'lucide-react';
import { useVelaStore } from '../store/useVelaStore';

type BizTab = 'profile' | 'catalog' | 'automation' | 'crm' | 'channels';
type CustomerLabel = 'New' | 'Lead' | 'VIP' | 'Support' | 'Follow-Up';

interface BusinessHoursRow {
  day: string;
  open: boolean;
  range: string;
}

interface ProductItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  infoLabel: string;
  description: string;
  availability: 'In Stock' | 'Limited' | 'Seasonal';
  color: string;
  accent: string;
  inquiries: number;
}

interface QuickReply {
  id: string;
  shortcut: string;
  title: string;
  message: string;
}

interface CrmCustomer {
  id: string;
  name: string;
  handle: string;
  label: CustomerLabel;
  topic: string;
  lastActive: string;
  note: string;
}

interface BroadcastHistoryItem {
  id: string;
  labels: CustomerLabel[];
  message: string;
  recipientCount: number;
  sentAt: string;
}

const ALL_LABELS: CustomerLabel[] = ['New', 'Lead', 'VIP', 'Support', 'Follow-Up'];

const LABEL_STYLES: Record<CustomerLabel, string> = {
  New: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  Lead: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  VIP: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  Support: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  'Follow-Up': 'bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light',
};

const INITIAL_HOURS: BusinessHoursRow[] = [
  { day: 'Monday', open: true, range: '08:00 – 18:00' },
  { day: 'Tuesday', open: true, range: '08:00 – 18:00' },
  { day: 'Wednesday', open: true, range: '08:00 – 18:00' },
  { day: 'Thursday', open: true, range: '08:00 – 19:00' },
  { day: 'Friday', open: true, range: '08:00 – 19:00' },
  { day: 'Saturday', open: true, range: '09:30 – 16:00' },
  { day: 'Sunday', open: false, range: 'Closed' },
];

const INITIAL_PRODUCTS: ProductItem[] = [
  {
    id: 'cat-1',
    name: 'Vela Studio Brand Kit',
    sku: 'VS-101',
    category: 'Design',
    infoLabel: 'Inquiry-based',
    description: 'Accessible Midnight Blue + Mint Teal system templates & icons.',
    availability: 'In Stock',
    color: '#1E3A8A',
    accent: '#14B8A6',
    inquiries: 24,
  },
  {
    id: 'cat-2',
    name: 'Harbor Pour-Over Set',
    sku: 'HR-204',
    category: 'Hospitality',
    infoLabel: 'Ask for lead time',
    description: 'Ceramic dripper paired with seasonal single-origin tasting tins.',
    availability: 'Seasonal',
    color: '#0D9488',
    accent: '#0F172A',
    inquiries: 18,
  },
  {
    id: 'cat-3',
    name: 'Team Onboarding Workshop',
    sku: 'WS-309',
    category: 'Consulting',
    infoLabel: 'Request schedule',
    description: '90-minute remote session covering messaging & support workflows.',
    availability: 'Limited',
    color: '#312E81',
    accent: '#5EEAD4',
    inquiries: 11,
  },
];

const INITIAL_QUICK_REPLIES: QuickReply[] = [
  {
    id: 'qr-1',
    shortcut: '/hours',
    title: 'Business Hours',
    message: 'We are open Mon–Fri 08:00–18:00 (Thu–Fri until 19:00) and Sat 09:30–16:00.',
  },
  {
    id: 'qr-2',
    shortcut: '/location',
    title: 'Studio Location',
    message: 'Find us at 480 Harbor Plaza, Suite 300, San Francisco — 3 mins from the Ferry Terminal.',
  },
  {
    id: 'qr-3',
    shortcut: '/catalog',
    title: 'Catalog Info',
    message: 'Browse our latest offerings in Vela Discover! Reply with any item name for availability.',
  },
  {
    id: 'qr-4',
    shortcut: '/support',
    title: 'Support Queue',
    message: 'Thanks for reaching out! A specialist will follow up in this thread shortly.',
  },
];

const INITIAL_CRM: CrmCustomer[] = [
  {
    id: 'cu-1',
    name: 'Maya Lin',
    handle: '@mayalin',
    label: 'VIP',
    topic: 'Vela Studio Brand Kit',
    lastActive: '12m ago',
    note: 'Interested in team workshop dates',
  },
  {
    id: 'cu-2',
    name: 'Devon Park',
    handle: '@devonp',
    label: 'Lead',
    topic: 'Harbor Pour-Over Set',
    lastActive: '1h ago',
    note: 'Asked about seasonal tasting tins',
  },
  {
    id: 'cu-3',
    name: 'Nadia Chen',
    handle: '@nadiac',
    label: 'Support',
    topic: 'Account setup question',
    lastActive: '3h ago',
    note: 'Follow up with channel link',
  },
  {
    id: 'cu-4',
    name: 'Samir Patel',
    handle: '@samirp',
    label: 'Follow-Up',
    topic: 'Workshop scheduling',
    lastActive: 'Yesterday',
    note: 'Confirm Friday 2 PM slot',
  },
  {
    id: 'cu-5',
    name: 'Elena Gomez',
    handle: '@elenag',
    label: 'New',
    topic: 'First inquiry via Discover',
    lastActive: '2d ago',
    note: 'Greeting message sent',
  },
];

const COLOR_PRESETS = [
  { color: '#1E3A8A', accent: '#14B8A6' },
  { color: '#0D9488', accent: '#0F172A' },
  { color: '#4F46E5', accent: '#5EEAD4' },
  { color: '#0284C7', accent: '#1E3A8A' },
];

export function BusinessSuiteView() {
  const contacts = useVelaStore((s) => s.contacts ?? []);
  const officialAccounts = useVelaStore((s) => s.officialAccounts ?? []);
  const openDirectChat = useVelaStore((s) => s.openDirectChat);
  const sendMessage = useVelaStore((s) => s.sendMessage);
  const showToast = useVelaStore((s) => s.showToast);

  const [tab, setTab] = useState<BizTab>('profile');

  // Business Profile state
  const [profile, setProfile] = useState({
    name: 'Vela Studio & Co.',
    handle: '@velastudio',
    category: 'Design & Advisory',
    tagline: 'Helping modern teams craft accessible messaging experiences & community channels.',
    address: '480 Harbor Plaza, Suite 300, San Francisco, CA',
    email: 'hello@velastudio.example',
    phone: '+1 (415) 555-0194',
    website: 'velastudio.example',
    verified: true,
  });
  const [hours, setHours] = useState<BusinessHoursRow[]>(INITIAL_HOURS);

  // Catalog state
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodDraft, setProdDraft] = useState<Omit<ProductItem, 'id' | 'inquiries'>>({
    name: '',
    sku: '',
    category: 'Services',
    infoLabel: 'Inquiry-based',
    description: '',
    availability: 'In Stock',
    color: '#1E3A8A',
    accent: '#14B8A6',
  });

  // Automation state
  const [greetingEnabled, setGreetingEnabled] = useState(true);
  const [greetingTrigger, setGreetingTrigger] = useState('First message');
  const [greetingText, setGreetingText] = useState(
    'Hi {name}! Welcome to {business}. Thanks for reaching out — tell us what you’re looking for and our team will reply right away.'
  );
  const [awayEnabled, setAwayEnabled] = useState(true);
  const [awaySchedule, setAwaySchedule] = useState('Outside business hours');
  const [awayText, setAwayText] = useState(
    'Thanks for your message! We’re currently offline ({hours}). Leave your inquiry here and we’ll follow up first thing next morning.'
  );

  // Quick Replies state
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>(INITIAL_QUICK_REPLIES);
  const [qrShortcut, setQrShortcut] = useState('');
  const [qrTitle, setQrTitle] = useState('');
  const [qrMessage, setQrMessage] = useState('');

  // CRM state
  const [customers, setCustomers] = useState<CrmCustomer[]>(INITIAL_CRM);
  const [labelFilter, setLabelFilter] = useState<'All' | CustomerLabel>('All');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerTopic, setNewCustomerTopic] = useState('');
  const [newCustomerLabel, setNewCustomerLabel] = useState<CustomerLabel>('New');

  // Channels & Broadcasts state
  const [channelActive, setChannelActive] = useState<Record<string, boolean>>({});
  const [selectedBroadcastLabels, setSelectedBroadcastLabels] = useState<CustomerLabel[]>([
    'VIP',
    'Lead',
  ]);
  const [broadcastDraft, setBroadcastDraft] = useState('');
  const [broadcastHistory, setBroadcastHistory] = useState<BroadcastHistoryItem[]>([
    {
      id: 'br-1',
      labels: ['VIP'],
      message: 'Early preview: our updated Harbor seasonal catalog is now live on Discover!',
      recipientCount: 1,
      sentAt: 'Yesterday',
    },
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProductModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredCustomers = useMemo(
    () =>
      labelFilter === 'All'
        ? customers
        : customers.filter((c) => c.label === labelFilter),
    [customers, labelFilter]
  );

  const recipientCount = useMemo(
    () => customers.filter((c) => selectedBroadcastLabels.includes(c.label)).length,
    [customers, selectedBroadcastLabels]
  );

  const openAddProduct = () => {
    setEditingProductId(null);
    setProdDraft({
      name: '',
      sku: `VS-${Math.floor(100 + Math.random() * 899)}`,
      category: 'Services',
      infoLabel: 'Inquiry-based',
      description: '',
      availability: 'In Stock',
      color: '#1E3A8A',
      accent: '#14B8A6',
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (item: ProductItem) => {
    setEditingProductId(item.id);
    setProdDraft({
      name: item.name,
      sku: item.sku,
      category: item.category,
      infoLabel: item.infoLabel,
      description: item.description,
      availability: item.availability,
      color: item.color,
      accent: item.accent,
    });
    setProductModalOpen(true);
  };

  const saveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodDraft.name.trim()) return;
    if (editingProductId) {
      setProducts((prev) =>
        prev.map((p) => (p.id === editingProductId ? { ...p, ...prodDraft } : p))
      );
      showToast(`Updated ${prodDraft.name}`);
    } else {
      setProducts((prev) => [
        { ...prodDraft, id: `cat-${Date.now()}`, inquiries: 0 },
        ...prev,
      ]);
      showToast(`Added ${prodDraft.name} to catalog`);
    }
    setProductModalOpen(false);
  };

  const launchChatForName = (name: string, text?: string) => {
    const match =
      contacts.find((c) => c.name.toLowerCase() === name.toLowerCase()) ||
      contacts.find((c) => !c.isAI);
    if (!match) {
      showToast(`Opened inquiry thread with ${name}`);
      return;
    }
    openDirectChat(match.id);
    if (text) {
      const chatId =
        useVelaStore
          .getState()
          .chats.find((c) => c.type === 'direct' && c.participants.includes(match.id))?.id ??
        `chat-${match.id}`;
      sendMessage(chatId, { text });
    }
    showToast(`Opened chat with ${match.name}`);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-slate-50 px-4 py-6 dark:bg-vela-deep md:px-8">
      <div className="mx-auto w-full max-w-5xl space-y-6 pb-24">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-vela-midnight to-vela-teal text-white shadow-md">
              <Briefcase className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Business Suite
                </h1>
                {profile.verified && (
                  <Verified className="h-4 w-4 text-vela-teal" aria-label="Verified Business" />
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {profile.name} · Profile, Catalog, Automation, CRM & Broadcasts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => launchChatForName('Maya Lin')}
            className="inline-flex items-center gap-1.5 rounded-full bg-vela-midnight px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-vela-navy"
          >
            <MessageCircle className="h-3.5 w-3.5" /> Support Inbox
          </button>
        </header>

        {/* Quick KPIs (non-payment) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Active Inquiries', value: customers.length, sub: 'CRM contacts' },
            { label: 'Catalog Items', value: products.length, sub: 'Inquiry-based' },
            { label: 'Quick Replies', value: quickReplies.length, sub: 'Slash shortcuts' },
            { label: 'Avg. Reply Time', value: '6 min', sub: 'Business hours' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-vela-slate"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{stat.value}</p>
              <p className="text-[10px] text-vela-teal-dark dark:text-vela-teal-light">{stat.sub}</p>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-1.5" aria-label="Business suite sections">
          {(
            [
              ['profile', 'Business Profile', Briefcase],
              ['catalog', 'Catalog & Listings', Package],
              ['automation', 'Automation & Replies', Bot],
              ['crm', 'Customers & Labels', Users],
              ['channels', 'Discovery & Broadcasts', Megaphone],
            ] as [BizTab, string, React.ElementType][]
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-vela-midnight text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-vela-teal/60 dark:border-slate-800 dark:bg-vela-slate dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        {/* TAB 1: Profile & Hours */}
        {tab === 'profile' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                showToast('Business profile saved');
              }}
              className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate lg:col-span-2"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Business Profile Editor
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setProfile((p) => ({ ...p, verified: !p.verified }));
                    showToast(
                      profile.verified ? 'Verified badge hidden' : 'Verified badge enabled'
                    );
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                    profile.verified
                      ? 'bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Verified className="h-3.5 w-3.5" />
                  {profile.verified ? 'Verified' : 'Unverified'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Business Name
                  </label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Category
                  </label>
                  <input
                    type="text"
                    value={profile.category}
                    onChange={(e) => setProfile((p) => ({ ...p, category: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Description / Tagline
                </label>
                <textarea
                  rows={2}
                  value={profile.tagline}
                  onChange={(e) => setProfile((p) => ({ ...p, tagline: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Address
                </label>
                <input
                  type="text"
                  value={profile.address}
                  onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Email
                  </label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={profile.phone}
                    onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Website
                  </label>
                  <input
                    type="text"
                    value={profile.website}
                    onChange={(e) => setProfile((p) => ({ ...p, website: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-vela-teal px-4 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
                >
                  <Check className="h-3.5 w-3.5" /> Save Profile
                </button>
              </div>
            </form>

            {/* Hours Editor */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Operating Hours
                </h2>
              </div>
              <div className="space-y-2">
                {hours.map((row, idx) => (
                  <div key={row.day} className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setHours((prev) =>
                          prev.map((h, i) =>
                            i === idx
                              ? { ...h, open: !h.open, range: !h.open ? '09:00 – 17:00' : 'Closed' }
                              : h
                          )
                        )
                      }
                      className={`w-24 text-left font-medium ${
                        row.open
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-400 line-through'
                      }`}
                    >
                      {row.day.slice(0, 3)}
                    </button>
                    <input
                      type="text"
                      value={row.range}
                      disabled={!row.open}
                      aria-label={`${row.day} hours`}
                      onChange={(e) =>
                        setHours((prev) =>
                          prev.map((h, i) => (i === idx ? { ...h, range: e.target.value } : h))
                        )
                      }
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Catalog */}
        {tab === 'catalog' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Business Catalog & Product Listings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Showcase products & services with direct inquiry CTA
                </p>
              </div>
              <button
                type="button"
                onClick={openAddProduct}
                className="inline-flex items-center gap-1.5 rounded-xl bg-vela-midnight px-3.5 py-2 text-xs font-semibold text-white hover:bg-vela-navy"
              >
                <Plus className="h-4 w-4" /> Add Listing
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-vela-slate"
                >
                  <div className="relative h-32 w-full overflow-hidden">
                    <svg viewBox="0 0 280 130" className="h-full w-full" aria-hidden="true">
                      <defs>
                        <linearGradient id={`biz-${item.id}`} x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor={item.color} />
                          <stop offset="100%" stopColor={item.accent} />
                        </linearGradient>
                      </defs>
                      <rect width="280" height="130" fill={`url(#biz-${item.id})`} />
                      <circle cx="228" cy="30" r="52" fill="#FFFFFF" fillOpacity="0.14" />
                      <circle cx="42" cy="116" r="44" fill="#FFFFFF" fillOpacity="0.09" />
                      <text
                        x="140"
                        y="75"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontFamily="Inter, sans-serif"
                        fontSize="26"
                        fontWeight="700"
                      >
                        {item.sku || item.category.slice(0, 3).toUpperCase()}
                      </text>
                    </svg>
                    <span className="absolute left-3 top-3 rounded-full bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                      {item.availability}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-vela-teal-dark dark:text-vela-teal-light">
                          {item.category}
                        </p>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.name}
                        </h3>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                        {item.inquiries} inquiries
                      </span>
                    </div>
                    <p className="mt-1.5 flex-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.description}
                    </p>
                    <p className="mt-2 text-[11px] font-medium text-vela-midnight dark:text-vela-teal-light">
                      {item.infoLabel}
                    </p>

                    <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          launchChatForName(
                            'Maya Lin',
                            `Catalog listing: ${item.name} (${item.sku}) — ${item.description}`
                          )
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-vela-teal/15 px-3 py-1.5 text-[11px] font-semibold text-vela-teal-dark hover:bg-vela-teal hover:text-vela-deep dark:text-vela-teal-light"
                      >
                        <Send className="h-3 w-3" /> Share Inquiry
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(item)}
                        aria-label={`Edit ${item.name}`}
                        className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProducts((prev) => prev.filter((p) => p.id !== item.id));
                          showToast(`Deleted ${item.name}`);
                        }}
                        aria-label={`Delete ${item.name}`}
                        className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-500 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Automation & Quick Replies */}
        {tab === 'automation' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Greeting Message */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Automated Greeting
                    </h2>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={greetingEnabled}
                    onClick={() => setGreetingEnabled((v) => !v)}
                    className={`relative h-6 w-11 rounded-full transition ${
                      greetingEnabled ? 'bg-vela-teal' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                        greetingEnabled ? 'left-5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
                <select
                  value={greetingTrigger}
                  onChange={(e) => setGreetingTrigger(e.target.value)}
                  aria-label="Greeting trigger rule"
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                >
                  <option>First message</option>
                  <option>After 14 days idle</option>
                  <option>All new chats</option>
                </select>
                <textarea
                  rows={3}
                  value={greetingText}
                  onChange={(e) => setGreetingText(e.target.value)}
                  aria-label="Greeting message template"
                  className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['{name}', '{business}', '{hours}'].map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => setGreetingText((t) => `${t} ${token}`)}
                      className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 hover:bg-vela-teal/20 dark:bg-slate-800 dark:text-slate-300"
                    >
                      +{token}
                    </button>
                  ))}
                </div>
                <div className="mt-3 rounded-2xl bg-vela-midnight/5 p-3 text-xs text-slate-700 dark:bg-vela-deep/80 dark:text-slate-200">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-vela-teal">
                    Preview
                  </p>
                  {greetingText
                    .replace('{name}', 'Maya')
                    .replace('{business}', profile.name)
                    .replace('{hours}', 'Mon–Fri 08:00–18:00')}
                </div>
              </div>

              {/* Away Message */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Automated Away Message
                    </h2>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={awayEnabled}
                    onClick={() => setAwayEnabled((v) => !v)}
                    className={`relative h-6 w-11 rounded-full transition ${
                      awayEnabled ? 'bg-vela-teal' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                        awayEnabled ? 'left-5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
                <select
                  value={awaySchedule}
                  onChange={(e) => setAwaySchedule(e.target.value)}
                  aria-label="Away schedule"
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                >
                  <option>Outside business hours</option>
                  <option>Always send</option>
                  <option>Custom schedule</option>
                </select>
                <textarea
                  rows={3}
                  value={awayText}
                  onChange={(e) => setAwayText(e.target.value)}
                  aria-label="Away message template"
                  className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                />
                <div className="mt-3 rounded-2xl bg-vela-midnight/5 p-3 text-xs text-slate-700 dark:bg-vela-deep/80 dark:text-slate-200">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-vela-teal">
                    Preview
                  </p>
                  {awayText
                    .replace('{business}', profile.name)
                    .replace('{hours}', 'Mon–Fri 08:00–18:00')}
                </div>
              </div>
            </div>

            {/* Quick Replies Manager */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <div className="mb-3 flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Quick Replies Manager
                </h2>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!qrShortcut.trim() || !qrMessage.trim()) return;
                  const shortcut = qrShortcut.startsWith('/')
                    ? qrShortcut.trim()
                    : `/${qrShortcut.trim()}`;
                  setQuickReplies((prev) => [
                    ...prev,
                    {
                      id: `qr-${Date.now()}`,
                      shortcut,
                      title: qrTitle.trim() || shortcut.slice(1),
                      message: qrMessage.trim(),
                    },
                  ]);
                  setQrShortcut('');
                  setQrTitle('');
                  setQrMessage('');
                  showToast(`Added quick reply ${shortcut}`);
                }}
                className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={qrShortcut}
                  onChange={(e) => setQrShortcut(e.target.value)}
                  placeholder="/shortcut"
                  aria-label="Quick reply shortcut"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white sm:col-span-2"
                />
                <input
                  type="text"
                  value={qrTitle}
                  onChange={(e) => setQrTitle(e.target.value)}
                  placeholder="Label"
                  aria-label="Quick reply title"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white sm:col-span-3"
                />
                <input
                  type="text"
                  value={qrMessage}
                  onChange={(e) => setQrMessage(e.target.value)}
                  placeholder="Message reply text…"
                  aria-label="Quick reply message"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white sm:col-span-5"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-vela-midnight px-3 py-2 text-xs font-semibold text-white hover:bg-vela-navy sm:col-span-2"
                >
                  Add Reply
                </button>
              </form>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {quickReplies.map((qr) => (
                  <div
                    key={qr.id}
                    className="flex items-start justify-between gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-vela-deep/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-vela-midnight px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                          {qr.shortcut}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {qr.title}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {qr.message}
                      </p>
                    </div>
                    <div className="flex flex-shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(qr.message).catch(() => {});
                          showToast(`Copied ${qr.shortcut}`);
                        }}
                        aria-label={`Copy ${qr.shortcut}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickReplies((prev) => prev.filter((x) => x.id !== qr.id))}
                        aria-label={`Delete ${qr.shortcut}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Customer Labels & CRM */}
        {tab === 'crm' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', ...ALL_LABELS] as const).map((lbl) => {
                const count =
                  lbl === 'All'
                    ? customers.length
                    : customers.filter((c) => c.label === lbl).length;
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setLabelFilter(lbl)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      labelFilter === lbl
                        ? 'bg-vela-midnight text-white'
                        : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-vela-slate dark:text-slate-300'
                    }`}
                  >
                    <Tag className="h-3 w-3" /> {lbl} ({count})
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCustomerName.trim()) return;
                setCustomers((prev) => [
                  {
                    id: `cu-${Date.now()}`,
                    name: newCustomerName.trim(),
                    handle: `@${newCustomerName.trim().toLowerCase().replace(/\s+/g, '')}`,
                    label: newCustomerLabel,
                    topic: newCustomerTopic.trim() || 'General inquiry',
                    lastActive: 'Just now',
                    note: 'Added from Business Suite',
                  },
                  ...prev,
                ]);
                setNewCustomerName('');
                setNewCustomerTopic('');
                showToast('Added customer to CRM');
              }}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-vela-slate sm:grid-cols-12"
            >
              <input
                type="text"
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                placeholder="Customer name"
                aria-label="New customer name"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white sm:col-span-4"
              />
              <input
                type="text"
                value={newCustomerTopic}
                onChange={(e) => setNewCustomerTopic(e.target.value)}
                placeholder="Inquiry topic"
                aria-label="Customer inquiry topic"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white sm:col-span-4"
              />
              <select
                value={newCustomerLabel}
                onChange={(e) => setNewCustomerLabel(e.target.value as CustomerLabel)}
                aria-label="Customer label"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white sm:col-span-2"
              >
                {ALL_LABELS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-vela-teal px-3 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light sm:col-span-2"
              >
                + Add
              </button>
            </form>

            <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-vela-deep/70 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Label</th>
                    <th className="px-4 py-3 font-semibold">Inquiry Topic</th>
                    <th className="px-4 py-3 font-semibold">Note</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCustomers.map((cu) => (
                    <tr key={cu.id} className="hover:bg-slate-50/70 dark:hover:bg-vela-deep/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{cu.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {cu.handle} · {cu.lastActive}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={cu.label}
                          aria-label={`Label for ${cu.name}`}
                          onChange={(e) =>
                            setCustomers((prev) =>
                              prev.map((row) =>
                                row.id === cu.id
                                  ? { ...row, label: e.target.value as CustomerLabel }
                                  : row
                              )
                            )
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${LABEL_STYLES[cu.label]}`}
                        >
                          {ALL_LABELS.map((l) => (
                            <option key={l} className="text-slate-900">
                              {l}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{cu.topic}</td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={cu.note}
                          aria-label={`Note for ${cu.name}`}
                          onChange={(e) =>
                            setCustomers((prev) =>
                              prev.map((row) =>
                                row.id === cu.id ? { ...row, note: e.target.value } : row
                              )
                            )
                          }
                          className="w-full min-w-[140px] rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs text-slate-600 hover:border-slate-200 focus:border-vela-teal focus:bg-slate-50 dark:text-slate-300 dark:focus:bg-vela-deep"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => launchChatForName(cu.name)}
                          className="inline-flex items-center gap-1 rounded-full bg-vela-midnight/10 px-3 py-1 text-[11px] font-semibold text-vela-midnight hover:bg-vela-midnight hover:text-white dark:bg-vela-teal/15 dark:text-vela-teal-light"
                        >
                          <MessageCircle className="h-3 w-3" /> Chat
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: Discovery Preview, Channels & Broadcasts */}
        {tab === 'channels' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Business Discovery Live Preview */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                  Business Discovery Preview
                </h2>
                <div className="rounded-2xl bg-gradient-to-br from-vela-midnight via-vela-navy to-vela-deep p-5 text-white">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-vela-teal text-sm font-bold text-vela-deep">
                      {profile.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-base font-bold">{profile.name}</h3>
                        {profile.verified && <Verified className="h-4 w-4 text-vela-teal-light" />}
                      </div>
                      <p className="text-xs text-slate-300">
                        {profile.handle} · {profile.category}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-200">{profile.tagline}</p>
                  <div className="mt-4 space-y-1.5 text-[11px] text-slate-300">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-vela-teal-light" /> {profile.address}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-vela-teal-light" /> {profile.phone}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-vela-teal-light" /> {profile.email}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-vela-teal-light" /> {profile.website}
                    </p>
                  </div>
                </div>
              </div>

              {/* Business Broadcasts Composer */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
                <div className="mb-3 flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Business Broadcasts Composer
                  </h2>
                </div>
                <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Target customer labels ({recipientCount} recipients selected):
                </p>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {ALL_LABELS.map((lbl) => {
                    const active = selectedBroadcastLabels.includes(lbl);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          setSelectedBroadcastLabels((prev) =>
                            prev.includes(lbl) ? prev.filter((x) => x !== lbl) : [...prev, lbl]
                          )
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'bg-vela-teal text-vela-deep'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  value={broadcastDraft}
                  onChange={(e) => setBroadcastDraft(e.target.value)}
                  placeholder="Share an update, new catalog release, or schedule change…"
                  aria-label="Broadcast message"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
                />
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    disabled={!broadcastDraft.trim() || recipientCount === 0}
                    onClick={() => {
                      setBroadcastHistory((prev) => [
                        {
                          id: `br-${Date.now()}`,
                          labels: [...selectedBroadcastLabels],
                          message: broadcastDraft.trim(),
                          recipientCount,
                          sentAt: 'Just now',
                        },
                        ...prev,
                      ]);
                      setBroadcastDraft('');
                      showToast(`Broadcast queued for ${recipientCount} contacts`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-vela-midnight px-4 py-2 text-xs font-semibold text-white hover:bg-vela-navy disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Send Broadcast
                  </button>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {broadcastHistory.slice(0, 3).map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-vela-deep/70"
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>
                          {b.labels.join(', ')} · {b.recipientCount} sent
                        </span>
                        <span>{b.sentAt}</span>
                      </div>
                      <p className="mt-1 text-slate-700 dark:text-slate-200">{b.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Channel Subscriptions Manager */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-vela-slate">
              <div className="mb-3 flex items-center gap-2">
                <Radio className="h-4 w-4 text-vela-teal" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Channel Subscriptions Manager
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {(officialAccounts.length > 0
                  ? officialAccounts
                  : [
                      {
                        id: 'ch-demo-1',
                        name: 'Vela Release Notes',
                        handle: '@velanews',
                        followers: '12.4K',
                        avatarColor: '#1E3A8A',
                        bio: 'Product announcements & accessibility updates.',
                      },
                    ]
                ).map((ch) => {
                  const enabled = channelActive[ch.id] ?? true;
                  return (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-vela-deep/70"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: ch.avatarColor }}
                        >
                          {ch.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {ch.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ch.handle} · {ch.followers} subscribers
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setChannelActive((prev) => ({ ...prev, [ch.id]: !enabled }));
                          showToast(enabled ? `Paused ${ch.name}` : `Resumed ${ch.name}`);
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          enabled
                            ? 'bg-vela-teal/15 text-vela-teal-dark dark:text-vela-teal-light'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {enabled ? 'Active' : 'Paused'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Catalog Listing Modal */}
      {productModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingProductId ? 'Edit listing' : 'Add catalog listing'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveProduct}
            className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-vela-slate"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingProductId ? 'Edit Listing' : 'New Catalog Listing'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close listing modal"
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={prodDraft.name}
              onChange={(e) => setProdDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="Listing name"
              aria-label="Listing name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={prodDraft.sku}
                onChange={(e) => setProdDraft((d) => ({ ...d, sku: e.target.value }))}
                placeholder="SKU"
                aria-label="Listing SKU"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
              <input
                type="text"
                value={prodDraft.category}
                onChange={(e) => setProdDraft((d) => ({ ...d, category: e.target.value }))}
                placeholder="Category"
                aria-label="Listing category"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={prodDraft.availability}
                onChange={(e) =>
                  setProdDraft((d) => ({
                    ...d,
                    availability: e.target.value as ProductItem['availability'],
                  }))
                }
                aria-label="Availability"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              >
                <option>In Stock</option>
                <option>Limited</option>
                <option>Seasonal</option>
              </select>
              <input
                type="text"
                value={prodDraft.infoLabel}
                onChange={(e) => setProdDraft((d) => ({ ...d, infoLabel: e.target.value }))}
                placeholder="Inquiry CTA label"
                aria-label="Inquiry CTA label"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
              />
            </div>
            <textarea
              rows={2}
              value={prodDraft.description}
              onChange={(e) => setProdDraft((d) => ({ ...d, description: e.target.value }))}
              placeholder="Short description…"
              aria-label="Listing description"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-vela-deep dark:text-white"
            />
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Preview Theme:</span>
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  onClick={() =>
                    setProdDraft((d) => ({ ...d, color: preset.color, accent: preset.accent }))
                  }
                  aria-label={`Select color ${preset.color}`}
                  className={`h-6 w-6 rounded-full border-2 ${
                    prodDraft.color === preset.color ? 'border-slate-900 dark:border-white' : 'border-transparent'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${preset.color}, ${preset.accent})`,
                  }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-vela-teal px-4 py-2 text-xs font-semibold text-vela-deep hover:bg-vela-teal-light"
              >
                {editingProductId ? 'Save Changes' : 'Create Listing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default BusinessSuiteView;
