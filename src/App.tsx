import { AuthProvider } from './context/AuthContext';
import AppRouter from './routes/AppRouter';

export default function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen relative bg-scmd-navy">
        <AppRouter />
      </div>
    </AuthProvider>
  );
}





