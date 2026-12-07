import AppRouter from './routes/AppRouter';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import CookieConsent from './components/CookieConsent.jsx';
import { SiteDesignProvider } from './siteDesign/SiteDesignContext.jsx';

function App() {
  return (
    // ToastProvider en dışta: AuthProvider içindeki hatalar da bildirim gösterebilsin.
    <ToastProvider>
      <AuthProvider>
        <SiteDesignProvider>
          <AppRouter />
          <CookieConsent />
        </SiteDesignProvider>
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
