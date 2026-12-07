import AppRouter from './routes/AppRouter';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import CookieConsent from './components/CookieConsent.jsx';

function App() {
  return (
    // ToastProvider en dışta: AuthProvider içindeki hatalar da bildirim gösterebilsin.
    <ToastProvider>
      <AuthProvider>
        <AppRouter />
        <ToastContainer />
        <CookieConsent />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
