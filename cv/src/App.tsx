/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Canvas } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Storm } from './Storm';
import { Overlay } from './Overlay';

export default function App() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollProgress = useRef(0);

  // Dark is the default look; a visitor's choice is remembered on their device.
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const light = theme === 'light';
  const sceneBg = light ? '#f3f5f9' : '#090d13';

  useEffect(() => {
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // storage unavailable (private mode): the toggle still works for this visit
    }
  }, [theme]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const maxScroll = Math.max(1, target.scrollHeight - target.clientHeight);
    scrollProgress.current = target.scrollTop / maxScroll;
  };

  return (
    <div data-theme={theme} className="w-full h-screen bg-[var(--page-bg)] text-gray-100 overflow-hidden relative">
      <div className="absolute inset-0 z-0">
        <Canvas
          camera={{ position: [0, -5, 60], fov: 45 }}
          dpr={[1, 2]}
          gl={{ antialias: false, powerPreference: "high-performance" }}
        >
          <color attach="background" args={[sceneBg]} />
          <fog attach="fog" args={[sceneBg, 40, 100]} />
          <Suspense fallback={null}>
            <Storm scrollProgress={scrollProgress} light={light} />
            <Preload all />
          </Suspense>
        </Canvas>
      </div>

      <div 
        ref={scrollRef}
        onScroll={handleScroll}
        className="absolute inset-0 z-10 overflow-y-auto overflow-x-hidden scroll-smooth"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        <Overlay />
      </div>

      <button
        type="button"
        onClick={() => setTheme(light ? 'dark' : 'light')}
        aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
        title={light ? 'Switch to dark mode' : 'Switch to light mode'}
        className="absolute top-5 right-5 z-20 w-11 h-11 flex items-center justify-center rounded-full border border-white/15 bg-white/5 backdrop-blur text-gray-300 hover:text-white hover:border-white/40 transition-colors duration-300 cursor-pointer"
      >
        {light ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" strokeWidth="2" />
            <path strokeLinecap="round" strokeWidth="2" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" />
          </svg>
        )}
      </button>
    </div>
  );
}
