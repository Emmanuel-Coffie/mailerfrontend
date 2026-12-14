import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { clearVisitDrafts, fieldApi, fieldSession, type Me } from "./api";

interface FieldAuth {
  me: Me | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  reload: () => Promise<void>;
}

const Context = createContext<FieldAuth | null>(null);

export function FieldAuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(fieldSession.subscribe, fieldSession.get);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(Boolean(token));

  const reload = useCallback(async () => {
    if (!fieldSession.get()) {
      setMe(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setMe(await fieldApi.me());
    } catch {
      fieldSession.clear();
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token && !me) void reload();
    if (!token) {
      setMe(null);
      setLoading(false);
    }
  }, [token, me, reload]);

  return (
    <Context.Provider
      value={{
        me,
        loading,
        reload,
        login: async (username, password) => {
          await fieldApi.login(username, password);
          setMe(await fieldApi.me());
        },
        logout: () => {
          clearVisitDrafts();
          fieldSession.clear();
          setMe(null);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useFieldAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("useFieldAuth needs FieldAuthProvider");
  return value;
}

/** The signed-in user; only call inside the signed-in part of the app. */
export function useMe() {
  const { me } = useFieldAuth();
  if (!me) throw new Error("Not signed in");
  return me;
}
