import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Send,
  Plus,
  MessageSquare,
  Wrench,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  Mic,
  MicOff,
  Volume2,
  SlidersHorizontal,
  Star,
  Clock,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import { chatApi, extractErrorMessage, ordersApi } from '../api/client';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useVoiceSearch, type VoiceLangMode } from '../hooks/useVoiceSearch';
import type { ChatMessage, ChatSessionSummary, CustomizationSelection, Dish, OrderPreview, Restaurant } from '../types';
import { DishCard } from '../components/DishCard';
import { CustomizationModal } from '../components/CustomizationModal';
import { getCategoryPlaceholder, getDishImage, getRestaurantImage } from '../utils/foodImages';

const QUICK_PROMPTS = [
  'Enakku dosa venum',
  'Oru masala dosa kudu',
  'Dosa 100 rupees kulla venum',
  'Suggest safe meals under ₹300',
];

export const GenieChatPage: React.FC = () => {
  const navigate = useNavigate();
  const { addItem, setCartDirect, refreshCart } = useCart();
  const { notify } = useToast();

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [constraints, setConstraints] = useState<Record<string, unknown>>({});
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [placingConfId, setPlacingConfId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceSearch({
    defaultMode: 'auto',
    onTranscript: (text) => {
      setInput(text);
    },
    onError: (msg, severity) => {
      notify(msg, severity || 'error');
    },
  });
  const listening = voice.listening;
  const voiceSupported = voice.supported;

  const loadSessions = useCallback(async () => {
    try {
      const res = await chatApi.listSessions();
      setSessions(res.sessions);
    } catch {
      // Ignore silently on initial load
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streaming]);

  const toggleVoiceInput = () => {
    voice.toggle();
  };

  const openSession = async (id: string) => {
    try {
      const data = await chatApi.getSession(id);
      setActiveSessionId(data.id);
      setConstraints(data.constraints || {});
      setMessages(
        data.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          tool_calls: m.tool_calls,
          tool_results: m.tool_results,
          food_cards: m.food_cards,
          confirmation: m.confirmation,
          created_at: m.created_at,
        }))
      );
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not load chat session.'), 'error');
    }
  };

  const startNewChat = () => {
    setActiveSessionId(undefined);
    setMessages([]);
    setConstraints({});
    setStatusNote('');
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;
    if (listening) {
      voice.stop();
    }
    setInput('');
    setStreaming(true);
    setStatusNote('Connecting to Twiggy Genie...');

    const assistantIndex = messages.length + 1;
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: text },
      { role: 'assistant', content: '', tool_calls: [], tool_results: [], food_cards: [] },
    ]);

    try {
      await chatApi.streamMessage(
        { session_id: activeSessionId, message: text },
        {
          onStatus: (s) => setStatusNote(s.message),
          onToolCall: (tc) => {
            setMessages((prev) =>
              prev.map((m, i) =>
                i === assistantIndex ? { ...m, tool_calls: [...(m.tool_calls || []), tc] } : m
              )
            );
          },
          onToolResult: (tr) => {
            setMessages((prev) =>
              prev.map((m, i) =>
                i === assistantIndex ? { ...m, tool_results: [...(m.tool_results || []), tr] } : m
              )
            );
          },
          onToken: (chunk) => {
            setMessages((prev) =>
              prev.map((m, i) =>
                i === assistantIndex ? { ...m, content: (m.content || '') + chunk } : m
              )
            );
          },
          onRestaurantResults: (items: Restaurant[]) => {
            setMessages((prev) =>
              prev.map((m, i) => (i === assistantIndex ? { ...m, restaurant_results: items } : m))
            );
          },
          onFoodCards: (items) => {
            setMessages((prev) =>
              prev.map((m, i) => (i === assistantIndex ? { ...m, food_cards: items } : m))
            );
          },
          onConfirmation: (conf) => {
            setMessages((prev) =>
              prev.map((m, i) => (i === assistantIndex ? { ...m, confirmation: conf } : m))
            );
          },
          onCart: (cart) => {
            if (cart && typeof cart === 'object' && 'cart_id' in cart) {
              setCartDirect(cart);
            }
          },
          onDone: (meta) => {
            setActiveSessionId(meta.session_id);
            setConstraints(meta.constraints || {});
            setStatusNote('');
            loadSessions();
          },
        }
      );
    } catch (err) {
      notify(extractErrorMessage(err, 'Chat request failed.'), 'error');
      setMessages((prev) =>
        prev.map((m, i) =>
          i === assistantIndex && !m.content
            ? { ...m, content: 'Sorry, I encountered an error reaching the backend service.' }
            : m
        )
      );
    } finally {
      setStreaming(false);
      setStatusNote('');
    }
  };

  const handleConfirmPlaceOrder = async (conf: OrderPreview) => {
    setPlacingConfId(conf.confirmation_id);
    try {
      const order = await ordersApi.place({ confirmation_id: conf.confirmation_id });
      notify(`Order ${order.id} placed successfully!`, 'success');
      await refreshCart();
      navigate('/orders');
    } catch (err) {
      notify(extractErrorMessage(err, 'Order placement failed.'), 'error');
    } finally {
      setPlacingConfId(null);
    }
  };

  const handleAddDish = async (payload: {
    dish_id: string;
    quantity: number;
    customization?: CustomizationSelection;
    notes?: string;
  }) => {
    try {
      await addItem(payload);
      notify('Dish added to cart!', 'success');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not add dish.');
      if (msg.toLowerCase().includes('already contains items')) {
        const replace = window.confirm(
          `${msg}\n\nReplace your existing cart with items from this restaurant?`
        );
        if (replace) {
          try {
            await addItem({ ...payload, replace_cart_if_different_restaurant: true });
            notify('Cart replaced and dish added!', 'success');
          } catch (e2) {
            notify(extractErrorMessage(e2, 'Could not replace cart.'), 'error');
          }
        }
      } else {
        notify(msg, 'error');
      }
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-5 h-[calc(100vh-8.5rem)] min-h-[580px]">
      {/* Conversations Sidebar */}
      <aside className="hidden lg:flex lg:col-span-3 surface-card flex-col overflow-hidden">
        <div className="p-4 border-b border-cream-200 flex items-center justify-between bg-cream-50">
          <span className="font-display font-bold text-sm text-forest">Conversations</span>
          <button
            onClick={startNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal text-white hover:bg-teal-700 text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {sessions.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal flex items-center justify-center mx-auto">
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="text-xs text-charcoal-500 leading-relaxed">
                Start a conversation with Genie to save your meal history.
              </p>
            </div>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => openSession(s.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl text-xs transition flex items-start gap-2.5 border ${
                  activeSessionId === s.id
                    ? 'bg-teal-50 border-teal/35 text-forest font-semibold shadow-sm'
                    : 'hover:bg-cream-100 text-charcoal-700 border-transparent'
                }`}
              >
                <MessageSquare
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                    activeSessionId === s.id ? 'text-teal' : 'text-charcoal-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate">{s.title}</div>
                  <div className="text-[10px] text-charcoal-400 mt-0.5 font-normal">
                    {s.message_count} messages
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Distinctive Teal AI Concierge Panel */}
      <section className="lg:col-span-9 surface-card flex flex-col overflow-hidden border-teal/25">
        {/* Teal Branded Header */}
        <div className="px-5 py-4 bg-forest text-white flex items-center justify-between gap-3 border-b border-forest-700">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal flex items-center justify-center shadow-teal shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display font-extrabold text-base text-white leading-tight">
                  Twiggy Genie Assistant
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal/35 border border-teal/50 text-[10px] font-semibold text-teal-50">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-100" />
                  Voice Ready
                </span>
              </div>
              <p className="text-[11px] text-forest-100/85 truncate mt-0.5">
                Tamil, Tanglish & English voice · Allergen & dietary guard · Verified delivery
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:inline-flex p-0.5 rounded-lg bg-white/10 border border-white/15 text-[10px] font-semibold">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'ta', label: 'தமிழ்' },
                  { id: 'en', label: 'EN' },
                ] as Array<{ id: VoiceLangMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => voice.setMode(opt.id)}
                  className={`px-2 py-1 rounded-md transition ${
                    voice.mode === opt.id
                      ? 'bg-teal text-white shadow-sm'
                      : 'text-forest-100 hover:text-white'
                  }`}
                  title="Optional voice language override (Auto supports Tamil & Tanglish)"
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                listening
                  ? 'bg-accent text-white mic-pulse'
                  : 'bg-teal hover:bg-teal-500 text-white shadow-sm'
              }`}
              title={voiceSupported ? 'Speak in Tamil, Tanglish, or English' : 'Voice input unsupported in this browser'}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{listening ? 'Listening...' : 'Speak'}</span>
            </button>
            <button
              onClick={startNewChat}
              className="lg:hidden px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition"
            >
              New
            </button>
          </div>
        </div>

        {/* Active Constraints Strip */}
        {Object.keys(constraints).length > 0 && (
          <div className="px-5 py-2.5 border-b border-cream-200 bg-teal-50 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-teal-900 mr-1">
              <SlidersHorizontal className="w-3 h-3 text-teal" /> Active Context:
            </span>
            {Object.entries(constraints)
              .filter(([, v]) => v !== null && v !== undefined && v !== '')
              .map(([k, v]) => (
                <span
                  key={k}
                  className="badge bg-white text-forest border border-teal/25 font-medium"
                >
                  {k}: <strong className="font-semibold">{String(v)}</strong>
                </span>
              ))}
          </div>
        )}

        {/* Messages Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-cream-50/60">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-6">
              {/* Prominent Voice Mic Orb */}
              <button
                type="button"
                onClick={toggleVoiceInput}
                aria-label="Tap microphone to talk to Genie"
                className={`w-20 h-20 rounded-full flex items-center justify-center text-white transition-transform hover:scale-105 active:scale-95 mb-5 ${
                  listening
                    ? 'bg-accent mic-pulse shadow-cta'
                    : 'bg-teal shadow-teal hover:bg-teal-700'
                }`}
              >
                <Mic className="w-9 h-9" />
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal bg-teal-50 border border-teal/20 px-3 py-1 rounded-full mb-2.5">
                <Volume2 className="w-3.5 h-3.5" />
                {listening ? 'Listening — speak now...' : 'Tap mic or type below'}
              </span>
              <h2 className="font-display font-extrabold text-2xl text-charcoal">
                What are you craving today?
              </h2>
              <p className="text-sm text-charcoal-500 mt-1.5 leading-relaxed max-w-md">
                Ask Genie for allergen-safe meals, smart budget combos, custom spice options, or
                instant cart & checkout previews.
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5 mt-6 w-full">
                {QUICK_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => sendMessage(p)}
                    className="px-4 py-3 rounded-2xl bg-white hover:bg-teal-50 border border-cream-300 hover:border-teal/40 text-xs font-medium text-charcoal text-left transition shadow-soft flex items-center justify-between gap-2 group"
                  >
                    <span>{p}</span>
                    <Sparkles className="w-3.5 h-3.5 text-teal shrink-0 opacity-60 group-hover:opacity-100 transition" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`flex items-end gap-2.5 max-w-[90%] ${
                    m.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="w-7 h-7 rounded-xl bg-teal text-white flex items-center justify-center shrink-0 mb-0.5 shadow-sm">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-soft ${
                      m.role === 'user'
                        ? 'bg-forest text-white rounded-br-md'
                        : 'bg-white border border-cream-300 text-charcoal rounded-bl-md'
                    }`}
                  >
                    {m.tool_calls && m.tool_calls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {m.tool_calls.map((tc, tIdx) => (
                          <span
                            key={tIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal/25 text-[10px] font-semibold text-teal-800"
                          >
                            <Wrench className="w-2.5 h-2.5 text-teal" />
                            {String(tc.name ?? tc.tool ?? 'tool')}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">
                      {m.content || (streaming && idx === messages.length - 1 ? 'Thinking...' : '')}
                    </div>
                  </div>
                </div>

                {m.restaurant_results && m.restaurant_results.length > 0 ? (
                  <div className="mt-3.5 w-full max-w-4xl pl-0 sm:pl-9 space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-forest px-1">
                      Matching Restaurants ({m.restaurant_results.length}) — Compare & Add to Cart
                    </div>
                    <div className="grid md:grid-cols-2 gap-3.5">
                      {m.restaurant_results.map((r) => {
                        const rDishes = r.matching_dishes || [];
                        return (
                          <div key={r.id} className="surface-card overflow-hidden flex flex-col justify-between">
                            <div>
                              <Link
                                to={`/restaurants?id=${encodeURIComponent(r.id)}`}
                                className="flex items-center gap-3 p-3.5 border-b border-cream-200 hover:bg-cream-50 transition"
                              >
                                <img
                                  src={getRestaurantImage(r.image_url, r.cuisines, r.name, r.id)}
                                  alt={r.name}
                                  loading="lazy"
                                  onError={(e) => {
                                    const img = e.currentTarget;
                                    const fallback = getCategoryPlaceholder(r.cuisines?.[0], r.name);
                                    if (img.src !== window.location.origin + fallback) img.src = fallback;
                                  }}
                                  className="w-16 h-16 rounded-xl object-cover shrink-0 bg-cream-200"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <h4 className="font-display font-bold text-charcoal text-sm truncate">
                                      {r.name}
                                    </h4>
                                    {r.rating !== null && (
                                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-accent-700 shrink-0">
                                        <Star className="w-3 h-3 fill-accent text-accent" /> {r.rating.toFixed(1)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-charcoal-500 flex flex-wrap items-center gap-x-2 mt-0.5">
                                    <span className="inline-flex items-center gap-0.5">
                                      <MapPin className="w-3 h-3 text-teal" /> {r.city}
                                      {r.distance_km !== null && r.distance_km !== undefined
                                        ? ` · ${r.distance_source === 'city_center_approx' ? '~' : ''}${r.distance_km.toFixed(1)} km`
                                        : ''}
                                    </span>
                                    {r.avg_delivery_time_min !== null && (
                                      <span className="inline-flex items-center gap-0.5">
                                        <Clock className="w-3 h-3 text-accent" /> {r.avg_delivery_time_min}m
                                      </span>
                                    )}
                                    <span className="font-semibold text-forest">
                                      {rDishes.length} match{rDishes.length === 1 ? '' : 'es'}
                                    </span>
                                  </div>
                                </div>
                              </Link>
                              <div className="divide-y divide-cream-200 px-3.5">
                                {rDishes.slice(0, 3).map((dish) => (
                                  <div key={dish.id} className="py-2.5 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <img
                                        src={getDishImage(dish.image_url, dish.name, dish.cuisine, dish.category)}
                                        alt={dish.name}
                                        loading="lazy"
                                        onError={(e) => {
                                          const img = e.currentTarget;
                                          const fallback = getCategoryPlaceholder(dish.cuisine, dish.name);
                                          if (img.src !== window.location.origin + fallback) img.src = fallback;
                                        }}
                                        className="w-9 h-9 rounded-lg object-cover shrink-0 bg-cream-200"
                                      />
                                      <span className="text-xs font-medium text-charcoal truncate">
                                        {dish.name}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="text-xs font-bold text-forest">
                                        ₹{dish.price.toFixed(0)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedDish(dish)}
                                        disabled={dish.allergen_status === 'unsafe' || !dish.is_available}
                                        className="btn-primary py-1 px-2.5 text-[10px]"
                                      >
                                        <Plus className="w-3 h-3" /> Add
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <Link
                              to={`/restaurants?id=${encodeURIComponent(r.id)}`}
                              className="px-3.5 py-2 bg-cream-50 border-t border-cream-200 text-[11px] font-bold text-forest flex items-center justify-between hover:bg-cream-100 transition"
                            >
                              <span>
                                {rDishes.length > 3
                                  ? `+ ${rDishes.length - 3} more match(es) · Full menu`
                                  : `Open full menu (${r.dish_count} dishes)`}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  m.food_cards &&
                  m.food_cards.length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-4 mt-3.5 w-full max-w-3xl pl-0 sm:pl-9">
                      {m.food_cards.map((dish) => (
                        <DishCard key={dish.id} dish={dish} onAdd={setSelectedDish} compact />
                      ))}
                    </div>
                  )
                )}

                {m.confirmation && (
                  <div className="mt-3.5 w-full max-w-xl sm:ml-9 bg-white rounded-2xl p-5 border-2 border-forest/25 shadow-card space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-forest">
                        <ShieldCheck className="w-4 h-4 text-teal" /> Explicit Order Confirmation Required
                      </span>
                      <code className="text-[10px] text-charcoal-500 bg-cream-100 px-2 py-0.5 rounded-md">
                        {m.confirmation.confirmation_id.slice(0, 14)}…
                      </code>
                    </div>
                    <div className="text-xs text-charcoal-600 space-y-1 bg-cream-50 rounded-xl p-3 border border-cream-200">
                      <div className="font-display font-bold text-charcoal text-sm">
                        {m.confirmation.restaurant_name} · {m.confirmation.items?.length || 0} item(s)
                      </div>
                      <div>
                        Subtotal ₹{m.confirmation.pricing.subtotal.toFixed(2)} · Delivery ₹
                        {m.confirmation.pricing.delivery_fee.toFixed(2)} · Tax ₹
                        {m.confirmation.pricing.tax_amount.toFixed(2)}
                        {m.confirmation.pricing.discount_amount > 0 &&
                          ` · Discount -₹${m.confirmation.pricing.discount_amount.toFixed(2)}`}
                      </div>
                      <div className="text-base font-display font-extrabold text-forest pt-1">
                        Total: ₹{m.confirmation.pricing.total_amount.toFixed(2)}
                      </div>
                    </div>
                    <button
                      onClick={() => handleConfirmPlaceOrder(m.confirmation!)}
                      disabled={placingConfId === m.confirmation.confirmation_id}
                      className="btn-primary w-full py-2.5 text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {placingConfId === m.confirmation.confirmation_id
                        ? 'Placing Order...'
                        : 'Confirm & Place Order'}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          {streaming && statusNote && (
            <div className="flex items-center gap-2 text-xs font-medium text-teal bg-teal-50 border border-teal/20 px-3.5 py-2 rounded-full w-fit">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> {statusNote}
            </div>
          )}
        </div>

        {/* Input Composer with Prominent Visible Microphone */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-cream-200 bg-white flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            title={listening ? 'Stop listening' : 'Speak your order request'}
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition ${
              listening
                ? 'bg-accent text-white mic-pulse shadow-cta'
                : 'bg-teal-50 text-teal border border-teal/30 hover:bg-teal hover:text-white'
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? 'Listening... speak your craving clearly'
                : 'Ask Genie for safe dishes, budget combos, customizations, or checkout...'
            }
            className="input-field py-3 rounded-2xl flex-1"
            disabled={streaming}
          />

          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="btn-primary h-11 px-5 rounded-2xl shrink-0"
            aria-label="Send message"
          >
            {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>

      {selectedDish && (
        <CustomizationModal
          dish={selectedDish}
          onClose={() => setSelectedDish(null)}
          onConfirm={handleAddDish}
        />
      )}
    </div>
  );
};
