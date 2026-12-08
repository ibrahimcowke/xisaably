import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './app/providers/AuthProvider';
import { I18nProvider } from './app/providers/I18nProvider';
import { ThemeProvider } from './app/providers/ThemeProvider';
import { WorkspaceDataProvider } from './app/providers/WorkspaceDataProvider';
import { AppRouter } from './app/routes/AppRouter';
import { AppLockGate } from './components/security/AppLockGate';

export function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <WorkspaceDataProvider>
              <AppLockGate>
                <AppRouter />
              </AppLockGate>
            </WorkspaceDataProvider>
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
