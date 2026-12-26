import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './styles.css';
import './soft.css';
import App from './App.jsx';
import { Guard } from './components/Broken.jsx';

createRoot(document.getElementById('root')).render(<Guard><App /></Guard>);
