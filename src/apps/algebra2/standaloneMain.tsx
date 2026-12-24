import React from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import '../../index.css';
import { StandaloneAlgebra2App } from './StandaloneAlgebra2App';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <StandaloneAlgebra2App />
    </React.StrictMode>
  );
}
