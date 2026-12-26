'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowRight, Play, Sparkles, Volume2, VolumeX } from 'lucide-react';

declare global {
  interface Window {
    __knWelcomePlayed?: boolean;
  }
}

export function WelcomeSplash() {
  const pathname = usePathname();
  const [status, setStatus] = useState<'idle' | 'visible' | 'fading' | 'hidden'>('idle');
  const [muted, setMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasStartedRef = useRef(false);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem('kn_welcome_seen', '1');
      window.__knWelcomePlayed = true;
    } catch {
      // ignore storage errors
    }
    setStatus((prev) => {
      if (prev === 'fading' || prev === 'hidden' || prev === 'idle') return prev;
      return 'fading';
    });
  }, []);

  const startIntro = useCallback(() => {
    hasStartedRef.current = false;
    setVideoError(false);
    setMuted(true);
    setProgress(0);
    setStatus('visible');
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.pathname.startsWith('/admin')) {
        setStatus('hidden');
        return;
      }
      if (url.searchParams.get('welcomed') === '1') {
        sessionStorage.setItem('kn_welcome_seen', '1');
        window.__knWelcomePlayed = true;
        url.searchParams.delete('welcomed');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        setStatus('hidden');
        return;
      }

      const isHome = url.pathname === '/' || url.pathname === '';
      if (isHome) {
        if (window.__knWelcomePlayed) {
          setStatus('hidden');
          return;
        }
        window.__knWelcomePlayed = true;
        startIntro();
      } else {
        if (sessionStorage.getItem('kn_welcome_seen') === '1' || window.__knWelcomePlayed) {
          setStatus('hidden');
          return;
        }
        window.__knWelcomePlayed = true;
        startIntro();
      }
    } catch {
      startIntro();
    }
  }, [startIntro]);

  useEffect(() => {
    const onReplay = () => startIntro();
    window.addEventListener('kn-replay-welcome', onReplay);
    return () => window.removeEventListener('kn-replay-welcome', onReplay);
  }, [startIntro]);

  useEffect(() => {
    if (status === 'visible') {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [status]);

  useEffect(() => {
    if (status !== 'fading') return;
    const t = setTimeout(() => setStatus('hidden'), 450);
    return () => clearTimeout(t);
  }, [status]);

  useEffect(() => {
    if (status !== 'visible') return;

    if (videoError) {
      const fallback = setTimeout(() => dismiss(), 2400);
      return () => clearTimeout(fallback);
    }

    const vid = videoRef.current;
    if (vid) {
      // Explicitly set DOM properties so browser autoplay policy never rejects muted playback
      vid.defaultMuted = true;
      vid.muted = muted;
      vid.playsInline = true;
      if (vid.currentTime > 0.2 && !hasStartedRef.current) {
        vid.currentTime = 0;
      }
      const p = vid.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          setVideoError(true);
        });
      }
    }

    const stallGuard = setTimeout(() => {
      if (!hasStartedRef.current) {
        setVideoError(true);
      }
    }, 4500);

    // Video duration is ~10.03s; allow generous headroom for buffering before auto-entering
    const maxTimer = setTimeout(() => {
      dismiss();
    }, 13500);

    return () => {
      clearTimeout(stallGuard);
      clearTimeout(maxTimer);
    };
  }, [status, videoError, muted, dismiss]);

  if (pathname?.startsWith('/admin') || status === 'idle' || status === 'hidden') return null;

  return (
    <div
      data-no-translate="true"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-4 transition-opacity duration-500 ${
        status === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top Controls */}
      <div className="w-full max-w-2xl flex items-center justify-between mb-3 px-1">
        <div className="inline-flex items-center gap-2 bg-white/10 border border-amber-300/30 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-amber-300">
          <Sparkles className="w-3.5 h-3.5" />
          Welcome to Karya Nirvahak
        </div>
        <div className="flex items-center gap-2">
          {!videoError && (
            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                if (videoRef.current) {
                  videoRef.current.muted = next;
                }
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

      {/* Center Stage: Welcome Animation Video or Animated Logo Fallback */}
      <div className="relative w-full max-w-2xl rounded-3xl overflow-hidden border-2 border-amber-300/35 keep-white-bg shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
        {!videoError ? (
          <>
            <video
              ref={videoRef}
              src="/welcome.mp4"
              poster="/logo.png"
              autoPlay
              muted
              playsInline
              preload="auto"
              onPlaying={() => {
                hasStartedRef.current = true;
              }}
              onTimeUpdate={() => {
                const vid = videoRef.current;
                if (vid && vid.duration > 0) {
                  setProgress(Math.min(100, Math.round((vid.currentTime / vid.duration) * 100)));
                }
              }}
              onEnded={dismiss}
              onError={() => setVideoError(true)}
              className="w-full max-h-[62vh] object-contain keep-white-bg block"
            />
            <div className="h-1.5 w-full bg-slate-200">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-600 transition-all duration-150"
                style={{ width: `${Math.max(4, progress)}%` }}
              />
            </div>
          </>
        ) : (
          <div className="py-12 px-6 flex flex-col items-center justify-center keep-white-bg">
            <img
              src="/logo.png"
              alt="Karya Nirvahak"
              className="w-44 h-44 sm:w-56 sm:h-56 object-contain animate-pulse drop-shadow-lg"
            />
            <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              <Play className="w-3.5 h-3.5" /> Entering Marketplace...
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tagline Strip */}
      <div className="mt-4 flex items-center gap-3 bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl px-4 py-2.5 max-w-2xl w-full">
        <img
          src="/logo.png"
          alt="Karya Nirvahak Logo"
          className="w-10 h-10 rounded-xl object-contain keep-white-bg p-0.5 shrink-0"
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
