import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ui } from './game/store';
import { dress } from './i18n';
import './styles.css';

dress(ui.get().lang);
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
