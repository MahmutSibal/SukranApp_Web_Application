import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { connectOrderHub } from '../api/realtime.js';
import { useAuth } from './AuthContext.jsx';

/**
 * Personel panelleri (işletme sahibi, mutfak, garson) için TEK canlı bağlantı.
 *
 * Önceden her sayfa kendi hub bağlantısını açıyordu ve garson çağrısı uyarısı
 * yalnızca Aktif Siparişler ile Masalar sayfalarında görünüyordu. Ürünler veya
 * Raporlar sayfasındaki personel, masanın garson çağırdığını hiç görmüyordu.
 * Bağlantı artık düzen (layout) seviyesinde açılır; uyarılar her sayfada çıkar,
 * sayfalar da listelerini tazelemek için aynı bağlantıya abone olur.
 */
const StaffRealtimeContext = createContext(null);

const NOTICE_VISIBLE_MS = 15000;

/** Etiketin ilk parçası olay türüdür: order-..., ready-..., refund-..., payment-... */
const NOTICE_ICON = {
  order: 'notifications_active',
  ready: 'room_service',
  refund: 'undo',
  payment: 'payments',
  support: 'support_agent',
  subscription: 'card_membership',
};

/** Kısa uyarı sesi; tarayıcı sesi engellerse sessizce geçer. */
function beep(frequencies) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    let t = ctx.currentTime;
    frequencies.forEach((frequency) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      osc.connect(gain);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.32);
      t += 0.35;
    });
    setTimeout(() => ctx.close().catch(() => {}), (t - ctx.currentTime) * 1000 + 200);
  } catch {
    // Ses çalınamadı; görsel uyarı yeterli.
  }
}

const REASON_TEXT = { 0: 'garson çağırıyor', 1: 'hesap istiyor' };

function itemCount(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  return items.reduce((sum, item) => sum + (Number(item?.quantity) || 1), 0);
}

function StaffAlerts({ calls, notices, onDismissCall, onDismissNotice, onOpenNotice }) {
  if (!calls.length && !notices.length) return null;
  return (
    <div
      className="fixed bottom-4 left-4 z-[100] flex max-h-[calc(100vh-2rem)] w-[min(360px,calc(100vw-2rem))] flex-col-reverse gap-2 overflow-y-auto"
      role="alert"
      aria-live="assertive"
    >
      {calls.map((call) => (
        <div key={call.key} className="flex items-center gap-3 rounded-xl border-2 border-th-accent bg-th-ink p-3 text-white shadow-2xl">
          <span className="material-symbols-outlined animate-pulse text-3xl text-th-accent">
            {call.reason === 1 ? 'receipt_long' : 'room_service'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">
              Masa {call.tableNo} {REASON_TEXT[call.reason] ?? REASON_TEXT[0]}
            </p>
            <p className="text-xs text-neutral-400">
              {new Date(call.calledAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
              {call.note ? ` · ${call.note}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDismissCall(call.tableNo)}
            className="shrink-0 rounded-lg bg-th-accent px-3 py-1.5 text-xs font-bold text-th-ink"
          >
            Tamam
          </button>
        </div>
      ))}
      {notices.map((notice) => (
        <div key={notice.id} className="flex items-center gap-3 rounded-xl border border-neutral-700 bg-th-ink p-3 text-white shadow-2xl">
          <span className="material-symbols-outlined text-3xl text-th-accent">{notice.icon}</span>
          <button type="button" onClick={() => onOpenNotice(notice)} className="min-w-0 flex-1 text-left">
            <p className="text-sm font-bold">{notice.title}</p>
            {notice.body && <p className="text-xs text-neutral-400">{notice.body}</p>}
          </button>
          <button
            type="button"
            onClick={() => onDismissNotice(notice.id)}
            aria-label="Kapat"
            className="shrink-0 rounded-lg p-1 text-neutral-400 hover:text-white"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>
      ))}
    </div>
  );
}

/**
 * @param {object} props
 * @param {string} props.ordersPath Yeni sipariş uyarısına dokununca gidilecek sayfa.
 */
export function StaffRealtimeProvider({ ordersPath, children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const enabled = Boolean(user?.restaurantId);

  const [status, setStatus] = useState('disconnected');
  const [calls, setCalls] = useState([]);
  const [notices, setNotices] = useState([]);
  const listenersRef = useRef(new Set());
  const timersRef = useRef(new Map());

  const dismissNotice = useCallback((id) => {
    clearTimeout(timersRef.current.get(id));
    timersRef.current.delete(id);
    setNotices((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const dismissCall = useCallback((tableNo) => {
    setCalls((prev) => prev.filter((c) => c.tableNo !== tableNo));
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const emit = (name, payload) => {
      listenersRef.current.forEach((listener) => {
        try {
          listener[name]?.(payload);
        } catch {
          // Bir sayfanın hatası diğer dinleyicileri durdurmasın.
        }
      });
    };

    const timers = timersRef.current;
    // Aynı etiketli uyarı (ör. aynı siparişin ikinci kalemi hazır) eskisinin yerini alır.
    const pushNotice = (notice) => {
      setNotices((prev) => [notice, ...prev.filter((n) => n.id !== notice.id)].slice(0, 4));
      clearTimeout(timers.get(notice.id));
      timers.set(notice.id, setTimeout(() => dismissNotice(notice.id), NOTICE_VISIBLE_MS));
    };

    const { stop } = connectOrderHub({
      onOrderCreated: (order) => {
        emit('onOrderCreated', order);
        if (!order?.id) return;
        beep([660, 880]);
        const count = itemCount(order);
        pushNotice({
          id: `order-${order.id}`,
          icon: NOTICE_ICON.order,
          title: `Yeni sipariş: Masa ${order.tableNo}`,
          body: `${count > 0 ? `${count} ürün · ` : ''}Siparişleri görmek için dokunun`,
          url: ordersPath,
        });
      },
      onNotification: (notice) => {
        emit('onNotification', notice);
        if (!notice?.title) return;
        beep([880]);
        const tag = notice.tag || `notice-${Date.now()}`;
        pushNotice({
          id: tag,
          icon: NOTICE_ICON[tag.split('-')[0]] ?? 'notifications_active',
          title: notice.title,
          body: notice.body,
          url: typeof notice.url === 'string' && notice.url.startsWith('/') ? notice.url : null,
        });
      },
      onOrderUpdated: (order) => emit('onOrderUpdated', order),
      onRefundRequestChanged: (payload) => emit('onRefundRequestChanged', payload),
      onWaiterCalled: (call) => {
        emit('onWaiterCalled', call);
        if (!call || call.tableNo === undefined) return;
        beep([880, 880]);
        setCalls((prev) => [
          { ...call, key: `${call.tableNo}-${call.calledAt}` },
          ...prev.filter((c) => c.tableNo !== call.tableNo),
        ]);
      },
      onReconnected: () => emit('onReconnected'),
      onStatusChange: (next) => {
        setStatus(next);
        emit('onStatusChange', next);
      },
    });

    return () => {
      stop();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      setStatus('disconnected');
    };
  }, [enabled, dismissNotice, ordersPath]);

  const subscribe = useCallback((listener) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const value = useMemo(() => ({ status, subscribe, calls, dismissCall }), [status, subscribe, calls, dismissCall]);

  return (
    <StaffRealtimeContext.Provider value={value}>
      <StaffAlerts
        calls={calls}
        notices={notices}
        onDismissCall={dismissCall}
        onDismissNotice={dismissNotice}
        onOpenNotice={(notice) => {
          dismissNotice(notice.id);
          if (notice.url) navigate(notice.url);
        }}
      />
      {children}
    </StaffRealtimeContext.Provider>
  );
}

/** Düzen içindeyse paylaşılan bağlantı; değilse null (ör. QR müşteri menüsü). */
// eslint-disable-next-line react-refresh/only-export-components -- sağlayıcı ile kancası birlikte durur
export function useStaffRealtime() {
  return useContext(StaffRealtimeContext);
}
