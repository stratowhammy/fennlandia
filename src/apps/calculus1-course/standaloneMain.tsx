import React from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import '../../index.css';
import { StandaloneCalc1App } from './StandaloneCalc1App';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <StandaloneCalc1App />
    </React.StrictMode>
  );
}
