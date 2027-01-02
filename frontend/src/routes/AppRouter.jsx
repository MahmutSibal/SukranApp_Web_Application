import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';

import SuperAdminTransfers from '../pages/SuperAdminTransfers/SuperAdminTransfers.jsx';

import LegalPage from '../pages/Legal/LegalPage.jsx';


import AdminSupport from '../pages/AdminSupport/AdminSupport.jsx';
import AdminCardPayments from '../pages/AdminCardPayments/AdminCardPayments.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import { ROLES } from '../api/auth.js';

/* Public sayfalar */

import PublicLayout from '../layouts/PublicLayout/PublicLayout.jsx';
import Home from '../pages/Home/Home.jsx';
import CustomPage from '../pages/CustomPage/CustomPage.jsx';
import DesignerPanel from '../pages/Designer/DesignerPanel.jsx';
import SuperAdminDesign from '../pages/SuperAdminDesign/SuperAdminDesign.jsx';
import Services from '../pages/Services/Services.jsx';
import About from '../pages/About/About.jsx';
import Contact from '../pages/Contact/Contact.jsx';

/* Üyelik sayfaları */

import Login from '../pages/Login/Login.jsx';
import Register from '../pages/Register/Register.jsx';

/* Admin sayfaları */

import AdminLayout from '../pages/AdminLayout/AdminLayout.jsx';
import AdminDashboard from '../pages/AdminDashboard/AdminDashboardDesign.jsx';
import AdminCategories from '../pages/AdminCategories/AdminCategories.jsx';
import ProductManagement from '../pages/ProductManagement/ProductManagement.jsx';
import AddProduct from '../pages/AddProduct/AddProduct.jsx';
import MenuPhotoImport from '../pages/MenuPhotoImport/MenuPhotoImport.jsx';
import AdminActiveOrders from '../pages/AdminActiveOrders/AdminActiveOrders.jsx';
import { lazy, Suspense } from 'react';
import AdminTables from '../pages/AdminTables/AdminTables.jsx';
import AdminPersonels from '../pages/AdminPersonels/AdminPersonels.jsx';
import AdminOrderHistory from '../pages/AdminOrderHistory/AdminOrderHistory.jsx';
import AdminDailyReports from '../pages/AdminDailyReports/AdminDailyReports.jsx';
import AdminTransactions from '../pages/AdminTransactions/AdminTransactions.jsx';
import BusinessProfile from '../pages/BusinessProfile/BusinessProfile.jsx';
const MobileStudio = lazy(() => import('../pages/MobileStudio.jsx'));
const SmartMap = lazy(() => import('../pages/SmartMap/SmartMap.jsx'));
const smartMapPage = <Suspense fallback={null}><SmartMap /></Suspense>;
import AdminDiscounts from '../pages/AdminDiscounts/AdminDiscounts.jsx';
import AdminEvents from '../pages/AdminEvents/AdminEvents.jsx';
import AdminSubscription from '../pages/AdminSubscription/AdminSubscription.jsx';
import AdminBilling from '../pages/AdminBilling/AdminBilling.jsx';

/* Mutfak sayfaları */

import KitchenLayout from '../pages/KitchenLayout/KitchenLayout.jsx';
import KitchenPanel from '../pages/KitchenPanel/KitchenPanel.jsx';
import KitchenTables from '../pages/KitchenTables/KitchenTables.jsx';
import KitchenProducts from '../pages/KitchenProducts/KitchenProducts.jsx';
import KitchenOrderHistory from '../pages/KitchenOrderHistory/KitchenOrderHistory.jsx';

/* Süper Admin sayfaları */

import SuperAdminLayout from '../pages/SuperAdminLayout/SuperAdminLayout.jsx';
import DeveloperPanel from '../pages/Developer/DeveloperPanel.jsx';
import HelpCenter from '../guide/HelpCenter.jsx';
import SuperAdminRestaurant from '../pages/SuperAdminRestaurant/SuperAdminRestaurant.jsx';
import SuperAdminSupport from '../pages/SuperAdminSupport/SuperAdminSupport.jsx';
import SuperAdminRestaurantDetail from '../pages/SuperAdminRestaurantDetail/SuperAdminRestaurantDetail.jsx';
import SuperAdminComplaints from '../pages/SuperAdminComplaints/SuperAdminComplaints.jsx';
import SuperAdminUsers from '../pages/SuperAdminUsers/SuperAdminUsers.jsx';
import SuperAdminWhatsApp from '../pages/SuperAdminWhatsApp/SuperAdminWhatsApp.jsx';
import SuperAdminAuditLogs from '../pages/SuperAdminAuditLogs/SuperAdminAuditLogs.jsx';
import SuperAdminSubscriptions from '../pages/SuperAdminSubscriptions/SuperAdminSubscriptions.jsx';
import SuperAdminPlans from '../pages/SuperAdminPlans/SuperAdminPlans.jsx';
import SuperAdminCampaigns from '../pages/SuperAdminCampaigns/SuperAdminCampaigns.jsx';
import SuperAdminApprovals from '../pages/SuperAdminApprovals/SuperAdminApprovals.jsx';
import CampaignUnsubscribe from '../pages/CampaignUnsubscribe/CampaignUnsubscribe.jsx';

/* Müşteri (QR menü) sayfası */

import CustomerMenu from '../pages/CustomerMenu/CustomerMenu.jsx';
import Account from '../pages/Account/Account.jsx';

function NotFound() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '40px 20px',
        background: '#f8f9fa',
        color: '#191c1d',
        fontFamily: 'Inter, sans-serif',
        textAlign: 'center',
      }}
    >
      <div>
        <span
          style={{
            display: 'block',
            marginBottom: '12px',
            color: '#735c00',
            fontSize: '14px',
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
          }}
        >
          404
        </span>

        <h1
          style={{
            margin: '0 0 12px',
            color: '#002819',
            fontFamily: 'Montserrat, sans-serif',
            fontSize: 'clamp(28px, 5vw, 40px)',
            lineHeight: 1.2,
          }}
        >
          Sayfa bulunamadı
        </h1>

        <p
          style={{
            margin: '0 0 24px',
            color: '#404943',
            lineHeight: 1.6,
          }}
        >
          Bu URL ile eşleşen bir sayfa bulunamadı.
        </p>

        <Link
          to="/"
          style={{
            minHeight: '46px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 24px',
            color: '#ffffff',
            background: '#06402b',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            letterSpacing: '0.05em',
            textDecoration: 'none',
            textTransform: 'uppercase',
          }}
        >
          Ana Sayfaya Dön
        </Link>
      </div>
    </main>
  );
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      {/* Her sayfada: kullanım kılavuzu ve etkileşimli tur */}
      <HelpCenter />
      <Routes>
        {/* Navbar ve footer kullanılan public sayfalar */}

        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />

          <Route
            path="hizmetler"
            element={<Services />}
          />

          <Route
            path="hakkimizda"
            element={<About />}
          />

          <Route
            path="iletisim"
            element={<Contact />}
          />
          <Route path="kvkk" element={<LegalPage />} />
<Route path="gizlilik-politikasi" element={<LegalPage />} />
<Route path="kullanim-kosullari" element={<LegalPage />} />
<Route path="mesafeli-satis-sozlesmesi" element={<LegalPage />} />
<Route path="iptal-ve-iade-politikasi" element={<LegalPage />} />
<Route path="kampanya-bildirimleri" element={<LegalPage />} />
<Route path="cerez-politikasi" element={<LegalPage />} />
<Route path="kampanya-iptal" element={<CampaignUnsubscribe />} />
          <Route path="sayfa/:slug" element={<CustomPage />} />
        </Route>

        {/* Navbar ve footer kullanılmayan üyelik sayfaları */}

        <Route
          path="/giris-yap"
          element={<Login />}
          
        />
        <Route path="/sifremi-unuttum" element={<Login recovery />} />
        <Route path="/sifre-sifirla" element={<Login resetPassword />} />

        <Route
          path="/kayit-ol"
          element={<Register />}
        />

        {/* Müşteri QR menü sayfası — girişsiz, masa QR kodundan açılır */}

        <Route
          path="/menu/:restaurantId/:tableNo"
          element={<CustomerMenu />}
        />

        {/* Admin route'ları */}

        <Route element={<ProtectedRoute roles={[ROLES.RestaurantOwner]} />}>
        <Route
          path="/admin"
          element={<AdminLayout />}
        >
          <Route
            index
            element={<AdminDashboard />}
          />

          <Route
            path="categories"
            element={<AdminCategories />}
          />

          <Route
            path="products"
            element={<ProductManagement />}
          />

          <Route
            path="products/add"
            element={<AddProduct />}
          />

          <Route
            path="products/photo"
            element={<MenuPhotoImport />}
          />

          <Route
            path="products/edit/:productId"
            element={<AddProduct />}
          />

          <Route
            path="orders/active"
            element={<AdminActiveOrders />}
          />

          <Route path="smart-map" element={smartMapPage} />
          <Route
            path="tables"
            element={<AdminTables />}
          />

          <Route
            path="staff"
            element={<AdminPersonels />}
          />

          <Route
            path="order-history"
            element={<AdminOrderHistory />}
          />

          <Route
            path="daily-reports"
            element={<AdminDailyReports />}
          />

          <Route
            path="transactions"
            element={<AdminTransactions />}
          />

          <Route
            path="billing"
            element={<AdminBilling />}
          />

          <Route
            path="business-profile"
            element={<BusinessProfile />}
          />

          <Route
  path="support"
  element={<AdminSupport />}
/>

          <Route path="discounts" element={<AdminDiscounts />} />
          <Route
            path="events"
            element={<AdminEvents />}
          />

          <Route
            path="subscription"
            element={<AdminSubscription />}
          />

          <Route
            path="card-payments"
            element={<AdminCardPayments />}
          />
        </Route>
        </Route>

        {/* Hesabım: şifre değiştirme ve hesap silme (her rol) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/hesabim" element={<Account />} />
        </Route>

        {/* Mutfak route'ları */}

        <Route element={<ProtectedRoute roles={[ROLES.Kitchen, ROLES.Waiter]} />}>
        <Route
          path="/kitchen"
          element={<KitchenLayout />}
        >
          <Route
            index
            element={
              <Navigate
                to="orders/active"
                replace
              />
            }
          />

          <Route
            path="orders/active"
            element={<KitchenPanel />}
          />

          <Route path="smart-map" element={smartMapPage} />
          <Route
            path="tables"
            element={<KitchenTables />}
          />

          <Route
            path="products"
            element={<KitchenProducts />}
          />

          <Route
            path="order-history"
            element={<KitchenOrderHistory />}
          />
          <Route path="support" element={<AdminSupport />} />
        </Route>
        </Route>

        {/* Developer paneli: yalnızca Developer rolü (girişte iki adımlı doğrulama zorunlu) */}
        <Route element={<ProtectedRoute roles={[ROLES.Designer, ROLES.SuperAdmin]} />}>
          <Route path="/designer" element={<DesignerPanel />} />
        </Route>

        <Route element={<ProtectedRoute roles={[ROLES.MobileDeveloper]} />}>
          <Route path="/mobile-studio" element={<Suspense fallback={null}><MobileStudio /></Suspense>} />
        </Route>
        <Route element={<ProtectedRoute roles={[ROLES.Developer]} />}>
          <Route path="/developer" element={<DeveloperPanel />} />
        </Route>

        {/* Süper Admin route'ları */}

        <Route element={<ProtectedRoute roles={[ROLES.SuperAdmin]} />}>
        <Route
          path="/super-admin"
          element={<SuperAdminLayout />}
        >
          <Route
            index
            element={
              <Navigate
                to="restaurants"
                replace
              />
            }
          />

          <Route
            path="restaurants"
            element={<SuperAdminRestaurant />}
          />

          <Route
            path="restaurants/:restaurantId"
            element={<SuperAdminRestaurantDetail />}
          />

          <Route
            path="support"
            element={<SuperAdminSupport />}
          />

          <Route
            path="complaints"
            element={<SuperAdminComplaints />}
          />

          <Route
            path="users"
            element={<SuperAdminUsers />}
          />

          <Route
            path="whatsapp"
            element={<SuperAdminWhatsApp />}
          />

          <Route
            path="audit-logs"
            element={<SuperAdminAuditLogs />}
          />

          <Route
            path="subscriptions"
            element={<SuperAdminSubscriptions />}
          />
          <Route path="transfers" element={<SuperAdminTransfers />} />
          <Route path="plans" element={<SuperAdminPlans />} />
          <Route path="campaigns" element={<SuperAdminCampaigns />} />
          <Route path="approvals" element={<SuperAdminApprovals />} />
          <Route path="design" element={<SuperAdminDesign />} />
        </Route>
        </Route>

        {/* Bulunamayan sayfalar */}

        <Route
          path="*"
          element={<NotFound />}
        />
      </Routes>
    </BrowserRouter>
  );
}