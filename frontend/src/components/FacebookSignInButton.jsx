import { useEffect, useRef, useState } from "react";
import axiosInstance from "../api/axios";

// "Continue with Facebook" — shared by the Login and Register screens
// (Wesley, 9 Dec 2026). Facebook JS SDK login flow: the page loads
// Facebook's SDK, renders the OFFICIAL Facebook login button, and
// sends the user access token to POST /auth/facebook. The backend
// verifies the token against the Graph API (/me + /debug_token) and
// only trusts the verified id/name/email Facebook returns — no
// client-sent email is ever trusted, and no Facebook token is ever
// stored (only the Facebook user id, facebookId, is kept).
//
// The App ID is NOT baked into the frontend: the button asks the
// backend (GET /auth/facebook/config) whether Facebook sign-in is
// set up. Until Wesley creates a Facebook App (Facebook Login
// product, authorized origin https://tap-in-frontend.onrender.com) and
// sets FACEBOOK_APP_ID + FACEBOOK_APP_SECRET on the backend, the
// button shows the backend's clean "not set up yet" error and
// password login/signup keep working exactly as before. If
// Facebook's script fails to load (offline/blocked), the button
// degrades to a plain note instead of breaking the page.
const FB_SDK_URL = "https://connect.facebook.net/en_US/sdk.js";
const FB_GRAPH_VERSION = "v19.0";

let fbLoadPromise = null;
function loadFbSdk(appId) {
  if (typeof window !== "undefined" && window.FB) {
    return Promise.resolve(true);
  }
  if (!fbLoadPromise) {
    fbLoadPromise = new Promise((resolve) => {
      const existing = document.querySelector(`script[src="${FB_SDK_URL}"]`);
      if (existing) {
        existing.addEventListener("load", () => resolve(true));
        existing.addEventListener("error", () => resolve(false));
        return;
      }
      // The SDK calls window.fbAsyncInit when it is ready.
      window.fbAsyncInit = function () {
        try {
          window.FB.init({
            appId,
            cookie: true,
            xfbml: true,
            version: FB_GRAPH_VERSION
          });
          resolve(true);
        } catch (e) {
          resolve(false);
        }
      };
      const script = document.createElement("script");
      script.src = FB_SDK_URL;
      script.async = true;
      script.defer = true;
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }
  return fbLoadPromise;
}

// The Facebook "f" mark, drawn as an inline SVG (the white "f" from
// Facebook's own sign-in button, on the Facebook blue).
function FacebookF() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        fill="#ffffff"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  );
}

export default function FacebookSignInButton({ onSuccess, onTwoFactor, referralCode }) {
  const [status, setStatus] = useState("loading"); // loading | ready | unconfigured | sdk-failed
  const [appId, setAppId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [xfbmlFailed, setXfbmlFailed] = useState(false);
  const buttonRef = useRef(null);
  const renderedRef = useRef(false);
  const mountedRef = useRef(true);
  // The Facebook callbacks are registered once (the SDK calls a
  // global function name) — they must always see the latest props
  // (the referral code is set after mount), so keep them in a ref
  // instead of closing over the first render.
  const latestRef = useRef({ onSuccess, onTwoFactor, referralCode });
  latestRef.current = { onSuccess, onTwoFactor, referralCode };

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get("/auth/facebook/config")
      .then((res) => {
        if (cancelled || !mountedRef.current) return;
        if (res.data?.configured && res.data?.appId) {
          setAppId(res.data.appId);
          setStatus("ready");
        } else {
          setStatus("unconfigured");
        }
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) setStatus("unconfigured");
      });
    return () => { cancelled = true; };
  }, []);

  const sendTokenToBackend = async (accessToken) => {
    setError("");
    setBusy(true);
    const { onSuccess: latestOnSuccess, onTwoFactor: latestOnTwoFactor, referralCode: latestReferral } = latestRef.current;
    try {
      const res = await axiosInstance.post("/auth/facebook", {
        accessToken,
        ...(latestReferral ? { referralCode: latestReferral } : {})
      });
      if (res.data?.success) {
        latestOnSuccess?.(res.data);
      } else if (res.data?.twoFactorRequired) {
        latestOnTwoFactor?.(res.data);
      } else {
        setError(res.data?.error || "Facebook sign-in didn't work — try again.");
      }
    } catch (err) {
      setError(err.response?.data?.error || "Facebook sign-in didn't work — try again.");
    } finally {
      setBusy(false);
    }
  };

  // Facebook calls the global function named in data-onlogin after
  // the member taps the official button. Check the login status and
  // send the access token to the backend when connected.
  useEffect(() => {
    window.tapinFacebookLogin = () => {
      try {
        if (!window.FB) return;
        window.FB.getLoginStatus((response) => {
          if (response?.status === "connected" && response.authResponse?.accessToken) {
            sendTokenToBackend(response.authResponse.accessToken);
          } else {
            setError("Facebook sign-in didn't finish — try again.");
          }
        });
      } catch (e) {
        setError("Facebook sign-in didn't work — try again.");
      }
    };
    return () => { delete window.tapinFacebookLogin; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback button (when the official button doesn't render): call
  // FB.login directly for the same public_profile + email scopes.
  const handleFallbackLogin = () => {
    setError("");
    if (!window.FB) {
      setStatus("sdk-failed");
      return;
    }
    window.FB.login(
      (response) => {
        if (response?.status === "connected" && response.authResponse?.accessToken) {
          sendTokenToBackend(response.authResponse.accessToken);
        } else {
          setError("Facebook sign-in didn't finish — try again.");
        }
      },
      { scope: "public_profile,email" }
    );
  };

  // Once configured, load the SDK and render the official Facebook
  // button. If the official button doesn't appear (blocked XFBML),
  // fall back to the styled button above.
  useEffect(() => {
    if (status !== "ready" || !appId || renderedRef.current) return;
    let cancelled = false;
    loadFbSdk(appId).then((loaded) => {
      if (cancelled || !mountedRef.current) return;
      if (!loaded || !window.FB) {
        setStatus("sdk-failed");
        return;
      }
      try {
        if (buttonRef.current) {
          window.FB.XFBML.parse(buttonRef.current);
          renderedRef.current = true;
          // Give the official button a moment to render; if nothing
          // appeared, show the fallback button instead.
          setTimeout(() => {
            if (!mountedRef.current) return;
            if (buttonRef.current && !buttonRef.current.querySelector("iframe")) {
              setXfbmlFailed(true);
            }
          }, 3000);
        }
      } catch (e) {
        setStatus("sdk-failed");
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, appId]);

  // Not configured yet: the button is still shown (so the option is
  // visible), and tapping it asks the backend — which answers with
  // its clean "not set up yet" error. Password login/signup below
  // are untouched.
  const handleUnconfiguredClick = async () => {
    setError("");
    setBusy(true);
    try {
      await axiosInstance.post("/auth/facebook", { accessToken: "" });
      setError("Facebook sign-in isn't set up yet.");
    } catch (err) {
      setError(err.response?.data?.error || "Facebook sign-in isn't set up yet.");
    } finally {
      setBusy(false);
    }
  };

  const fallbackBtnStyle = {
    width: "100%", padding: 12, borderRadius: 8, background: "#1877F2",
    border: "none", color: "#ffffff", fontSize: 16, fontWeight: 600,
    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10
  };

  return (
    <div style={{ marginBottom: 15 }}>
      {status === "loading" && (
        <div style={{ width: "100%", padding: 12, borderRadius: 8, background: "#2b2d31", color: "#aaa", fontSize: 14, textAlign: "center" }}>
          Checking Facebook sign-in…
        </div>
      )}

      {status === "ready" && !xfbmlFailed && (
        <div ref={buttonRef} style={{ display: "flex", justifyContent: "center", minHeight: 40 }}>
          {/* The official Facebook button renders here. */}
          <div
            className="fb-login-button"
            data-width="320"
            data-size="large"
            data-button-type="continue_with"
            data-layout="default"
            data-auto-logout-link="false"
            data-use-continue-as="true"
            data-scope="public_profile,email"
            data-onlogin="tapinFacebookLogin"
          />
        </div>
      )}

      {status === "ready" && xfbmlFailed && (
        <button type="button" onClick={handleFallbackLogin} disabled={busy} style={{ ...fallbackBtnStyle, opacity: busy ? 0.6 : 1 }}>
          <FacebookF /> {busy ? "Checking…" : "Continue with Facebook"}
        </button>
      )}

      {status === "sdk-failed" && (
        <>
          <button type="button" disabled style={{ ...fallbackBtnStyle, opacity: 0.6, cursor: "not-allowed" }}>
            <FacebookF /> Continue with Facebook
          </button>
          <p style={{ color: "#ffce54", fontSize: 13, marginTop: 8, textAlign: "center" }}>
            Facebook sign-in couldn&apos;t load — check your connection, or use your password below.
          </p>
        </>
      )}

      {status === "unconfigured" && (
        <button type="button" onClick={handleUnconfiguredClick} disabled={busy} style={{ ...fallbackBtnStyle, opacity: busy ? 0.6 : 1 }}>
          <FacebookF /> {busy ? "Checking…" : "Continue with Facebook"}
        </button>
      )}

      {error && <p style={{ color: "#ff6b6b", marginTop: 10, fontSize: 14, textAlign: "center" }}>{error}</p>}

      {status !== "loading" && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 15 }}>
          <div style={{ flex: 1, height: 1, background: "#333" }} />
          <span style={{ color: "#aaa", fontSize: 13 }}>or</span>
          <div style={{ flex: 1, height: 1, background: "#333" }} />
        </div>
      )}
    </div>
  );
}
