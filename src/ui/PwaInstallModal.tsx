import { useEffect, useRef, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __scDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

type InstallMode = "android" | "ios" | "manual";

const DISMISS_KEY = "sc_pwa_dismissed_v2";
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isMobileDevice(): boolean {
  const ua = navigator.userAgent || "";
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarse && window.innerWidth <= 820);
}

function isDismissedRecently(): boolean {
  try {
    const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return ts > 0 && Date.now() - ts < COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export default function PwaInstallModal({ blocked }: { blocked: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<InstallMode>("android");
  const [installing, setInstalling] = useState(false);
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);
  const autoShownRef = useRef(false);

  // Sync with early global beforeinstallprompt capture & mobile auto-open (strictly disabled on PC)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const preview = params.get("preview-pwa") as InstallMode | null;
    if (preview === "android" || preview === "ios" || preview === "manual") {
      const t = window.setTimeout(() => {
        setMode(preview);
        setOpen(true);
      }, 600);
      return () => window.clearTimeout(t);
    }

    if (isStandalone() || !isMobileDevice()) return;

    const showNativePrompt = () => {
      if (!isMobileDevice() || isStandalone() || isDismissedRecently()) return;
      setMode("android");
      if (!autoShownRef.current) {
        autoShownRef.current = true;
        window.setTimeout(() => {
          setMode("android");
          setOpen(true);
        }, 600);
      } else {
        setOpen(true);
      }
    };

    const syncGlobalPrompt = () => {
      if (!isMobileDevice()) return;
      if (window.__scDeferredPrompt) {
        deferredRef.current = window.__scDeferredPrompt;
        showNativePrompt();
      }
    };

    const onBeforeInstall = (e: Event) => {
      if (!isMobileDevice()) return;
      e.preventDefault();
      const promptEvt = e as BeforeInstallPromptEvent;
      window.__scDeferredPrompt = promptEvt;
      deferredRef.current = promptEvt;
      showNativePrompt();
    };

    const onInstalled = () => {
      window.__scDeferredPrompt = null;
      deferredRef.current = null;
      setInstalling(false);
      setOpen(false);
    };

    // Check immediately if beforeinstallprompt fired before React mounted
    syncGlobalPrompt();

    window.addEventListener("sc-pwa-prompt-ready", syncGlobalPrompt);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    const fallbackTimer = window.setTimeout(() => {
      if (!autoShownRef.current && !isStandalone() && !isDismissedRecently() && isMobileDevice()) {
        autoShownRef.current = true;
        const hasPrompt = Boolean(deferredRef.current || window.__scDeferredPrompt);
        if (!deferredRef.current && window.__scDeferredPrompt) {
          deferredRef.current = window.__scDeferredPrompt;
        }
        setMode(hasPrompt ? "android" : isIOS() ? "ios" : "manual");
        setOpen(true);
      }
    }, 1800);

    return () => {
      window.removeEventListener("sc-pwa-prompt-ready", syncGlobalPrompt);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  if (!open || blocked) return null;

  const close = (saveCooldown = true) => {
    if (saveCooldown) markDismissed();
    setOpen(false);
  };

  const handleInstall = async () => {
    if (installing) return;
    if (mode !== "android") {
      close(true);
      return;
    }
    const promptEvt = deferredRef.current || window.__scDeferredPrompt;
    if (promptEvt) {
      setInstalling(true);
      try {
        await promptEvt.prompt();
        const choice = await promptEvt.userChoice;
        window.__scDeferredPrompt = null;
        deferredRef.current = null;
        if (choice?.outcome === "accepted") {
          close(false);
          return;
        }
      } catch {
        // fall through
      } finally {
        setInstalling(false);
      }
      close(false);
    } else {
      setMode(isIOS() ? "ios" : "manual");
    }
  };

  const isGuide = mode === "ios" || mode === "manual";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sc-pwa-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close(true);
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181008]/72 px-4 py-5"
    >
      {/* Carved Oak Frame */}
      <div
        className="relative w-full max-w-[304px] rounded-[22px] border-[3.5px] border-[#241810] p-3 shadow-[inset_0_2px_0_rgba(255,226,184,0.36),inset_0_-3px_0_rgba(24,14,8,0.5),0_18px_44px_rgba(10,6,3,0.72)]"
        style={{ background: "linear-gradient(180deg, #8A5B36 0%, #6B4426 52%, #472B17 100%)" }}
      >
        {/* Brass Rivets */}
        <span className="pointer-events-none absolute top-[7px] left-[7px] h-2 w-2 rounded-full border-[1.5px] border-[#241810] bg-[radial-gradient(circle_at_32%_32%,#FFE394_0%,#D8A23E_62%,#9A6C1C_100%)]" />
        <span className="pointer-events-none absolute top-[7px] right-[7px] h-2 w-2 rounded-full border-[1.5px] border-[#241810] bg-[radial-gradient(circle_at_32%_32%,#FFE394_0%,#D8A23E_62%,#9A6C1C_100%)]" />
        <span className="pointer-events-none absolute bottom-[7px] left-[7px] h-2 w-2 rounded-full border-[1.5px] border-[#241810] bg-[radial-gradient(circle_at_32%_32%,#FFE394_0%,#D8A23E_62%,#9A6C1C_100%)]" />
        <span className="pointer-events-none absolute right-[7px] bottom-[7px] h-2 w-2 rounded-full border-[1.5px] border-[#241810] bg-[radial-gradient(circle_at_32%_32%,#FFE394_0%,#D8A23E_62%,#9A6C1C_100%)]" />

        {/* Close Button */}
        <button
          type="button"
          aria-label="Tutup"
          onClick={() => close(true)}
          className="absolute -top-3 -right-2.5 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-[#241810] text-lg leading-none font-black text-[#FFF5DC] shadow-[inset_0_2px_0_rgba(255,226,184,0.35),0_3px_0_rgba(24,14,8,0.55)] active:translate-y-0.5"
          style={{ background: "linear-gradient(180deg, #8A5B36 0%, #6B4426 65%, #472B17 100%)" }}
        >
          &times;
        </button>

        {/* Warm Parchment Interior */}
        <div
          className="rounded-[14px] border-[2.5px] border-[#241810] px-[18px] pt-5 pb-4 text-center text-[#241810] shadow-[inset_0_2px_0_rgba(255,253,245,0.8)]"
          style={{ background: "linear-gradient(180deg, #FBF3DE 0%, #F4E6C3 65%, #EAD4A2 100%)" }}
        >
          <img
            src="./pwa/icon-192.png"
            alt="Summon Clash"
            width={84}
            height={84}
            className="mx-auto mb-3 block h-[84px] w-[84px] rounded-[20px] border-[3px] border-[#241810] bg-[#241810] object-cover shadow-[0_5px_0_rgba(36,24,16,0.28)]"
          />

          <h2 id="sc-pwa-title" className="m-0 mb-1.5 font-display text-[22px] leading-tight font-extrabold text-[#241810]">
            Summon Clash
          </h2>
          <p className="mx-auto mb-4 max-w-[224px] text-[13.5px] leading-snug font-bold text-[#5C3D24]">
            Install di HP biar mainnya lebih enak &amp; fullscreen.
          </p>

          {mode === "ios" && (
            <div className="mb-3.5 rounded-[11px] border-2 border-[#241810]/40 bg-[#EED9AA] px-3 py-2.5 text-[12.5px] leading-snug font-extrabold text-[#241810]">
              Ketuk{" "}
              <span
                aria-hidden="true"
                className="mx-0.5 inline-flex h-5 w-5 items-center justify-center rounded-[5px] border-[1.6px] border-[#241810] bg-[#FBF3DE] align-[-4px]"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#241810" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12" />
                  <path d="M8 7l4-4 4 4" />
                  <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
                </svg>
              </span>{" "}
              lalu pilih <strong>Tambah ke Layar Utama</strong>
            </div>
          )}

          {mode === "manual" && (
            <div className="mb-3.5 rounded-[11px] border-2 border-[#241810]/40 bg-[#EED9AA] px-3 py-2.5 text-[12.5px] leading-snug font-extrabold text-[#241810]">
              Ketuk menu <strong>&#8942;</strong> browser &rarr; <strong>Instal aplikasi</strong>
            </div>
          )}

          <button
            type="button"
            disabled={installing}
            onClick={handleInstall}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-[3px] border-[#241810] font-display text-[18px] font-extrabold tracking-wide text-[#FFFDF5] shadow-[inset_0_2.5px_0_rgba(255,250,214,0.8),0_4px_0_#9E6105,0_6px_0_#241810] transition-transform active:translate-y-1 active:shadow-[inset_0_2px_0_rgba(255,250,214,0.65),0_1px_0_#9E6105,0_3px_0_#241810] disabled:opacity-80 disabled:active:translate-y-0"
            style={{
              background: "linear-gradient(180deg, #FFD452 0%, #F5B222 55%, #DC9310 100%)",
              textShadow: "0 2px 0 #241810, 1px 0 0 #241810, -1px 0 0 #241810, 0 -1px 0 #241810",
            }}
          >
            {!isGuide && !installing && (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-[19px] w-[19px] drop-shadow-[0_1.5px_0_#241810]"
              >
                <path d="M12 3v12" />
                <path d="M7 10l5 5 5-5" />
                <path d="M5 19h14" />
              </svg>
            )}
            <span>{installing ? "MENGINSTALL..." : isGuide ? "OKE" : "INSTALL"}</span>
          </button>

          {!isGuide && (
            <button
              type="button"
              onClick={() => close(true)}
              className="mt-2.5 block w-full border-0 bg-transparent pt-1 text-center text-[13px] font-extrabold text-[#7A5838] active:text-[#241810]"
            >
              Nanti
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
