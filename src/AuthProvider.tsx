import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import type { User } from "firebase/auth";
import {
  signUp as authSignUp,
  signIn as authSignIn,
  signOutUser,
  resetPassword as authResetPassword,
  reauthenticate,
  changePassword as authChangePassword,
  deleteAccount as authDeleteAccount,
  onAuthChange,
} from "./store/authStore";
import { prepareAccount, resetAccountSetup } from "./store/accountSetup";
import { deleteAllUserData } from "./store/firestoreService";
import {
  invalidateProfileCache,
  resetProfileStore,
  setClosingAccount,
} from "./store/profileStore";
import {
  forgetAccount,
  forgetCopies,
  resetDataStore,
  syncCurrentProfile,
} from "./store/teethStore";

/** Nothing of one account may be visible to, or saved into, another */
function resetAccountState(): void {
  resetDataStore();
  resetProfileStore();
  resetAccountSetup();
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
  resetPassword: async () => {},
  changePassword: async () => {},
  deleteAccount: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthChange((u) => {
      resetAccountState();
      // In the background: the app must open offline too
      if (u) prepareAccount(u.uid, u.email ?? "");
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleSignIn = useCallback(async (email: string, password: string) => {
    await authSignIn(email, password);
  }, []);

  const handleSignUp = useCallback(async (email: string, password: string) => {
    await authSignUp(email, password);
  }, []);

  const handleSignOut = useCallback(async () => {
    const uid = user?.uid;
    await signOutUser();
    if (uid) await forgetCopies(uid);
  }, [user]);

  const handleResetPassword = useCallback(async (email: string) => {
    await authResetPassword(email);
  }, []);

  const handleChangePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await authChangePassword(currentPassword, newPassword);
    },
    [],
  );

  const handleDeleteAccount = useCallback(
    async (password: string) => {
      const u = user;
      if (!u) throw new Error("Not authenticated");
      await reauthenticate(password);
      setClosingAccount(true);
      resetDataStore();
      try {
        await deleteAllUserData(u.uid);
        await authDeleteAccount();
        await forgetAccount(u.uid);
      } catch (e) {
        // Still signed in: go on with whatever is left
        setClosingAccount(false);
        invalidateProfileCache();
        prepareAccount(u.uid, u.email ?? "");
        void syncCurrentProfile();
        throw e;
      }
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn: handleSignIn,
      signUp: handleSignUp,
      signOut: handleSignOut,
      resetPassword: handleResetPassword,
      changePassword: handleChangePassword,
      deleteAccount: handleDeleteAccount,
    }),
    [
      user,
      loading,
      handleSignIn,
      handleSignUp,
      handleSignOut,
      handleResetPassword,
      handleChangePassword,
      handleDeleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
