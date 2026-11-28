import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import { db, requestPersistence } from './db/db';

// فتح القاعدة (ينشئ الأصناف الخمسة مرة واحدة فقط عبر populate)
db.open().catch((e) => {
  console.warn('db', e);
});
requestPersistence();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
