import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { customerApi, endCustomerSession, getCustomerSession, setCustomerSession, isSessionValid } from '../../api/customerClient.js';
import { useOrderRealtime } from '../../hooks/useOrderRealtime.js';
import {
  qrSessionApi,
  customerMenuApi,
  customerOrdersApi,
  customerBillsApi,
  customerPaymentsApi,
  customerReviewsApi,
  customerRefundsApi,
  customerWaiterApi,
  WaiterCallReason,
} from '../../api/customer.js';
import { OrderSessionStatus, OrderItemStatus, PaymentStatus, ORDER_ITEM_STATUS_LABEL, formatKurus } from '../../api/enums.js';
import { RefundMethod } from '../../api/refunds.js';
import { toPage, MAX_PAGE_SIZE } from '../../api/pagination.js';
import PayTrBadge from '../../components/PayTrBadge.jsx';
const Live = lazy(() => import('../SmartMap/Live.jsx'));
import { discountsApi, applyDiscount } from '../../api/discounts.js';
import { CardPaymentStatus, waitForCardPayment, readPaymentReturnParams, clearPaymentReturnParams, currentReturnPath, toPaymentUrl } from '../../api/paytr.js';
import LOGO from '../../assets/img/sukranapp.webp';
import { MenuLangContext, initialMenuLang, makeTx, saveMenuLang, useMenuLang } from './menuLang.js';
import { readGuest, saveGuestName, rememberOrder, myOrderItemIds, equalShare, isUnpaid, itemModesAvailable } from './billSplit.js';

const ALL = '__all__';
const LOW_STOCK = 5;

const LEGAL_LINKS = [
  ['/kvkk', 'KVKK Aydınlatma Metni'],
  ['/gizlilik-politikasi', 'Gizlilik Politikası'],
  ['/kullanim-kosullari', 'Kullanım Koşulları'],
  ['/mesafeli-satis-sozlesmesi', 'Mesafeli Satış Sözleşmesi'],
  ['/iptal-ve-iade-politikasi', 'İptal ve İade Politikası'],
  ['/cerez-politikasi', 'Çerez Politikası'],
];

const ACCOUNT_MENU = [
  ['orders', 'Siparişlerim', 'receipt_long'],
  ['bill', 'Hesap ve Ödeme', 'payments'],
  ['review', 'Yorum Yap', 'star'],
  ['support', 'Destek ve İade', 'support_agent'],
];

const lower = (value) => (value ?? '').toLocaleLowerCase('tr-TR');

/** Ürünün ücretli ek malzemeleri: fiyatı tanımlı olan malzemeler seçilebilir. */
function extrasOf(menuItem) {
  const names = menuItem?.ingredients ?? [];
  const prices = menuItem?.ingredientPrices ?? [];
  return names
    .map((name, index) => ({ name, price: prices[index] }))
    .filter((extra) => extra.price !== null && extra.price !== undefined);
}

function isSoldOut(menuItem) {
  return !menuItem.isAvailable || menuItem.stockQuantity === 0;
}

function lineKey(menuItemId, extras) {
  return `${menuItemId}|${[...extras].sort().join(',')}`;
}

/** Siparişin genel durumu: en geride kalan kalemin durumu. */
function orderStage(order) {
  const statuses = (order.items ?? []).map((item) => item.status);
  if (statuses.length === 0) return OrderItemStatus.Pending;
  return Math.min(...statuses);
}

export default function CustomerMenu() {
  const { restaurantId, tableNo } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  return <Visit key={JSON.stringify([restaurantId, tableNo, token])} {...{ restaurantId, tableNo, token }} />;
}

function Visit(props) {
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const close = () => setEnded(true);
    window.addEventListener('sukran:visit-ended', close);
    return () => window.removeEventListener('sukran:visit-ended', close);
  }, []);

  if (ended) {
    return (
      <Shell>
        <div role="status" className="grid h-full place-content-center gap-3 p-8 text-center text-white">
          <h1 className="text-xl font-bold">Masa oturumunuz sona erdi</h1>
          <p>Yeni bir oturum için masadaki güncel QR kodunu okutun.</p>
        </div>
      </Shell>
    );
  }
  return <ActiveVisit {...props} />;
}

function ActiveVisit({ restaurantId, tableNo, token }) {

  // QR menü dili (Türkçe / İngilizce); seçim bu cihazda hatırlanır.
  const [lang, setLangState] = useState(initialMenuLang);
  const langValue = useMemo(
    () => ({
      lang,
      setLang: (next) => {
        setLangState(next);
        saveMenuLang(next);
      },
    }),
    [lang],
  );
  const tx = useMemo(() => makeTx(lang), [lang]);

  // PayTR 3D Secure sonrası bu sayfaya ?odeme=...&oid=... ile dönülür.
  const [paymentReturn] = useState(() => readPaymentReturnParams());

  const [session, setSession] = useState(null);
  const [restaurant, setRestaurant] = useState(null);

  // "Ana ekrana ekle" ile kurulan uygulama site ana sayfasını değil bu menüyü açsın:
  // menüdeyken sayfanın manifest'i bu menüye özel bir kopyayla değiştirilir, çıkınca geri alınır.
  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link || !restaurantId || !tableNo) return undefined;
    const original = link.getAttribute('href');
    const origin = window.location.origin;
    const name = restaurant?.name ? `${restaurant.name} Menü` : 'Şükran App Menü';
    const manifest = {
      name,
      short_name: name.length > 24 ? 'Menü' : name,
      lang: 'tr',
      start_url: `${origin}/menu/${encodeURIComponent(restaurantId)}/${encodeURIComponent(tableNo)}`,
      scope: `${origin}/`,
      display: 'standalone',
      background_color: '#182912',
      theme_color: '#182912',
      icons: [
        { src: `${origin}/icon-192.png?v=2`, sizes: '192x192', type: 'image/png' },
        { src: `${origin}/icon-512.png?v=2`, sizes: '512x512', type: 'image/png' },
      ],
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }));
    link.setAttribute('href', url);
    return () => {
      link.setAttribute('href', original);
      URL.revokeObjectURL(url);
    };
  }, [restaurantId, tableNo, restaurant?.name]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [screen, setScreen] = useState(() => (paymentReturn ? 'bill' : 'menu'));
  const [accountOpen, setAccountOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const noticeTimer = useRef(null);

  const showNotice = useCallback((text) => {
    setNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 4500);
  }, []);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setIsLoading(true);
      setError('');
      try {
        let current = getCustomerSession();
        // Masa yeniden açıldıysa QR'daki anahtar değişir; eski oturum artık geçersizdir.
        const matches = current
          && current.restaurantId === restaurantId
          && String(current.tableNo) === String(tableNo)
          && (!token || current.qrToken === token);

        if (!matches || !isSessionValid(current)) {
          if (!token) {
            throw new Error('QR kodundaki bağlantı eksik veya geçersiz. Lütfen masadaki QR kodu tekrar okutun.');
          }
          const result = await qrSessionApi.create(restaurantId, tableNo, token);
          current = {
            accessToken: result.accessToken,
            expiresAt: result.expiresAt,
            restaurantId: result.restaurantId,
            tableNo: result.tableNo,
            tableSessionId: result.tableSessionId,
            qrToken: token,
          };
          if (cancelled) return;
          setCustomerSession(current);
        } else {
          // Never display a cached visit before the server checks the current table.
          await customerApi.get('/auth/qr-session/current');
        }

        if (cancelled) return;
        setSession(current);

        const [restaurantData, categoriesData, menuItemsData] = await Promise.all([
          customerMenuApi.getRestaurant(restaurantId),
          customerMenuApi.getCategories(restaurantId).catch(() => []),
          customerMenuApi.getMenuItems(restaurantId),
        ]);

        if (cancelled) return;
        setRestaurant(restaurantData);
        setCategories(Array.isArray(categoriesData) ? categoriesData : []);
        setMenuItems(Array.isArray(menuItemsData) ? menuItemsData : menuItemsData?.items ?? []);
      } catch (err) {
        if (!cancelled) setError(err.message ?? 'Masa oturumu doğrulanamadı. Lütfen QR kodu tekrar okutun.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, tableNo, token]);

  // SignalR kapanış bildirimi kaçarsa görünür sekmeler sunucudan tekrar doğrular.
  useEffect(() => {
    if (!session) return;
    let checking = false;
    const check = async () => {
      if (document.hidden || checking || getCustomerSession() !== session) return;
      checking = true;
      try {
        await customerApi.get('/auth/qr-session/current');
      } catch {
        // A rejected visit is cleared by customerRequest. A temporary outage is not a logout.
      } finally {
        checking = false;
      }
    };
    const restore = (event) => { if (event.persisted) check(); };
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', restore);
    window.addEventListener('online', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('online', check);
    };
  }, [session]);

  // Masa ve durum süzgeci sunucuda uygulanır; müşteri yalnızca kendi masasının
  // açık oturumdaki siparişlerini görür.
  const loadOrders = useCallback(
    () =>
      customerOrdersApi
        .getByRestaurant(restaurantId, {
          tableNo: Number(tableNo),
          sessionStatus: OrderSessionStatus.Active,
          pageSize: MAX_PAGE_SIZE,
        })
        .then((data) => setOrders(toPage(data).items))
        .catch(() => {})
        .finally(() => setOrdersLoaded(true)),
    [restaurantId, tableNo],
  );

  useEffect(() => {
    if (session) loadOrders();
  }, [session, loadOrders]);

  // Sakin saat indirimi: masa açılırken belirlenir, oturum boyunca sabittir. Fiyatı sunucu
  // hesaplar; burada yalnızca müşteriye doğru tutarı göstermek için okunur.
  const [discountPercent, setDiscountPercent] = useState(0);
  useEffect(() => {
    if (!session?.accessToken) return;
    discountsApi
      .getMyTable()
      .then((result) => setDiscountPercent(result?.percent ?? 0))
      .catch(() => setDiscountPercent(0));
  }, [session?.accessToken, session?.tableSessionId]);

  // Mutfak sipariş durumunu güncellediğinde bildirim gelir; sunucu QR token'ındaki
  // role bakıp bağlantıyı yalnızca BU masanın grubuna alır.
  useOrderRealtime({
    enabled: Boolean(session?.accessToken),
    onChange: loadOrders,
    getAccessToken: () => getCustomerSession()?.accessToken ?? '',
    onRefundChange: () => showNotice(tx('İade talebinizin durumu güncellendi.')),
    // Ör. "Siparişiniz hazır: Lahmacun hazırlandı, birazdan masanıza gelecek."
    onNotification: (notice) => {
      if (notice?.tag === 'session-ended') endCustomerSession(session);
      else if (notice?.title) showNotice(notice.body ? `${notice.title}: ${notice.body}` : notice.title);
    },
  });

  const menuById = useMemo(() => new Map(menuItems.map((item) => [item.id, item])), [menuItems]);
  const [liveResult, setLiveResult] = useState(null);
  const sessionKey = session?.tableSessionId;
  const showLive = Boolean(sessionKey && orders.length && (screen === 'orders' || screen === 'bill'));
  const live = showLive && liveResult?.sessionKey === sessionKey ? liveResult.data : null;
  useEffect(() => {
    if (!showLive) {
      const reset = setTimeout(() => setLiveResult(null), 0);
      return () => clearTimeout(reset);
    }
    let cancelled = false;
    let timer;
    const check = async () => {
      try {
        const data = await customerApi.get('/smart/live');
        if (!cancelled) {
          setLiveResult({ sessionKey, data });
          if (data) timer = setTimeout(check, 60000);
        }
      } catch {
        if (!cancelled) setLiveResult(null);
      }
    };
    check();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [sessionKey, showLive, orders]);

  const cartCount = cart.reduce((sum, line) => sum + line.qty, 0);
  // Sunucuyla aynı: indirim her bir ürünün (ekstralar dahil) birim fiyatına uygulanır.
  const cartTotal = cart.reduce((sum, line) => sum + applyDiscount(line.basePrice + line.extrasPrice, discountPercent) * line.qty, 0);

  const go = (next) => {
    setAccountOpen(false);
    setScreen(next);
  };

  const openProduct = (menuItem, editing = null) => {
    if (isSoldOut(menuItem)) return;
    setProduct({ menuItem, editing });
  };

  const saveProduct = ({ menuItem, extras, qty, editing }) => {
    const extraList = extrasOf(menuItem).filter((extra) => extras.includes(extra.name));
    const key = lineKey(menuItem.id, extras);
    const nextLine = {
      key,
      menuItemId: menuItem.id,
      name: menuItem.name,
      basePrice: menuItem.price,
      extras: extraList.map((extra) => extra.name),
      extrasPrice: extraList.reduce((sum, extra) => sum + extra.price, 0),
      qty,
    };
    setCart((prev) => {
      const without = editing ? prev.filter((line) => line.key !== editing.key) : prev;
      const existing = without.find((line) => line.key === key);
      if (existing) {
        return without.map((line) => (line.key === key ? { ...line, qty: editing ? qty : line.qty + qty } : line));
      }
      return [...without, nextLine];
    });
    setProduct(null);
    if (!editing) showNotice(tx('{name} sepete eklendi.', { name: lang === 'en' && menuItem.nameEn ? menuItem.nameEn : menuItem.name }));
  };

  const changeQty = (key, delta) => {
    setCart((prev) =>
      prev.map((line) => (line.key === key ? { ...line, qty: line.qty + delta } : line)).filter((line) => line.qty > 0),
    );
  };

  /** "Tekrar Ver": önceki siparişin satıştaki ürünlerini aynı seçimlerle sepete koyar. */
  const repeatOrder = (order) => {
    let added = 0;
    setCart((prev) => {
      let next = [...prev];
      for (const item of order.items ?? []) {
        const menuItem = menuById.get(item.menuItemId);
        if (!menuItem || isSoldOut(menuItem)) continue;
        const allowed = new Set(extrasOf(menuItem).map((extra) => extra.name));
        const extras = (item.extras ?? []).filter((name) => allowed.has(name));
        const extraList = extrasOf(menuItem).filter((extra) => extras.includes(extra.name));
        const key = lineKey(menuItem.id, extras);
        added += 1;
        const existing = next.find((line) => line.key === key);
        next = existing
          ? next.map((line) => (line.key === key ? { ...line, qty: line.qty + 1 } : line))
          : [
              ...next,
              {
                key,
                menuItemId: menuItem.id,
                name: menuItem.name,
                basePrice: menuItem.price,
                extras,
                extrasPrice: extraList.reduce((sum, extra) => sum + extra.price, 0),
                qty: 1,
              },
            ];
      }
      return next;
    });
    go('cart');
    setTimeout(() => {
      if (added === 0) showNotice(tx('Bu siparişteki ürünler şu anda satışta değil.'));
    }, 0);
  };

  const callWaiter = async (reason = WaiterCallReason.Service) => {
    setAccountOpen(false);
    try {
      await customerWaiterApi.call(reason);
      showNotice(reason === WaiterCallReason.Bill ? tx('Hesap için garsonunuz çağrıldı.') : tx('Garsonunuz çağrıldı, birazdan masanızda.'));
    } catch (err) {
      showNotice(err.status === 429 ? tx('Garsonunuz zaten çağrıldı, lütfen biraz bekleyin.') : err.message ?? tx('Garson çağrılamadı.'));
    }
  };

  if (isLoading) {
    return (
      <Shell>
        <div className="grid h-full place-items-center p-8 text-center text-white">
          <div>
            <img src={LOGO} alt="Şükran App" className="mx-auto h-14 w-14 animate-pulse rounded-2xl border border-th-accent/60" />
            <p className="mt-4 text-sm text-neutral-300">{tx('Masa oturumunuz doğrulanıyor...')}</p>
          </div>
        </div>
      </Shell>
    );
  }

  if (error) {
    return (
      <Shell>
        <div className="grid h-full place-items-center p-8 text-center text-white">
          <div>
            <span className="material-symbols-outlined text-5xl text-th-accent">qr_code_scanner</span>
            <p className="mt-3 text-sm leading-relaxed text-neutral-200">{error}</p>
          </div>
        </div>
      </Shell>
    );
  }

  const header = (title, subtitle, back = 'menu') => (
    <ScreenHeader title={title} subtitle={subtitle ?? tx('Masa {n}', { n: tableNo })} onBack={() => go(back)} />
  );

  return (
    <MenuLangContext.Provider value={langValue}>
    <Shell>
      {notice && (
        <p role="status" className="absolute inset-x-3 top-2 z-[60] rounded-xl bg-th-accent-light px-4 py-2 text-sm font-medium text-black shadow-lg">
          {notice}
        </p>
      )}

      {screen === 'menu' && (
        <MenuScreen
          restaurant={restaurant}
          tableNo={tableNo}
          categories={categories}
          menuItems={menuItems}
          cart={cart}
          cartCount={cartCount}
          cartTotal={cartTotal}
          discountPercent={discountPercent}
          activeOrderCount={orders.length}
          accountOpen={accountOpen}
          onToggleAccount={() => setAccountOpen((open) => !open)}
          onNavigate={go}
          onCallWaiter={() => callWaiter(WaiterCallReason.Service)}
          onOpenProduct={openProduct}
          onChangeQty={changeQty}
        />
      )}

      {screen === 'cart' && (
        <CartScreen
          header={header(tx('Sipariş Sepetiniz'), tx('Masa {n} • {c} ürün', { n: tableNo, c: cartCount }))}
          cart={cart}
          total={cartTotal}
          discountPercent={discountPercent}
          menuById={menuById}
          tableNo={tableNo}
          session={session}
          restaurantId={restaurantId}
          onChangeQty={changeQty}
          onEdit={(line) => {
            const menuItem = menuById.get(line.menuItemId);
            if (menuItem) openProduct(menuItem, line);
          }}
          onClear={() => setCart([])}
          onOrdered={() => {
            setCart([]);
            loadOrders();
            go('orders');
            showNotice(tx('Siparişiniz mutfağa iletildi.'));
          }}
        />
      )}

      {screen === 'orders' && (
        <OrdersScreen
          header={header(tx('Siparişlerim'))}
          orders={orders}
          loaded={ordersLoaded}
          live={live}
          onMenu={() => go('menu')}
          onWaiter={() => callWaiter()}
          tableNo={tableNo}
          onRepeat={repeatOrder}
          onBill={() => go('bill')}
          sessionKey={session?.tableSessionId ?? ''}
        />
      )}

      {screen === 'bill' && (
        <BillScreen
          header={header(tx('Hesap ve Ödeme'))}
          session={session}
          restaurantId={restaurantId}
          tableNo={tableNo}
          orders={orders}
          ordersLoaded={ordersLoaded}
          paymentReturn={paymentReturn}
          onCallWaiter={() => callWaiter(WaiterCallReason.Bill)}
          onMenu={live ? () => go('menu') : null}
          onPaid={loadOrders}
        />
      )}

      {screen === 'review' && <ReviewScreen header={header(tx('Deneyimi Puanla'))} restaurantId={restaurantId} showNotice={showNotice} />}

      {screen === 'support' && (
        <SupportScreen
          header={header(tx('Destek ve İade'))}
          onCallWaiter={() => callWaiter(WaiterCallReason.Service)}
          showNotice={showNotice}
        />
      )}

      {product && (
        <ProductSheet
          menuItem={product.menuItem}
          editing={product.editing}
          discountPercent={discountPercent}
          onClose={() => setProduct(null)}
          onSave={saveProduct}
        />
      )}
    </Shell>
    </MenuLangContext.Provider>
  );
}

// --- Ortak parçalar -----------------------------------------------------------

function Shell({ children }) {
  return (
    <main className="relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-[#0f1412] font-['Inter',sans-serif]">
      <style>{'.hide-scrollbar{scrollbar-width:none}.hide-scrollbar::-webkit-scrollbar{display:none}'}</style>
      {children}
    </main>
  );
}

function ScreenHeader({ title, subtitle, onBack, right = null }) {
  const { tx } = useMenuLang();
  return (
    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-800 bg-th-ink px-4 py-3 text-white">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={tx('Menüye dön')}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-800 text-neutral-300"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-['Montserrat',sans-serif] text-sm font-bold text-white">{title}</h1>
          {subtitle && <p className="text-[11px] text-th-accent">{subtitle}</p>}
        </div>
      </div>
      {right}
    </header>
  );
}

function ProductImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-[#F1F3F2] text-[#B8BDB9] ${className}`}>
        <span className="material-symbols-outlined text-3xl">restaurant</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}

function QtyControl({ value, onMinus, onPlus, size = 'sm' }) {
  const { tx } = useMenuLang();
  const box = size === 'lg' ? 'h-11 px-1' : 'h-7';
  const btn = size === 'lg' ? 'w-9 text-base' : 'w-7 text-sm';
  return (
    <div className={`flex items-center overflow-hidden rounded-lg border border-th-line bg-neutral-50 ${box}`}>
      <button type="button" onClick={onMinus} aria-label={tx('Azalt')} className={`flex h-full items-center justify-center font-bold text-neutral-600 ${btn}`}>
        −
      </button>
      <span className="w-7 text-center font-['Montserrat',sans-serif] text-xs font-extrabold text-th-text">{value}</span>
      <button
        type="button"
        onClick={onPlus}
        aria-label={tx('Artır')}
        className={`flex h-full items-center justify-center bg-th-ink font-bold text-th-accent ${btn}`}
      >
        +
      </button>
    </div>
  );
}

function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-th-accent font-['Montserrat',sans-serif] text-sm font-extrabold text-th-ink shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

function Card({ children, className = '' }) {
  return <div className={`rounded-2xl border border-th-line bg-white p-3 shadow-sm ${className}`}>{children}</div>;
}

function ErrorText({ children }) {
  if (!children) return null;
  return <p className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">{children}</p>;
}

// --- Menü ---------------------------------------------------------------------

function MenuScreen({
  restaurant,
  tableNo,
  categories,
  menuItems,
  cart,
  cartCount,
  cartTotal,
  discountPercent,
  activeOrderCount,
  accountOpen,
  onToggleAccount,
  onNavigate,
  onCallWaiter,
  onOpenProduct,
  onChangeQty,
}) {
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState('');
  const { lang, setLang, t, tx, categoryName } = useMenuLang();

  // Kategori sırası işletmenin tanımladığı sıradır; tanımsız kategorideki ürünler sona eklenir.
  const categoryList = useMemo(() => {
    const used = new Set(menuItems.map((item) => item.category || 'Diğer'));
    const list = categories.filter((c) => used.has(c.name)).map((c) => ({ name: c.name, nameEn: c.nameEn, description: c.description, imageUrl: c.imageUrl }));
    for (const name of used) {
      if (!list.some((c) => c.name === name)) list.push({ name, description: '', imageUrl: '' });
    }
    return list.map((c) => ({
      ...c,
      imageUrl: c.imageUrl || menuItems.find((item) => (item.category || 'Diğer') === c.name && item.imageUrl)?.imageUrl || '',
    }));
  }, [categories, menuItems]);

  const visible = useMemo(() => {
    const q = lower(query.trim());
    return menuItems.filter((item) => {
      if (category !== ALL && (item.category || 'Diğer') !== category) return false;
      if (!q) return true;
      return (
        lower(item.name).includes(q) ||
        lower(item.nameEn ?? '').includes(q) ||
        (item.ingredients ?? []).some((ingredient) => lower(ingredient).includes(q))
      );
    });
  }, [menuItems, category, query]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const c of categoryList) map.set(c.name, []);
    for (const item of visible) map.get(item.category || 'Diğer')?.push(item);
    return [...map.entries()].filter(([, items]) => items.length > 0);
  }, [categoryList, visible]);

  const qtyInCart = (menuItemId) => cart.filter((line) => line.menuItemId === menuItemId).reduce((sum, line) => sum + line.qty, 0);
  const plainLine = (menuItemId) => cart.find((line) => line.menuItemId === menuItemId && line.extras.length === 0);

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-th-bg">
      <div className="z-10 shrink-0 border-b border-neutral-800 bg-th-ink px-4 py-3 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-th-accent/60 shadow">
              <img alt="Şükran App" className="h-full w-full object-cover" src={LOGO} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-['Montserrat',sans-serif] text-sm font-bold leading-tight tracking-tight text-white">
                {restaurant?.name ?? t.digitalMenu}
              </h1>
              <div className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-xs text-neutral-400">
                <span className="flex shrink-0 items-center gap-0.5 font-semibold text-th-accent-light">
                  <span className="material-symbols-outlined text-xs text-th-accent">table_restaurant</span>
                  {t.table(tableNo)}
                </span>
                <span className="shrink-0">•</span>
                <span className="truncate">{t.digitalMenu}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'tr' : 'en')}
              aria-label={`${t.language}: ${lang === 'en' ? 'English' : 'Türkçe'}`}
              className="flex h-10 items-center rounded-xl border border-th-accent/50 bg-neutral-900 px-2 text-[11px] font-bold text-th-accent transition-transform active:scale-95"
            >
              {lang === 'en' ? 'TR' : 'EN'}
            </button>
            <button
              type="button"
              onClick={onCallWaiter}
              className="flex h-10 items-center gap-1 rounded-xl border border-th-accent/50 bg-neutral-900 px-2.5 text-[11px] font-bold text-th-accent transition-transform active:scale-95"
            >
              <span className="material-symbols-outlined text-lg">room_service</span>
              {t.waiter}
            </button>
            <button
              type="button"
              onClick={onToggleAccount}
              aria-expanded={accountOpen}
              aria-label={t.tableMenu}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-th-accent/50 bg-neutral-900 text-th-accent transition-transform active:scale-95"
            >
              <span className="material-symbols-outlined text-xl">menu</span>
              {activeOrderCount > 0 && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full border border-black bg-emerald-500" />
              )}
            </button>
          </div>
        </div>
      </div>

      {accountOpen && (
        <nav className="absolute right-3 top-16 z-50 grid w-56 gap-1 rounded-xl border border-th-accent bg-neutral-900 p-2 text-sm text-white shadow-2xl">
          {ACCOUNT_MENU.map(([id, title, icon]) => (
            <button key={id} type="button" onClick={() => onNavigate(id)} className="flex items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-neutral-800">
              <span className="material-symbols-outlined text-base text-th-accent">{icon}</span>
              {tx(title)}
              {id === 'orders' && activeOrderCount > 0 && (
                <span className="ml-auto rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold">{activeOrderCount}</span>
              )}
            </button>
          ))}
        </nav>
      )}

      <div className="hide-scrollbar flex-1 overflow-y-auto pb-24">
        <div className="border-b border-th-line/60 bg-white p-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-lg text-th-muted">search</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.search}
              className="w-full rounded-xl border border-th-line bg-th-bg py-2 pl-9 pr-4 text-sm text-th-text placeholder:text-th-muted/70 focus:border-th-accent focus:outline-none"
            />
          </div>
        </div>

        {discountPercent > 0 && (
          <div className="mx-3 mt-3 flex items-center gap-3 rounded-xl bg-th-brand px-3 py-2.5 text-white shadow-sm">
            <span className="material-symbols-outlined text-2xl text-th-accent">sell</span>
            <div>
              <p className="font-['Montserrat',sans-serif] text-sm font-extrabold">{t.discountTitle(discountPercent)}</p>
              <p className="text-[11px] text-white/80">{t.discountText}</p>
            </div>
          </div>
        )}

        {categoryList.length > 1 && (
          <div className="border-b border-th-line/40 bg-white px-3 py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-['Montserrat',sans-serif] text-[11px] font-bold uppercase tracking-wider text-th-muted">{t.categories}</span>
              <span className="text-[11px] font-medium text-th-accent">{t.categoryCount(categoryList.length)}</span>
            </div>
            <div className="hide-scrollbar flex gap-2.5 overflow-x-auto pb-1">
              <CategoryChip label={t.all} icon="apps" active={category === ALL} onClick={() => setCategory(ALL)} />
              {categoryList.map((c) => (
                <CategoryChip key={c.name} label={c.name === 'Diğer' ? t.other : categoryName(c)} imageUrl={c.imageUrl} active={category === c.name} onClick={() => setCategory(c.name)} />
              ))}
            </div>
          </div>
        )}

        {menuItems.length === 0 ? (
          <p className="p-6 text-center text-sm text-th-muted">{t.emptyMenu}</p>
        ) : grouped.length === 0 ? (
          <p className="p-6 text-center text-sm text-th-muted">{t.noResults}</p>
        ) : (
          grouped.map(([name, items]) => {
            const meta = categoryList.find((c) => c.name === name);
            const description = lang === 'en' ? '' : meta?.description;
            const heading = name === 'Diğer' ? t.other : categoryName(meta ?? { name });
            return (
              <section key={name}>
                <div className="px-4 pb-2 pt-4">
                  <h2 className="font-['Montserrat',sans-serif] text-base font-bold text-th-text">{heading}</h2>
                  {description && <p className="text-[11px] leading-snug text-th-muted">{description}</p>}
                </div>
                <div className="space-y-3 px-3">
                  {items.map((item) => (
                    <ProductCard
                      key={item.id}
                      item={item}
                      qty={qtyInCart(item.id)}
                      plainLine={plainLine(item.id)}
                      discountPercent={discountPercent}
                      onOpen={() => onOpenProduct(item)}
                      onChangeQty={onChangeQty}
                    />
                  ))}
                </div>
              </section>
            );
          })
        )}

        <div className="mx-3 mt-4 flex items-start gap-2 rounded-xl border border-th-brand-dark/20 bg-th-brand-dark/10 p-3 text-[11px] text-th-brand">
          <span className="material-symbols-outlined shrink-0 text-base">info</span>
          <p>{t.allergyNote}</p>
        </div>

        <footer className="mb-4 mt-8 px-4 text-center">
          <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-neutral-500">
            <span>Powered by</span>
            <span className="flex items-center gap-1 font-['Montserrat',sans-serif] font-bold text-th-brand">
              <img alt="" className="inline h-3.5 w-3.5 rounded-sm" src={LOGO} />
              Şükran App
            </span>
          </div>
          <nav aria-label="Hukuki bağlantılar" className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-th-muted">
            {LEGAL_LINKS.map(([href, label]) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="py-1 hover:underline">
                {tx(label)}
              </a>
            ))}
          </nav>
        </footer>
      </div>

      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('cart')}
          className="absolute inset-x-3 bottom-3 z-30 flex items-center justify-between rounded-2xl border border-th-accent bg-th-ink p-3 text-white shadow-2xl"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-th-accent font-['Montserrat',sans-serif] text-xs font-bold text-th-ink">
              {cartCount}
            </div>
            <div className="text-left">
              <p className="flex items-center gap-1 text-xs font-bold text-white">
                {t.viewCart} <span className="material-symbols-outlined text-xs text-th-accent">arrow_forward</span>
              </p>
              <p className="text-[10px] text-th-accent-light">{t.preparedFor(tableNo)}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="block text-[10px] uppercase tracking-wider text-neutral-400">{t.total}</span>
            <span className="font-['Montserrat',sans-serif] text-sm font-extrabold text-white">{formatKurus(cartTotal)}</span>
          </div>
        </button>
      )}
    </div>
  );
}

function CategoryChip({ label, imageUrl, icon = 'restaurant', active, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-[74px] shrink-0 flex-col items-center ${active ? '' : 'opacity-70 hover:opacity-100'}`}>
      <div
        className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl shadow-sm ${
          active ? 'border-2 border-th-accent bg-th-ink p-0.5' : 'border border-th-line bg-white'
        }`}
      >
        {imageUrl ? (
          <ProductImage src={imageUrl} alt="" className="h-full w-full rounded-xl" />
        ) : (
          <span className={`material-symbols-outlined text-2xl ${active ? 'text-th-accent' : 'text-th-muted'}`}>{icon}</span>
        )}
      </div>
      <span
        className={`mt-1 line-clamp-2 text-center text-[11px] leading-tight ${
          active ? "font-['Montserrat',sans-serif] font-bold text-th-ink" : 'font-medium text-th-muted'
        }`}
      >
        {label}
      </span>
      {active && <span className="mt-0.5 h-0.5 w-4 rounded-full bg-th-accent" />}
    </button>
  );
}

function StockBadge({ item }) {
  const { t } = useMenuLang();
  if (isSoldOut(item)) return null;
  if (item.stockQuantity !== null && item.stockQuantity !== undefined && item.stockQuantity <= LOW_STOCK) {
    return <span className="ml-1.5 inline-flex items-center text-[10px] font-medium text-amber-700">{t.lastItems(item.stockQuantity)}</span>;
  }
  return (
    <span className="ml-1.5 inline-flex items-center text-[10px] font-medium text-emerald-700">
      <span className="mr-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
      {t.inStock}
    </span>
  );
}

function ProductCard({ item, qty, plainLine, discountPercent = 0, onOpen, onChangeQty }) {
  const { t, name: itemName, recipe: itemRecipe, lang } = useMenuLang();
  const soldOut = isSoldOut(item);
  const extraNames = extrasOf(item).map((extra) => extra.name);
  const hasExtras = extraNames.length > 0;
  // Ücretli ek malzemeler içindekiler değildir; detayda ayrıca seçilir.
  // İngilizce görünümde işletmenin İngilizce açıklaması varsa o, yoksa içindekiler listesi gösterilir.
  const description =
    (lang === 'en' && item.recipeEn ? itemRecipe(item) : '') ||
    (item.ingredients ?? []).filter((name) => !extraNames.includes(name)).join(', ');

  return (
    <div
      className={`relative flex gap-3 overflow-hidden rounded-2xl p-3 shadow-sm ${
        soldOut ? 'border border-th-line bg-white/75 opacity-65' : qty > 0 ? 'border-2 border-th-accent/40 bg-white' : 'border border-th-line bg-white'
      }`}
    >
      <button type="button" onClick={onOpen} disabled={soldOut} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-neutral-100" aria-label={t.details(itemName(item))}>
        <ProductImage src={item.imageUrl} alt={itemName(item)} className={`h-full w-full ${soldOut ? 'grayscale' : ''}`} />
        {item.calories ? (
          <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-medium text-white">{item.calories} kcal</span>
        ) : null}
        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <span className="rounded bg-red-800/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">{t.soldOut}</span>
          </div>
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          {item.averagePreparationTime > 0 && !soldOut && (
            <div className="mb-1 flex flex-wrap gap-1">
              <span className="inline-flex items-center gap-0.5 rounded bg-th-brand-dark px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                <span className="material-symbols-outlined text-[10px]">schedule</span>{t.minutes(item.averagePreparationTime)}
              </span>
            </div>
          )}
          <h3
            className={`truncate font-['Montserrat',sans-serif] text-xs font-bold ${soldOut ? 'text-neutral-500 line-through' : 'text-th-text'}`}
          >
            {itemName(item)}
          </h3>
          {description && <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-th-muted">{description}</p>}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-th-line/40 pt-1">
          <div>
            <span className={`font-['Montserrat',sans-serif] text-sm font-extrabold ${soldOut ? 'text-neutral-400' : 'text-th-text'}`}>
              {formatKurus(applyDiscount(item.price, discountPercent))}
            </span>
            {discountPercent > 0 && <span className="ml-1 text-[10px] text-neutral-400 line-through">{formatKurus(item.price)}</span>}
            <StockBadge item={item} />
          </div>
          {soldOut ? (
            <span className="rounded-lg bg-neutral-200 px-2.5 py-1.5 text-[10px] font-semibold text-neutral-500">{t.soldOutNow}</span>
          ) : plainLine && !hasExtras ? (
            <QtyControl value={plainLine.qty} onMinus={() => onChangeQty(plainLine.key, -1)} onPlus={() => onChangeQty(plainLine.key, 1)} />
          ) : (
            <button
              type="button"
              onClick={onOpen}
              className="flex h-7 items-center gap-1 rounded-lg bg-th-accent px-3 text-[11px] font-bold text-th-ink shadow-sm transition-all active:scale-95"
            >
              {qty > 0 ? `${qty} · ${t.add}` : t.add}
              <span className="material-symbols-outlined text-xs">add</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Ürün detayı ---------------------------------------------------------------

function ProductSheet({ menuItem, editing, discountPercent = 0, onClose, onSave }) {
  const { t, name: itemName, recipe: itemRecipe } = useMenuLang();
  const extras = extrasOf(menuItem);
  const [selected, setSelected] = useState(() => editing?.extras ?? []);
  const [qty, setQty] = useState(() => editing?.qty ?? 1);
  const extraTotal = extras.filter((extra) => selected.includes(extra.name)).reduce((sum, extra) => sum + extra.price, 0);
  const maxQty = menuItem.stockQuantity ?? 99;
  const base = (menuItem.ingredients ?? []).filter((name) => !extras.some((extra) => extra.name === name));

  const toggle = (name) => setSelected((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));

  return (
    <div className="absolute inset-0 z-40 flex flex-col">
      <button type="button" aria-label={t.close} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-label={itemName(menuItem)} className="absolute inset-x-0 bottom-0 flex max-h-[92%] flex-col overflow-hidden rounded-t-[32px] border-t border-th-accent/30 bg-white shadow-2xl">
        <div className="flex shrink-0 justify-center py-2">
          <div className="h-1.5 w-12 rounded-full bg-neutral-300" />
        </div>
        <div className="flex shrink-0 items-center justify-between border-b border-th-line/40 px-4 pb-2">
          <span className="font-['Montserrat',sans-serif] text-[11px] font-bold uppercase tracking-wider text-th-accent">{t.productDetail}</span>
          <button type="button" onClick={onClose} aria-label={t.close} className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 hover:text-black">
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
        <div className="hide-scrollbar flex-1 space-y-4 overflow-y-auto p-4 pb-24">
          <div className="relative h-44 w-full overflow-hidden rounded-2xl bg-neutral-100">
            <ProductImage src={menuItem.imageUrl} alt={itemName(menuItem)} className="h-full w-full" />
            <div className="absolute left-2 top-2 flex gap-1">
              {menuItem.calories ? (
                <span className="rounded bg-th-brand-dark px-2 py-0.5 text-[10px] font-bold text-emerald-300 shadow">{menuItem.calories} kcal</span>
              ) : null}
              {menuItem.averagePreparationTime > 0 && (
                <span className="rounded bg-th-ink px-2 py-0.5 text-[10px] font-bold text-th-accent-light shadow">{t.minutes(menuItem.averagePreparationTime)}</span>
              )}
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-['Montserrat',sans-serif] text-base font-extrabold text-th-text">{itemName(menuItem)}</h2>
              <span className="shrink-0 text-right font-['Montserrat',sans-serif] text-lg font-extrabold text-th-brand">
                {formatKurus(applyDiscount(menuItem.price, discountPercent))}
                {discountPercent > 0 && <span className="ml-1.5 text-xs font-semibold text-neutral-400 line-through">{formatKurus(menuItem.price)}</span>}
              </span>
            </div>
            {base.length > 0 && <p className="mt-1 text-xs leading-relaxed text-th-muted">{t.ingredients}: {base.join(', ')}</p>}
            {itemRecipe(menuItem) && <p className="mt-1 text-xs leading-relaxed text-th-muted">{itemRecipe(menuItem)}</p>}
          </div>

          {extras.length > 0 && (
            <div className="rounded-2xl border border-th-line bg-th-bg p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-['Montserrat',sans-serif] text-xs font-bold text-th-text">{t.extras}</span>
                <span className="text-[10px] font-medium text-th-muted">{t.optional}</span>
              </div>
              <div className="space-y-1.5 text-xs">
                {extras.map((extra) => {
                  const checked = selected.includes(extra.name);
                  return (
                    <label
                      key={extra.name}
                      className={`flex cursor-pointer items-center justify-between rounded-xl bg-white p-2.5 ${
                        checked ? 'border-2 border-th-accent/50' : 'border border-th-line'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input type="checkbox" checked={checked} onChange={() => toggle(extra.name)} className="h-4 w-4 rounded accent-th-accent" />
                        <span className={checked ? 'font-semibold text-th-text' : ''}>{extra.name}</span>
                      </span>
                      <span className={checked ? 'font-bold text-th-ink' : 'font-medium text-neutral-600'}>
                        {extra.price > 0 ? `+${formatKurus(extra.price)}` : t.free}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-th-line bg-white p-3 shadow-lg">
          <QtyControl size="lg" value={qty} onMinus={() => setQty((q) => Math.max(1, q - 1))} onPlus={() => setQty((q) => Math.min(maxQty, q + 1))} />
          <button
            type="button"
            onClick={() => onSave({ menuItem, extras: selected, qty, editing })}
            className="flex h-11 flex-1 items-center justify-between rounded-xl bg-th-accent px-4 font-['Montserrat',sans-serif] text-xs font-extrabold text-th-ink shadow-md transition-transform active:scale-[0.98]"
          >
            <span>{editing ? t.update : t.addToCart}</span>
            <span>{formatKurus(applyDiscount(menuItem.price + extraTotal, discountPercent) * qty)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Sepet ----------------------------------------------------------------------

function CartScreen({ header, cart, total, discountPercent = 0, menuById, tableNo, session, restaurantId, onChangeQty, onEdit, onClear, onOrdered }) {
  const { tx } = useMenuLang();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  // Hesabı bölüşürken masadakiler kimin ne sipariş ettiğini bu adla görür (isteğe bağlı).
  const [guestName, setGuestName] = useState(() => readGuest(session?.tableSessionId).name);
  const baseTotal = cart.reduce((sum, line) => sum + line.basePrice * line.qty, 0);
  const listTotal = cart.reduce((sum, line) => sum + (line.basePrice + line.extrasPrice) * line.qty, 0);

  const submit = async () => {
    if (cart.length === 0) return;
    setIsSubmitting(true);
    setError('');
    try {
      // Ad ve fiyat sunucuda ürün kaydından hesaplanır; istemci yalnızca ürün ve ek malzeme seçimini gönderir.
      const items = cart.flatMap((line) =>
        Array.from({ length: line.qty }, () => ({ menuItemId: line.menuItemId, extras: line.extras, orderedBy: guestName.trim() || 'Misafir' })),
      );
      saveGuestName(session.tableSessionId, guestName.trim());
      const orderId = await customerOrdersApi.create({
        restaurantId,
        tableNo: Number(tableNo),
        tableSessionId: session.tableSessionId,
        qrToken: session.qrToken,
        items,
      });
      rememberOrder(session.tableSessionId, typeof orderId === 'string' ? orderId : orderId?.id);
      onOrdered();
    } catch (err) {
      setError(err.message ?? tx('Sipariş gönderilemedi.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-th-bg">
      {header}
      {cart.length === 0 ? (
        <div className="grid flex-1 place-items-center p-8 text-center">
          <div>
            <span className="material-symbols-outlined text-5xl text-th-accent">shopping_bag</span>
            <p className="mt-2 text-sm text-th-muted">{tx('Sepetiniz boş. Menüden ürün ekleyin.')}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="hide-scrollbar flex-1 space-y-3 overflow-y-auto p-3 pb-36">
            <div className="flex justify-end">
              <button type="button" onClick={onClear} className="text-[11px] text-red-500 hover:underline">
                {tx('Sepeti Temizle')}
              </button>
            </div>
            {cart.map((line) => {
              const menuItem = menuById.get(line.menuItemId);
              const editable = menuItem && extrasOf(menuItem).length > 0;
              return (
                <Card key={line.key}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-['Montserrat',sans-serif] text-xs font-bold text-th-text">{line.name}</h3>
                      {line.extras.length > 0 && (
                        <p className="text-[10px] font-medium text-th-brand">+ {line.extras.join(', ')} (+{formatKurus(line.extrasPrice)})</p>
                      )}
                      <p className="mt-0.5 text-[10px] text-neutral-400">{tx('Adet fiyatı: {v}', { v: formatKurus(line.basePrice + line.extrasPrice) })}</p>
                    </div>
                    <span className="shrink-0 font-['Montserrat',sans-serif] text-xs font-extrabold text-th-text">
                      {formatKurus((line.basePrice + line.extrasPrice) * line.qty)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-th-line/40 pt-2">
                    {editable ? (
                      <button type="button" onClick={() => onEdit(line)} className="flex items-center gap-0.5 text-[10px] font-bold text-[#B8941F] hover:underline">
                        <span className="material-symbols-outlined text-xs">edit</span> {tx('Düzenle')}
                      </button>
                    ) : (
                      <span />
                    )}
                    <QtyControl value={line.qty} onMinus={() => onChangeQty(line.key, -1)} onPlus={() => onChangeQty(line.key, 1)} />
                  </div>
                </Card>
              );
            })}

            <div className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[10px] text-amber-800">
              <span className="material-symbols-outlined shrink-0 text-xs text-amber-600">warning</span>
              <p>{tx('Alerjiniz veya özel bir isteğiniz varsa sipariş vermeden önce lütfen personele bildirin.')}</p>
            </div>

            <Card className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[11px] text-th-muted">
                <span>{tx('Ara Toplam (Ürünler)')}</span>
                <span>{formatKurus(baseTotal)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-th-muted">
                <span>{tx('Ekstra Seçenekler')}</span>
                <span>{formatKurus(listTotal - baseTotal)}</span>
              </div>
              {discountPercent > 0 && (
                <div className="flex justify-between text-[11px] font-semibold text-th-brand">
                  <span>{tx('Sakin saat indirimi (%{p})', { p: discountPercent })}</span>
                  <span>-{formatKurus(listTotal - total)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-th-line pt-2 font-['Montserrat',sans-serif] text-sm font-extrabold text-th-text">
                <span>{tx('Genel Toplam')}</span>
                <span className="text-base text-th-brand">{formatKurus(total)}</span>
              </div>
            </Card>
            <Card>
              <label className="block text-xs font-semibold text-th-text">
                {tx('Adınız (isteğe bağlı)')}
                <input
                  type="text"
                  value={guestName}
                  maxLength={60}
                  autoComplete="given-name"
                  onChange={(event) => setGuestName(event.target.value)}
                  placeholder={tx('Ör. Ayşe')}
                  className="mt-1 w-full rounded-xl border border-th-line bg-th-bg px-3 py-2 text-sm text-th-text focus:border-th-accent focus:outline-none"
                />
              </label>
              <p className="mt-1 text-[10px] leading-relaxed text-th-muted">
                {tx('Masadaki arkadaşlarınız hesabı bölüşürken siparişlerinizi bu adla görür. Kendi siparişlerinizi bu telefondan tek dokunuşla ödeyebilirsiniz.')}
              </p>
            </Card>
            <ErrorText>{error}</ErrorText>
          </div>
          <div className="absolute inset-x-0 bottom-0 z-30 border-t border-th-line bg-white p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-neutral-500">
                {tx('Hedef:')} <strong className="text-th-text">{tx('Masa {n}', { n: tableNo })}</strong>
              </span>
              <span className="font-['Montserrat',sans-serif] text-xs font-bold text-th-brand">{tx('Toplam: {v}', { v: formatKurus(total) })}</span>
            </div>
            <PrimaryButton onClick={submit} disabled={isSubmitting}>
              <span className="material-symbols-outlined text-lg">check_circle</span>
              {isSubmitting ? tx('Gönderiliyor...') : tx('Siparişi Onayla ve Gönder')}
            </PrimaryButton>
          </div>
        </>
      )}
    </div>
  );
}

// --- Siparişlerim / canlı takip ------------------------------------------------

const TRACK_STEPS = [
  { label: 'Sipariş Alındı', reached: () => true },
  { label: 'Mutfakta Hazırlanıyor', reached: (stage) => stage >= OrderItemStatus.Kitchen },
  { label: 'Servise Hazır', reached: (stage) => stage >= OrderItemStatus.Ready },
  { label: 'Masaya Teslim Edildi', reached: (stage) => stage >= OrderItemStatus.Delivered },
];

function OrdersScreen({ header, orders, loaded, onRepeat, onBill, sessionKey, live, tableNo, onWaiter, onMenu }) {
  const { tx } = useMenuLang();
  const sorted = useMemo(() => [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [orders]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-th-bg">
      {header}
      <div className="hide-scrollbar flex-1 space-y-3 overflow-y-auto p-3 pb-8">
        {loaded && live && sorted.length > 0 && (
          <Suspense fallback={null}>
            <Live {...{live, tableNo, onWaiter, onMenu, onBill, sessionKey, orders}} />
          </Suspense>
        )}
        {!loaded ? (
          <p className="p-6 text-center text-sm text-th-muted">{tx('Yükleniyor...')}</p>
        ) : sorted.length === 0 ? (
          <p className="p-6 text-center text-sm text-th-muted">{tx('Bu masada aktif siparişiniz yok.')}</p>
        ) : (
          sorted.map((order) => {
            const stage = orderStage(order);
            const time = new Date(order.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            return (
              <Card key={order.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-['Montserrat',sans-serif] text-xs font-bold text-th-text">{tx('Sipariş #{id}', { id: order.id.slice(-6).toUpperCase() })}</p>
                    <p className="text-[10px] text-th-muted">
                      {time}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      stage >= OrderItemStatus.Delivered
                        ? 'bg-emerald-100 text-emerald-800'
                        : stage >= OrderItemStatus.Ready
                          ? 'bg-th-accent-light text-black'
                          : 'bg-th-ink text-th-accent-light'
                    }`}
                  >
                    {tx(ORDER_ITEM_STATUS_LABEL[stage])}
                  </span>
                </div>

                {live && <ol className="grid grid-cols-4 gap-1">
                  {TRACK_STEPS.map((step) => {
                    const reached = step.reached(stage);
                    return (
                      <li key={step.label} className="text-center">
                        <div className={`mx-auto h-1.5 rounded-full ${reached ? 'bg-th-accent' : 'bg-neutral-200'}`} />
                        <span className={`mt-1 block text-[9px] leading-tight ${reached ? 'font-bold text-th-text' : 'text-neutral-400'}`}>{tx(step.label)}</span>
                      </li>
                    );
                  })}
                </ol>}

                <ul className="space-y-1 border-t border-th-line/50 pt-2">
                  {(order.items ?? []).map((item) => (
                    <li key={item.orderItemId} className="flex items-start justify-between gap-2 text-[11px]">
                      <span className="min-w-0 text-th-text">
                        {item.name}
                        {item.extras?.length > 0 && <span className="block text-[10px] text-th-brand">+ {item.extras.join(', ')}</span>}
                      </span>
                      <span className="shrink-0 text-[10px] text-th-muted">{tx(item.status === 4 && live?.picked.includes(item.orderItemId) ? 'Garson getiriyor' : ORDER_ITEM_STATUS_LABEL[item.status])}</span>
                      <span className="w-16 shrink-0 text-right font-semibold">{formatKurus(item.price)}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between border-t border-th-line/50 pt-2">
                  <span className="text-xs font-bold">{tx('Toplam: {v}', { v: formatKurus(order.totalAmount) })}</span>
                  <button type="button" onClick={() => onRepeat(order)} className="flex items-center gap-1 rounded-lg bg-neutral-100 px-2.5 py-1.5 text-[11px] font-bold text-th-text">
                    <span className="material-symbols-outlined text-sm">repeat</span>
                    {tx('Tekrar Ver')}
                  </button>
                </div>
              </Card>
            );
          })
        )}
        {sorted.length > 0 && (
          <PrimaryButton onClick={onBill}>
            <span className="material-symbols-outlined text-lg">payments</span>
            {tx('Hesabı Gör ve Öde')}
          </PrimaryButton>
        )}
      </div>
    </div>
  );
}

// --- Hesap ve ödeme ---------------------------------------------------------------

function BillScreen({ header, session, restaurantId, tableNo, orders, ordersLoaded, paymentReturn, onCallWaiter, onPaid, onMenu }) {
  const { tx } = useMenuLang();
  const [bill, setBill] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [paid, setPaid] = useState(false);
  // Ödeme sağlayıcısı (PayTR) her tahsilatta bu dört bilgiyi zorunlu tutar.
  const [buyer, setBuyer] = useState({ fullName: '', email: '', address: '', phone: '' });
  // null = henüz bilinmiyor; false ise kart ödemesi kapalı, form gösterilmez.
  const [onlinePayment, setOnlinePayment] = useState(null);
  const [checkingPayment, setCheckingPayment] = useState(() => Boolean(paymentReturn));
  const handledReturn = useRef(false);

  // PayTR yönlendirmesinin sonucu kesin değildir; ödeme yalnızca PayTR'nin sunucumuza
  // bildirimiyle onaylanır. Bu yüzden durum sunucudan sorgulanır.
  useEffect(() => {
    if (!paymentReturn || handledReturn.current) return;
    handledReturn.current = true;
    clearPaymentReturnParams();
    waitForCardPayment(customerPaymentsApi.getCardPayment, paymentReturn.merchantOid)
      .then((payment) => {
        if (payment.status === CardPaymentStatus.Succeeded) {
          setPaid(true);
          onPaid?.();
        } else if (payment.status === CardPaymentStatus.Failed) {
          setError(payment.failReason ? tx('Ödeme tamamlanamadı: {r}', { r: payment.failReason }) : tx('Ödeme tamamlanamadı. Kartınızdan çekim yapılmadı.'));
        } else {
          setError(tx('Ödemenin sonucu henüz gelmedi. Birkaç dakika sonra sayfayı yenileyin; çekim yapıldıysa hesabınız kapanmış görünecektir.'));
        }
      })
      .catch((err) => setError(err.message ?? tx('Ödeme sonucu alınamadı.')))
      .finally(() => setCheckingPayment(false));
  }, [paymentReturn, onPaid, tx]);

  useEffect(() => {
    customerPaymentsApi
      .getOnlinePaymentStatus(restaurantId)
      .then((data) => setOnlinePayment(Boolean(data?.enabled)))
      .catch(() => setOnlinePayment(false));
  }, [restaurantId]);

  const allItems = useMemo(() => orders.flatMap((order) => order.items ?? []), [orders]);
  const total = allItems.reduce((sum, item) => sum + item.price, 0);
  const remaining = orders.reduce((sum, order) => sum + (order.remainingAmount ?? 0), 0);
  const tableSessionId = session?.tableSessionId;
  const myIds = useMemo(() => myOrderItemIds(orders, tableSessionId), [orders, tableSessionId]);

  // Bölüşme: tamamı, kendi siparişlerim, ürün seçerek ya da kişi sayısına eşit.
  const [mode, setMode] = useState('all');
  const [selected, setSelected] = useState(() => new Set());
  const [people, setPeople] = useState(2);

  // Masada herkes aynı hesabı görür; başkası ödedikçe kalan tutar burada da güncellenir.
  const billId = bill?.id;
  useEffect(() => {
    if (!billId) return undefined;
    const timer = setInterval(() => {
      customerBillsApi
        .getById(billId)
        .then((fresh) => fresh && setBill(fresh))
        .catch(() => {});
    }, 8000);
    return () => clearInterval(timer);
  }, [billId]);

  const requestBill = async () => {
    if (allItems.length === 0) return;
    setIsProcessing(true);
    setError('');
    try {
      // Masanın açık hesabı varsa aynısı döner (yeni siparişler eklenmiş hâliyle).
      const id = await customerBillsApi.create({
        restaurantId,
        tableNo: Number(tableNo),
        tableSessionId: session.tableSessionId,
        qrToken: session.qrToken,
      });
      const created = await customerBillsApi.getById(id);
      setBill(created ?? { id, items: [], remainingAmount: remaining });
      setSelected(new Set());
    } catch (err) {
      setError(err.message ?? tx('Hesap oluşturulamadı.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const billItems = bill?.items ?? [];
  const processingTotal = billItems.filter((item) => item.paymentStatus === PaymentStatus.Processing).reduce((sum, item) => sum + item.price, 0);
  const payable = bill ? Math.max(0, bill.remainingAmount - processingTotal) : 0;
  const itemModesOk = bill ? itemModesAvailable(bill) : false;
  const mineItems = billItems.filter((item) => isUnpaid(item) && myIds.has(item.sourceOrderItemId));
  const activeMode = !itemModesOk && (mode === 'mine' || mode === 'items') ? 'all' : mode;

  let payItemIds = [];
  let payAmount = payable;
  if (activeMode === 'mine') {
    payItemIds = mineItems.map((item) => item.orderItemId);
    payAmount = mineItems.reduce((sum, item) => sum + item.price, 0);
  } else if (activeMode === 'items') {
    const chosen = billItems.filter((item) => isUnpaid(item) && selected.has(item.orderItemId));
    payItemIds = chosen.map((item) => item.orderItemId);
    payAmount = chosen.reduce((sum, item) => sum + item.price, 0);
  } else if (activeMode === 'equal') {
    payAmount = equalShare(payable, people);
  }

  const toggleItem = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const pay = async () => {
    if (!bill) return;
    if (payAmount < 100) return setError(tx('Ödenecek bir tutar seçin (kartla en az 1,00 TL).'));
    if (buyer.fullName.trim().length < 3) return setError(tx('Ad soyadınızı girin.'));
    // PayTR e-postada Türkçe karakter kabul etmiyor.
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(buyer.email.trim())) {
      return setError(tx('Geçerli bir e-posta adresi girin (Türkçe karakter olmadan).'));
    }
    if (buyer.address.trim().length < 5) return setError(tx('Adresinizi girin.'));
    if (buyer.phone.replace(/\D/g, '').length < 10) return setError(tx('Telefon numaranızı eksiksiz girin.'));

    setIsProcessing(true);
    setError('');
    try {
      // İletişim bilgileri yalnızca PayTR'ye iletilir, saklanmaz. Kart bilgisi ve 3D Secure
      // PayTR'nin kendi sayfasında girilir; uygulamamıza hiç gelmez.
      const started = await customerPaymentsApi.startCardPayment({
        billId: bill.id,
        ...(payItemIds.length > 0 ? { itemIds: payItemIds } : {}),
        ...(activeMode === 'equal' ? { amount: payAmount } : {}),
        email: buyer.email.trim(),
        fullName: buyer.fullName.trim(),
        address: buyer.address.trim(),
        phone: buyer.phone.trim(),
        returnPath: currentReturnPath(),
      });
      window.location.assign(toPaymentUrl(started.paymentPageUrl));
    } catch (err) {
      setError(err.message ?? tx('Ödeme başlatılamadı.'));
      setIsProcessing(false);
      customerBillsApi.getById(bill.id).then((fresh) => fresh && setBill(fresh)).catch(() => {});
    }
  };

  const field = (key, label, type, autoComplete, placeholder) => (
    <label className="block text-xs font-semibold text-th-text">
      {label}
      <input
        type={type}
        autoComplete={autoComplete}
        value={buyer[key]}
        onChange={(event) => setBuyer((prev) => ({ ...prev, [key]: event.target.value }))}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-th-line bg-th-bg px-3 py-2 text-sm text-th-text focus:border-th-accent focus:outline-none"
      />
    </label>
  );

  const itemStatus = (item) => {
    if (item.paymentStatus === PaymentStatus.Paid) return <span className="text-[10px] font-bold text-emerald-700">{tx('Ödendi')}</span>;
    if (item.paymentStatus === PaymentStatus.Processing) return <span className="text-[10px] font-bold text-amber-600">{tx('Ödeniyor')}</span>;
    return null;
  };

  const modeButton = (key, icon, label, disabled = false) => (
    <button
      key={key}
      type="button"
      disabled={disabled}
      onClick={() => {
        setMode(key);
        setError('');
      }}
      className={`flex flex-col items-center gap-0.5 rounded-xl border px-1 py-2 text-[11px] font-bold transition-colors disabled:opacity-40 ${
        activeMode === key ? 'border-th-accent bg-[#FFF8E1] text-th-ink' : 'border-th-line bg-white text-th-muted'
      }`}
    >
      <span className="material-symbols-outlined text-lg">{icon}</span>
      {label}
    </button>
  );

  let body;
  if (checkingPayment) {
    body = <p className="p-6 text-center text-sm text-th-muted">{tx('Ödemeniz kontrol ediliyor, lütfen bekleyin...')}</p>;
  } else if (paid) {
    body = (
      <div className="p-8 text-center">
        <span className="material-symbols-outlined text-6xl text-emerald-600">check_circle</span>
        <p className="mt-2 font-['Montserrat',sans-serif] text-base font-bold text-th-text">{tx('Ödemeniz alındı, afiyet olsun!')}</p>
        <p className="mt-1 text-xs text-th-muted">{tx('Hesabı bölüşüyorsanız kalan tutarı masadaki arkadaşlarınız kendi telefonlarından ödeyebilir.')}</p>
      </div>
    );
  } else if (!ordersLoaded) {
    body = <p className="p-6 text-center text-sm text-th-muted">{tx('Yükleniyor...')}</p>;
  } else if (allItems.length === 0) {
    body = (
      <div className="space-y-3">
        <ErrorText>{error}</ErrorText>
        <p className="p-6 text-center text-sm text-th-muted">{tx('Ödenecek aktif bir siparişiniz yok.')}</p>
      </div>
    );
  } else if (!bill) {
    body = (
      <div className="space-y-3">
        <Card>
          <ul className="space-y-1.5">
            {allItems.map((item) => (
              <li key={item.orderItemId} className="flex justify-between gap-2 text-xs">
                <span className="min-w-0">
                  {item.name}
                  {item.extras?.length > 0 && <span className="block text-[10px] text-th-brand">+ {item.extras.join(', ')}</span>}
                </span>
                <span className="shrink-0 font-semibold">{formatKurus(item.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between border-t border-th-line pt-2 font-['Montserrat',sans-serif] text-sm font-extrabold">
            <span>{tx('Toplam')}</span>
            <span>{formatKurus(total)}</span>
          </div>
        </Card>
        <ErrorText>{error}</ErrorText>
        <PrimaryButton onClick={requestBill} disabled={isProcessing}>
          <span className="material-symbols-outlined text-lg">receipt_long</span>
          {isProcessing ? tx('Hazırlanıyor...') : tx('Hesabı Göster ve Bölüş')}
        </PrimaryButton>
        <p className="text-center text-[10px] text-th-muted">{tx('Masadaki herkes aynı hesabı görür; dilerseniz her biriniz kendi payını kendi telefonundan öder.')}</p>
        <button type="button" onClick={onCallWaiter} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-th-ink bg-white text-sm font-bold text-th-ink">
          <span className="material-symbols-outlined text-lg">room_service</span>
          {tx('Nakit / Masada Ödeme İçin Garson Çağır')}
        </button>
      </div>
    );
  } else {
    const showChecks = activeMode === 'items';
    body = (
      <div className="space-y-3">
        <Card>
          <ul className="space-y-1.5">
            {billItems.map((item) => {
              const mine = myIds.has(item.sourceOrderItemId);
              const highlight = (activeMode === 'mine' && mine && isUnpaid(item)) || (showChecks && selected.has(item.orderItemId));
              const row = (
                <>
                  <span className="flex min-w-0 items-start gap-2">
                    {showChecks && (
                      <input
                        type="checkbox"
                        className="mt-0.5 accent-th-accent"
                        checked={selected.has(item.orderItemId)}
                        disabled={!isUnpaid(item)}
                        onChange={() => toggleItem(item.orderItemId)}
                      />
                    )}
                    <span className={`min-w-0 ${isUnpaid(item) ? '' : 'text-neutral-400 line-through'}`}>
                      {item.name}
                      {item.extras?.length > 0 && <span className="block text-[10px] text-th-brand">+ {item.extras.join(', ')}</span>}
                      <span className="block text-[10px] text-th-muted">{mine ? tx('Siz') : item.orderedBy || tx('Misafir')}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="font-semibold">{formatKurus(item.price)}</span>
                    {itemStatus(item)}
                  </span>
                </>
              );
              return (
                <li key={item.orderItemId} className={`rounded-lg px-1.5 py-1 text-xs ${highlight ? 'bg-[#FFF8E1]' : ''}`}>
                  {showChecks && isUnpaid(item) ? (
                    <label className="flex cursor-pointer justify-between gap-2">{row}</label>
                  ) : (
                    <div className="flex justify-between gap-2">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex justify-between border-t border-th-line pt-2 text-xs text-th-muted">
            <span>{tx('Hesap toplamı')}</span>
            <span>{formatKurus(bill.totalAmount ?? total)}</span>
          </div>
          <div className="mt-1 flex justify-between font-['Montserrat',sans-serif] text-sm font-extrabold">
            <span>{tx('Kalan')}</span>
            <span className="text-th-brand">{formatKurus(bill.remainingAmount)}</span>
          </div>
        </Card>

        {bill.remainingAmount <= 0 ? (
          <Card className="text-center text-sm font-bold text-emerald-700">{tx('Hesabın tamamı ödendi. Teşekkür ederiz!')}</Card>
        ) : (
          <>
            <Card className="space-y-2.5">
              <p className="text-[11px] font-bold text-th-muted">{tx('Nasıl ödemek istersiniz?')}</p>
              <div className="grid grid-cols-4 gap-1.5">
                {modeButton('all', 'receipt_long', tx('Tamamı'))}
                {modeButton('mine', 'person', tx('Benimkiler'), !itemModesOk || mineItems.length === 0)}
                {modeButton('items', 'touch_app', tx('Ürün Seç'), !itemModesOk)}
                {modeButton('equal', 'group', tx('Eşit Böl'))}
              </div>
              {!itemModesOk && (
                <p className="text-[10px] text-th-muted">{tx('Hesabın bir kısmı eşit bölüşülerek ödendi; kalan tutar artık tutar olarak ödenebilir.')}</p>
              )}
              {activeMode === 'mine' && (
                <p className="text-[11px] text-th-muted">{tx('Bu telefondan verdiğiniz ve henüz ödenmemiş {n} ürün.', { n: mineItems.length })}</p>
              )}
              {activeMode === 'items' && <p className="text-[11px] text-th-muted">{tx('Ödemek istediğiniz ürünleri listeden işaretleyin.')}</p>}
              {activeMode === 'equal' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-th-muted">{tx('Kalan tutar kaç kişiye bölünsün?')}</span>
                  <QtyControl value={people} onMinus={() => setPeople((n) => Math.max(1, n - 1))} onPlus={() => setPeople((n) => Math.min(20, n + 1))} />
                </div>
              )}
              <div className="flex justify-between border-t border-th-line pt-2 font-['Montserrat',sans-serif] text-sm font-extrabold">
                <span>{activeMode === 'equal' ? tx('Kişi başı') : tx('Ödeyeceğiniz')}</span>
                <span className="text-th-brand">{formatKurus(payAmount)}</span>
              </div>
              {processingTotal > 0 && <p className="text-[10px] text-amber-700">{tx('Masadan biri şu anda {v} tutarında ödeme yapıyor.', { v: formatKurus(processingTotal) })}</p>}
            </Card>

            <ErrorText>{error}</ErrorText>

            {onlinePayment === false ? (
              <>
                <p className="rounded-xl border border-th-line bg-white p-3 text-xs text-th-muted">
                  {tx('Bu işletmede kartla online ödeme şu anda kullanılamıyor. Ödeme için garsonunuzu çağırabilirsiniz; bölüşmeyi garsonunuza söylemeniz yeterli.')}
                </p>
                <PrimaryButton onClick={onCallWaiter}>
                  <span className="material-symbols-outlined text-lg">room_service</span>
                  {tx('Hesap İçin Garson Çağır')}
                </PrimaryButton>
              </>
            ) : (
              <>
                <Card className="space-y-2.5">
                  <p className="text-[11px] font-bold text-th-muted">{tx('İletişim bilgileriniz (ödeme için zorunludur)')}</p>
                  {field('fullName', tx('Ad Soyad'), 'text', 'name', tx('Ad Soyad'))}
                  {field('email', tx('E-posta'), 'email', 'email', 'ornek@mail.com')}
                  {field('address', tx('Adres'), 'text', 'street-address', tx('Mahalle, sokak, no, ilçe / il'))}
                  {field('phone', tx('Telefon'), 'tel', 'tel', '05xx xxx xx xx')}
                  <p className="text-[10px] leading-relaxed text-th-muted">
                    {tx("Kart bilgilerinizi bir sonraki adımda PayTR'nin güvenli ödeme sayfasında gireceksiniz; Şükran App kart bilgilerinizi görmez ve saklamaz. Nakit ödemek isterseniz garsonunuzu çağırın.")}
                  </p>
                </Card>
                <div className="flex justify-center">
                  <PayTrBadge compact />
                </div>
                <PrimaryButton onClick={pay} disabled={isProcessing || payAmount < 100}>
                  <span className="material-symbols-outlined text-lg">lock</span>
                  {isProcessing ? tx('Güvenli ödeme sayfası açılıyor...') : tx('{v} Kartla Öde', { v: formatKurus(payAmount) })}
                </PrimaryButton>
              </>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-th-bg">
      {header}
      <div className="hide-scrollbar flex-1 overflow-y-auto p-3 pb-8">
        {onMenu && !paid && !checkingPayment && <button type="button" disabled={isProcessing} onClick={onMenu} className="mb-3 w-full rounded-xl border border-th-brand bg-white p-3 text-sm font-bold text-th-brand">{tx('Ödemeden önce ek sipariş ver')}</button>}
        {body}
      </div>
    </div>
  );
}

// --- Yorum -----------------------------------------------------------------------

const RATING_TEXT = ['', 'Kötü', 'Vasat', 'İyi', 'Çok iyi', 'Mükemmel!'];

function ReviewScreen({ header, restaurantId, showNotice }) {
  const { tx } = useMenuLang();
  const [reviews, setReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    customerReviewsApi
      .getByRestaurant(restaurantId)
      .then((data) => setReviews(Array.isArray(data) ? data : data?.items ?? []))
      .catch(() => setReviews([]))
      .finally(() => setIsLoading(false));
  }, [restaurantId]);

  const submit = async () => {
    if (!rating) return setError(tx('Bir yıldız puanı seçin.'));
    if (comment.trim().length < 3) return setError(tx('Görüşünüzü birkaç kelimeyle yazın.'));
    setIsSubmitting(true);
    setError('');
    try {
      const review = await customerReviewsApi.create({ restaurantId, comment: comment.trim(), rating });
      if (review?.id) setReviews((prev) => [review, ...prev]);
      setComment('');
      setRating(0);
      showNotice(tx('Yorumunuz için teşekkürler!'));
    } catch (err) {
      setError(err.message ?? tx('Yorum gönderilemedi.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-th-bg">
      {header}
      <div className="hide-scrollbar flex-1 space-y-3 overflow-y-auto p-3 pb-8">
        <Card className="space-y-3 text-center">
          <p className="font-['Montserrat',sans-serif] text-xs font-bold text-th-text">{tx('Lezzet ve Servis Puanınız')}</p>
          <div className="flex justify-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} aria-label={tx('{n} yıldız', { n })} className={n <= rating ? 'text-th-accent' : 'text-neutral-300'}>
                <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: n <= rating ? "'FILL' 1" : "'FILL' 0" }}>
                  star
                </span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-th-muted">{rating ? `${rating}.0 / 5.0 • ${tx(RATING_TEXT[rating])}` : tx('Puan seçin')}</p>
          <label className="block text-left text-xs font-bold text-th-text">
            {tx('Detaylı Görüşünüz')}
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder={tx('Lezzet, sunum ve servis hakkındaki deneyiminiz...')}
              className="mt-1 w-full rounded-xl border border-th-line bg-th-bg p-2.5 text-sm font-normal focus:border-th-accent focus:outline-none"
            />
          </label>
          <ErrorText>{error}</ErrorText>
          <PrimaryButton onClick={submit} disabled={isSubmitting}>
            <span className="material-symbols-outlined text-lg">send</span>
            {isSubmitting ? tx('Gönderiliyor...') : tx('Yorumu Gönder')}
          </PrimaryButton>
          <p className="text-[10px] text-th-muted">{tx('Yorum yapabilmek için bu masadan sipariş vermiş olmanız gerekir.')}</p>
        </Card>

        {isLoading ? (
          <p className="p-4 text-center text-sm text-th-muted">{tx('Yükleniyor...')}</p>
        ) : reviews.length === 0 ? (
          <p className="p-4 text-center text-sm text-th-muted">{tx('Henüz yorum yok. İlk yorumu siz yapın!')}</p>
        ) : (
          reviews.map((review) => (
            <Card key={review.id}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-th-text">{review.userName || tx('Misafir')}</span>
                <span className="text-sm text-th-accent" aria-label={tx('{n} yıldız', { n: review.rating })}>
                  {'★'.repeat(review.rating)}
                  <span className="text-neutral-300">{'★'.repeat(5 - review.rating)}</span>
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-xs text-th-muted">{review.comment}</p>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// --- Destek ve iade --------------------------------------------------------------

const REFUND_OPTIONS = [
  [RefundMethod.Cash, 'Nakit'],
  [RefundMethod.Card, 'Karta'],
  [RefundMethod.Iban, 'IBAN'],
];

function SupportScreen({ header, onCallWaiter, showNotice }) {
  const { tx } = useMenuLang();
  const [content, setContent] = useState('');
  const [method, setMethod] = useState(null);
  const [iban, setIban] = useState('');
  const [holder, setHolder] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (content.trim().length < 5) return setError(tx('Lütfen durumu kısaca açıklayın.'));
    if (!method) return setError(tx('İade yöntemini seçin: Nakit, Karta veya IBAN.'));
    if (method === RefundMethod.Iban && (!iban.trim() || !holder.trim())) return setError(tx('IBAN ve hesap sahibinin adını girin.'));
    setIsSubmitting(true);
    setError('');
    try {
      await customerRefundsApi.create({
        content: content.trim(),
        method,
        iban: method === RefundMethod.Iban ? iban.trim() : null,
        accountHolderName: method === RefundMethod.Iban ? holder.trim() : null,
      });
      setContent('');
      setMethod(null);
      setIban('');
      setHolder('');
      showNotice(tx('İade talebiniz işletmeye iletildi.'));
    } catch (err) {
      setError(err.message ?? tx('İade talebi gönderilemedi.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-th-bg">
      {header}
      <div className="hide-scrollbar flex-1 space-y-3 overflow-y-auto p-3 pb-8">
        <div className="flex items-center gap-3 rounded-2xl bg-th-brand-dark p-3 text-white">
          <span className="material-symbols-outlined text-2xl text-th-accent">headset_mic</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold">{tx('Hemen yardım mı lazım?')}</p>
            <p className="text-[10px] text-emerald-200">{tx('Garsonunuz masanıza gelsin.')}</p>
          </div>
          <button type="button" onClick={onCallWaiter} className="shrink-0 rounded-lg bg-th-accent px-3 py-2 text-[11px] font-bold text-th-ink">
            {tx('Garson Çağır')}
          </button>
        </div>

        <Card className="space-y-3">
          <p className="font-['Montserrat',sans-serif] text-xs font-bold text-th-text">{tx('İade Talebi')}</p>
          <label className="block text-xs font-semibold text-th-text">
            {tx('Açıklama')}
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder={tx('Örn: Siparişimdeki ürün eksik geldi, iade rica ediyorum.')}
              className="mt-1 w-full rounded-xl border border-th-line bg-th-bg p-2.5 text-sm font-normal focus:border-th-accent focus:outline-none"
            />
          </label>
          <fieldset>
            <legend className="mb-1 text-xs font-semibold text-th-text">{tx('İade Yöntemi')}</legend>
            <div className="grid grid-cols-3 gap-2">
              {REFUND_OPTIONS.map(([value, label]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border p-2 text-xs ${
                    method === value ? 'border-2 border-th-accent bg-th-accent/10 font-bold' : 'border-th-line bg-white'
                  }`}
                >
                  <input type="radio" name="refund-method" className="accent-th-accent" checked={method === value} onChange={() => setMethod(value)} />
                  {tx(label)}
                </label>
              ))}
            </div>
          </fieldset>
          {method === RefundMethod.Card && (
            <p className="text-[10px] text-th-muted">{tx('Kartla ödediyseniz iade aynı karta yapılır; kart bilginiz istenmez.')}</p>
          )}
          {method === RefundMethod.Iban && (
            <div className="space-y-2">
              <input
                value={iban}
                onChange={(event) => setIban(event.target.value)}
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                autoComplete="off"
                className="w-full rounded-xl border border-th-line bg-th-bg px-3 py-2 text-sm focus:border-th-accent focus:outline-none"
              />
              <input
                value={holder}
                onChange={(event) => setHolder(event.target.value)}
                placeholder={tx('Hesap sahibinin adı soyadı')}
                autoComplete="name"
                className="w-full rounded-xl border border-th-line bg-th-bg px-3 py-2 text-sm focus:border-th-accent focus:outline-none"
              />
            </div>
          )}
          <ErrorText>{error}</ErrorText>
          <PrimaryButton onClick={submit} disabled={isSubmitting}>
            <span className="material-symbols-outlined text-lg">assignment_turned_in</span>
            {isSubmitting ? tx('Gönderiliyor...') : tx('İade Talebi Oluştur')}
          </PrimaryButton>
        </Card>
      </div>
    </div>
  );
}
