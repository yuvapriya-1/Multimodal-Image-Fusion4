import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth, authDisabled, firebaseConfigured } from "@/lib/firebase";
import { useI18n } from "./I18nContext";

const DEV_USER = { uid: "dev-user", email: null, displayName: "Dev User", emailVerified: false, lastSignIn: null };
const AuthContext = createContext(null);

const toAppUser = (u) => ({
  uid: u.uid,
  email: u.email,
  displayName: u.displayName,
  emailVerified: u.emailVerified,
  lastSignIn: u.metadata.lastSignInTime ?? null,
});

const ERROR_KEYS = {
  "auth/invalid-credential": "auth.err.invalid",
  "auth/wrong-password": "auth.err.invalid",
  "auth/user-not-found": "auth.err.invalid",
  "auth/invalid-email": "auth.err.email",
  "auth/email-already-in-use": "auth.err.exists",
  "auth/weak-password": "auth.err.weak",
  "auth/too-many-requests": "auth.err.many",
  "auth/network-request-failed": "auth.err.network",
  "auth/popup-closed-by-user": "auth.err.closed",
  "auth/cancelled-popup-request": "auth.err.closed",
  "auth/popup-blocked": "auth.err.blocked",
  "auth/operation-not-allowed": "auth.err.disabled",
  "auth/unauthorized-domain": "auth.err.domain",
};

/** Firebase error → message in the current language. */
export function useAuthError() {
  const { t } = useI18n();
  return useCallback(
    (err) => {
      const key = ERROR_KEYS[err?.code];
      return key ? t(key) : err?.message || t("common.somethingWrong");
    },
    [t],
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(authDisabled ? DEV_USER : null);
  const [loading, setLoading] = useState(!authDisabled && firebaseConfigured);

  useEffect(() => {
    if (authDisabled || !auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u ? toAppUser(u) : null);
      setLoading(false);
    });
  }, []);

  const need = () => {
    if (!auth) throw new Error("Firebase is not configured. Fill in the VITE_FIREBASE_* values in .env.");
    return auth;
  };

  const signIn = useCallback(async (email, password) => {
    await signInWithEmailAndPassword(need(), email.trim(), password);
  }, []);

  const signUp = useCallback(async (name, email, password) => {
    const cred = await createUserWithEmailAndPassword(need(), email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
      setUser(toAppUser(cred.user)); // onAuthStateChanged does not fire for profile changes
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(need(), new GoogleAuthProvider());
  }, []);

  const resetPassword = useCallback(async (email) => {
    await sendPasswordResetEmail(need(), email.trim());
  }, []);

  const updateName = useCallback(async (name) => {
    if (authDisabled) {
      setUser((u) => ({ ...u, displayName: name.trim() }));
      return;
    }
    const a = need();
    if (!a.currentUser) return;
    await updateProfile(a.currentUser, { displayName: name.trim() });
    setUser(toAppUser(a.currentUser));
  }, []);

  const logout = useCallback(async () => {
    if (auth) await signOut(auth);
    if (authDisabled) return;
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      misconfigured: !authDisabled && !firebaseConfigured,
      devMode: authDisabled,
      signIn,
      signUp,
      signInWithGoogle,
      resetPassword,
      updateName,
      logout,
    }),
    [user, loading, signIn, signUp, signInWithGoogle, resetPassword, updateName, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}

function FullScreenSpinner() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }} role="status" aria-label="Loading">
      <div className="spinner" />
    </div>
  );
}

/** Wrap routes that need a signed-in user. */
export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

/** Wrap /login and /signup so signed-in users go straight to the app. */
export function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenSpinner />;
  if (user) {
    const from = location.state?.from;
    return <Navigate to={from && from.startsWith("/app") ? from : "/app"} replace />;
  }
  return children;
}
