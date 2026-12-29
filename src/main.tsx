import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './themes/themes.css';
import './themes/themes-ui.css';
import './themes/windows.css';
import './components/phone/phone.css';
import './components/events.css';
import './components/privacy.css';
import App from './App';
import { CrashScreen } from './components/CrashScreen';
import { applyWebIcons } from './platform/appIcon';
import { startOfflineCopy } from './services/offlineCopy';

applyWebIcons();
void startOfflineCopy();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashScreen>
      <App />
    </CrashScreen>
  </StrictMode>,
);
