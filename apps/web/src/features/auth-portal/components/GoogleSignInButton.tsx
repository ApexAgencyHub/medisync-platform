"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/shared/i18n/locale-store";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with";
              shape?: "rectangular" | "pill";
              width?: number;
            },
          ) => void;
        };
      };
    };
  }
}

export interface GoogleSignInButtonProps {
  disabled?: boolean;
  onCredential: (idToken: string) => Promise<void> | void;
  onUnconfiguredNotice?: (message: string) => void;
}

/**
 * Renders an official Google Identity Services button when
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID is configured, or an explicit fail-closed
 * configuration notice when running offline without GCP OAuth credentials.
 */
export function GoogleSignInButton({
  disabled = false,
  onCredential,
}: GoogleSignInButtonProps) {
  const { locale } = useLocale();
  const googleCopy =
    locale === "ar"
      ? {
          aria: "المتابعة عبر حساب جوجل",
          loading: "جاري تحميل خدمة تسجيل الدخول بجوجل…",
          unconfigured:
            "يتطلب تسجيل الدخول بجوجل ضبط معرف OAuth في إعدادات الخادم. استعمل رقم الهاتف أو البريد الإلكتروني أعلاه للدخول الفوري.",
          cta: "المتابعة عبر جوجل (للمرضى والمرافقين)",
          envHintPrefix: "قم بإعداد",
          envHintAnd: "و",
          envHintSuffix: "لتفعيل الدخول المباشر بجوجل.",
        }
      : locale === "fr"
        ? {
            aria: "Continuer avec Google",
            loading: "Chargement de la vérification Google…",
            unconfigured:
              "La connexion Google nécessite NEXT_PUBLIC_GOOGLE_CLIENT_ID et GOOGLE_CLIENT_ID en production. Utilisez votre téléphone ou e-mail ci-dessus pour un accès immédiat.",
            cta: "Continuer avec Google (Patients & Aidants)",
            envHintPrefix: "Configurez",
            envHintAnd: "et",
            envHintSuffix: "pour activer OAuth en direct.",
          }
        : {
            aria: "Continue with Google",
            loading: "Loading Google Identity verification…",
            unconfigured:
              "Google Sign-In requires NEXT_PUBLIC_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID to be set in deployment env. Use Phone Number or Email right above for instant patient access.",
            cta: "Continue with Google (Patient & Caregiver)",
            envHintPrefix: "Configure",
            envHintAnd: "&",
            envHintSuffix: "for live OAuth.",
          };
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? "";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    const mountButton = () => {
      if (cancelled || !containerRef.current || !window.google?.accounts?.id) {
        return;
      }
      containerRef.current.innerHTML = "";
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) {
            void onCredential(response.credential);
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: 340,
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      mountButton();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener("load", mountButton);
      return () => {
        cancelled = true;
        existing.removeEventListener("load", mountButton);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", mountButton);
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      script.removeEventListener("load", mountButton);
    };
  }, [clientId, onCredential]);

  if (!clientId) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div
        ref={containerRef}
        aria-label={googleCopy.aria}
        className={`flex min-h-11 items-center justify-center ${
          disabled ? "pointer-events-none opacity-60" : ""
        }`}
      />
      {!gsiReady ? (
        <p className="mt-2 text-center text-xs text-slate-600">
          {googleCopy.loading}
        </p>
      ) : null}
    </div>
  );
}
