import React, { useEffect, useRef } from 'react';
import './suite/alg2Suite.css';
import { mountAlgebra2Suite } from './suite/runtime.js';

export const StandaloneAlgebra2App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    return mountAlgebra2Suite(containerRef.current, {
      mode: 'standalone',
    });
  }, []);

  return <div ref={containerRef} className="w-full min-h-screen" />;
};
