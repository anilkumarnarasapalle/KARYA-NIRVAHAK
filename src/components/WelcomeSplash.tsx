'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, Volume2, VolumeX } from 'lucide-react';

export function WelcomeSplash() {
  const [status, setStatus] = useState<'idle' | 'visible' | 'fading' | 'hidden'>('idle');
  const [muted, setMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem('kn_welcome_seen', '1');
    } catch {
      // ignore storage errors
    }
    setStatus((prev) => {
      if (prev === 'fading' || prev === 'hidden') return prev;
      return 'fading';
    });
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('welcomed') === '1') {
        sessionStorage.setItem('kn_welcome_seen', '1');
        url.searchParams.delete('welcomed');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        setStatus('hidden');
        return;
      }
      if (sessionStorage.getItem('kn_welcome_seen') === '1') {
        setStatus('hidden');
        return;
      }
    } catch {
      // continue to show splash
    }

    setStatus('visible');
    const fallbackTimer = setTimeout(() => {
      dismiss();
    }, 9500);
    return () => clearTimeout(fallbackTimer);
  }, [dismiss]);

  useEffect(() => {
    if (status !== 'fading') return;
    const t = setTimeout(() => setStatus('hidden'), 450);
    return () => clearTimeout(t);
  }, [status]);

  useEffect(() => {
    if (status !== 'visible') return;
    if (videoError) {
      const t = setTimeout(() => dismiss(), 2200);
      return () => clearTimeout(t);
    }
    const vid = videoRef.current;
    if (vid) {
      vid.play().catch(() => {
        // Autoplay restricted on device; show animated logo fallback smoothly
        setVideoError(true);
      });
    }
  }, [status, videoError, dismiss]);

  if (status === 'idle' || status === 'hidden') return null;

  return (
    <div
      data-no-translate="true"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-4 transition-opacity duration-500 ${
        status === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top Controls */}
      <div className="w-full max-w-2xl flex items-center justify-between mb-3 px-1">
        <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-amber-300">
          <Sparkles className="w-3.5 h-3.5" />
          Welcome to Karya Nirvahak
        </div>
        <div className="flex items-center gap-2">
          {!videoError && (
            <button
              type="button"
              onClick={() => {
                setMuted((m) => !m);
                if (videoRef.current) videoRef.current.muted = !muted;
              }}
              aria-label={muted ? 'Unmute welcome animation' : 'Mute welcome animation'}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow transition cursor-pointer"
          >
            Skip Intro <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center Stage: Welcome Animation Video or Animated Logo */}
      <div className="relative w-full max-w-2xl rounded-3xl overflow-hidden border border-amber-300/25 bg-white shadow-2xl">
        {!videoError ? (
          <video
            ref={videoRef}
            src="/welcome.mp4"
            poster="/logo.png"
            autoPlay
            muted={muted}
            playsInline
            preload="auto"
            onEnded={dismiss}
            onError={() => setVideoError(true)}
            className="w-full max-h-[65vh] object-contain bg-white block"
          />
        ) : (
          <div className="py-12 px-6 flex flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-white">
            <img
              src="/logo.png"
              alt="Karya Nirvahak"
              className="w-44 h-44 sm:w-56 sm:h-56 object-contain animate-pulse drop-shadow-lg"
            />
          </div>
        )}
      </div>

      {/* Bottom Tagline Strip */}
      <div className="mt-5 flex items-center gap-3 bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl px-4 py-2.5 max-w-2xl w-full">
        <img
          src="/logo.png"
          alt="Karya Nirvahak Logo"
          className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="font-extrabold text-sm sm:text-base tracking-wide uppercase text-white">
            Karya <span className="text-amber-300">Nirvahak</span>
          </div>
          <div className="text-[11px] sm:text-xs text-slate-300 truncate">
            Rent Tents, Chairs, Utensils, Function Halls, Catering &amp; Photo Studios Nearby
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0 cursor-pointer transition"
        >
          Enter App
        </button>
      </div>
    </div>
  );
}
