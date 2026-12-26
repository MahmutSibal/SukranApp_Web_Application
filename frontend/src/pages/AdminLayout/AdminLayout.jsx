import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PushToggle from '../../components/PushToggle.jsx';
import { StaffRealtimeProvider } from '../../context/StaffRealtimeContext.jsx';
import PlanLocked from '../../components/PlanLocked.jsx';
import { SubscriptionPlan, subscriptionsApi } from '../../api/subscriptions.js';
import './AdminLayout.css';

/** Paket özelliği -> kilitli sayfanın başlığı. */
const FEATURE_TITLES = {
  goldMap: 'SmartMap ve Şükran Live',
  hasDetailedReports: 'Detaylı raporlama',
  hasEvents: 'Etkinlik panosu',
  hasCardPayments: 'Masadan kartla ödeme',
  hasQuietHourDiscount: 'Sakin saat indirimi',
};

// Menü gruplara ayrılır; aynı gruptaki sayfalar arasında sayfanın üstündeki sekmelerle geçilir.
// Sekme: [simge, başlık, adres, paket özelliği (varsa)].
const menuGroups = [
  { icon: 'notifications_active', label: 'Siparişler', tabs: [
    ['notifications_active', 'Aktif Siparişler', '/admin/orders/active'],
    ['history', 'Sipariş Geçmişi', '/admin/order-history'],
  ] },
  { icon: 'inventory_2', label: 'Menü', tabs: [
    ['inventory_2', 'Ürünler', '/admin/products'],
    ['category', 'Kategoriler', '/admin/categories'],
  ] },
  { icon: 'table_restaurant', label: 'Salon ve Ekip', tabs: [
    ['table_restaurant', 'Masalar', '/admin/tables'],
    ['table_restaurant', 'SmartMap', '/admin/smart-map', 'goldMap'],
    ['badge', 'Personeller', '/admin/staff'],
  ] },
  { icon: 'assessment', label: 'Raporlar ve Ödemeler', tabs: [
    ['assessment', 'Günlük Raporlar', '/admin/daily-reports', 'hasDetailedReports'],
    ['receipt_long', 'İşlem Geçmişi', '/admin/transactions'],
    ['credit_card', 'Kart Ödemeleri', '/admin/card-payments', 'hasCardPayments'],
  ] },
  { icon: 'sell', label: 'Kampanyalar', tabs: [
    ['sell', 'Sakin Saat İndirimi', '/admin/discounts', 'hasQuietHourDiscount'],
    ['dashboard_customize', 'Etkinlik Tahtası', '/admin/events', 'hasEvents'],
  ] },
  { icon: 'store', label: 'İşletme', tabs: [
    ['store', 'İşletme Profili', '/admin/business-profile'],
    ['receipt_long', 'Fatura Bilgileri', '/admin/billing'],
    ['card_membership', 'Aboneliğim', '/admin/subscription'],
  ] },
];

const allTabs = menuGroups.flatMap((group) => group.tabs);
const isTabActive = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);
const findGroup = (pathname) => menuGroups.find((group) => group.tabs.some(([, , path]) => isTabActive(pathname, path)));

function LockIcon() {
  return (
    <span className="material-symbols-outlined text-[16px] opacity-60" aria-label="Paketinizde yok">
      lock
    </span>
  );
}

function SidebarMenu({ onNavigate, locked }) {
  const { pathname } = useLocation();
  const activeGroup = findGroup(pathname);
  return (
    <>
      <Link
        to="/admin"
        onClick={onNavigate}
        className="w-full mb-md overflow-hidden flex-shrink-0 block"
      >
        <img
          src="/sukranapp.webp?v=3"
          alt="Şükran App Logo"
          className="w-full h-auto object-cover block cursor-pointer"
        />
      </Link>

      <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col gap-sm px-md custom-sidebar-scroll">
        {menuGroups.map((group) => {
          const isActive = group === activeGroup;
          // Grubun ilk açık sekmesine gidilir; tümü kilitliyse ilk sekme (yükseltme ekranı) açılır.
          const target = (group.tabs.find(([, , , feature]) => !feature || !locked?.has(feature)) ?? group.tabs[0])[2];
          const allLocked = group.tabs.every(([, , , feature]) => feature && locked?.has(feature));
          return (
            <Link
              key={group.label}
              to={target}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
              className={
                isActive
                  ? 'flex items-center gap-3 px-4 py-3 bg-primary-container text-on-primary-container rounded-lg border-l-4 border-secondary-container transition-transform scale-95 active:scale-90 font-label-md text-label-md'
                  : 'flex items-center gap-3 px-4 py-3 text-on-surface-variant hover:bg-surface-container-high rounded-lg transition-colors scale-95 active:scale-90 font-label-md text-label-md'
              }
            >
              <span className="material-symbols-outlined" style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                {group.icon}
              </span>
              <span className="flex-1">{group.label}</span>
              {allLocked && <LockIcon />}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** Gruptaki sayfalar arasında geçiş için sayfanın üstündeki sekmeler. */
function GroupTabs({ group, locked }) {
  if (!group || group.tabs.length < 2) return null;
  return (
    <nav aria-label={group.label} className="mb-6 -mt-2 flex gap-2 overflow-x-auto border-b border-outline-variant pb-px">
      {group.tabs.map(([icon, label, path, feature]) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) =>
            `flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 font-label-md text-label-md transition-colors ${
              isActive
                ? 'border-primary-container text-primary-container'
                : 'border-transparent text-on-surface-variant hover:text-on-surface hover:border-outline-variant'
            }`
          }
        >
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
          {label}
          {feature && locked?.has(feature) && <LockIcon />}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { pathname } = useLocation();
  // Paketin kapsamadığı sayfalar: menüde kilitli görünür, açılınca yükseltme ekranı çıkar.
  // Asıl engel sunucudadır (402); bu yalnızca kullanıcıya boş/hatalı sayfa göstermemek için.
  const [plan, setPlan] = useState({ locked: new Set(), plansWith: {} });

  useEffect(() => {
    if (!user?.restaurantId) return undefined;
    let cancelled = false;
    Promise.all([subscriptionsApi.getByRestaurant(user.restaurantId), subscriptionsApi.getPlans().catch(() => [])])
      .then(([subscription, plans]) => {
        if (cancelled || !subscription) return;
        const locked = new Set(Object.keys(FEATURE_TITLES).filter((key) => subscription[key] === false));
        const plansWith = Object.fromEntries(
          Object.keys(FEATURE_TITLES).map((key) => [
            key,
            (plans ?? []).filter((p) => p.features?.[key] && !p.isQuoteOnly).map((p) => p.displayName),
          ]),
        );
        if (subscription.plan !== SubscriptionPlan.Business) locked.add('goldMap');
        plansWith.goldMap = ['Gold'];
        setPlan({ locked, plansWith });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.restaurantId]);

  const lockedFeature = allTabs.find(([, , path, feature]) => feature && plan.locked.has(feature) && isTabActive(pathname, path))?.[3];
  const currentGroup = findGroup(pathname);

  const handleLogout = async () => {
    setIsProfileOpen(false);
    await logout();
    navigate('/giris-yap', { replace: true });
  };

  const closeSidebar = () => {
    setIsSidebarOpen(false);
  };

  const toggleProfile = () => {
    setIsProfileOpen((prev) => !prev);
  };

  return (
    <StaffRealtimeProvider ordersPath="/admin/orders/active">
    <div className="bg-background text-on-background font-body-md antialiased overflow-x-hidden min-h-screen flex">
      <aside className="bg-surface border-r border-outline-variant shadow-sm fixed left-0 top-0 h-screen w-[280px] z-50 hidden lg:flex flex-col">
        <SidebarMenu locked={plan.locked} />
      </aside>

      {isSidebarOpen && (
        <div className="fixed inset-0 z-[998] lg:hidden">
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={closeSidebar}
            className="absolute inset-0 bg-black/40"
          />

          <aside className="absolute left-0 top-0 h-full w-[280px] bg-surface border-r border-outline-variant shadow-sm flex flex-col">
            <SidebarMenu onNavigate={closeSidebar} locked={plan.locked} />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:ml-[280px] w-full min-h-screen">
        <header className="bg-surface border-b border-outline-variant shadow-sm fixed top-0 right-0 w-full lg:w-[calc(100%-280px)] h-16 z-40 flex justify-between items-center px-4 md:px-gutter">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden w-10 h-10 rounded-full text-primary-container hover:bg-surface-container-low flex items-center justify-center transition-all"
              aria-label="Menüyü aç"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>

            <div className="relative w-full max-w-[320px]">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
                search
              </span>

              <input
                className="w-full bg-surface-container-low border border-outline-variant rounded-full py-2 pl-10 pr-4 text-body-sm focus:border-primary-container focus:ring-1 focus:ring-primary-container outline-none transition-all shadow-sm"
                placeholder="Ara..."
                type="text"
              />
            </div>
          </div>

          <div className="ml-3">
            <PushToggle />
          </div>

          <div className="relative ml-3">
            <button
              type="button"
              onClick={toggleProfile}
              className="flex items-center gap-2 hover:bg-surface-container-low p-1 pr-3 rounded-full transition-all text-primary-container"
              aria-expanded={isProfileOpen}
              aria-label="Profil menüsünü aç"
            >
              <div className="w-8 h-8 rounded-full bg-primary-container text-white flex items-center justify-center border border-outline-variant">
                <span className="material-symbols-outlined text-[18px]">
                  person
                </span>
              </div>

              <span className="font-label-md text-label-md text-on-surface-variant hidden sm:inline">
                Profil
              </span>

              <span className="material-symbols-outlined text-[18px] text-on-surface-variant hidden sm:inline">
                expand_more
              </span>
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 top-[calc(100%+10px)] w-56 bg-surface-container-lowest border border-outline-variant rounded-xl ambient-shadow overflow-hidden z-[999]">
                <Link
                  to="/admin/business-profile"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-on-surface-variant hover:bg-surface-container-low transition-colors font-label-md text-label-md"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    manage_accounts
                  </span>
                  Hesabımı Yönet
                </Link>

                <Link
                  to="/hesabim"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-on-surface-variant hover:bg-surface-container-low transition-colors font-label-md text-label-md"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    lock_person
                  </span>
                  Şifre ve Hesap
                </Link>

                <Link
                  to="/admin/support"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-on-surface-variant hover:bg-surface-container-low transition-colors font-label-md text-label-md"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    support_agent
                  </span>
                  Destek
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-error hover:bg-surface-container-low transition-colors font-label-md text-label-md text-left"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    logout
                  </span>
                  Çıkış
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 md:px-gutter py-gutter pt-[calc(64px+24px)]">
          <GroupTabs group={currentGroup} locked={plan.locked} />
          {lockedFeature ? (
            <PlanLocked title={FEATURE_TITLES[lockedFeature]} planNames={plan.plansWith[lockedFeature]} />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
    </StaffRealtimeProvider>
  );
}