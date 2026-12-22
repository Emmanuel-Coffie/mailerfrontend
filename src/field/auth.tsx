import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  clearVisitDrafts,
  fieldApi,
  fieldSession,
  normalizeError,
  type Me,
} from "./api";
import { forgetPush } from "./push";
import type { ApiError } from "../api/types";

interface FieldAuth {
  me: Me | null;
  loading: boolean;
  /** Why the account could not be loaded, when the session itself is still valid. */
  problem: ApiError | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  reload: () => Promise<void>;
}

const Context = createContext<FieldAuth | null>(null);

export function FieldAuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(fieldSession.subscribe, fieldSession.get);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [problem, setProblem] = useState<ApiError | null>(null);

  const reload = useCallback(async () => {
    if (!fieldSession.get()) {
      setMe(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setProblem(null);
    try {
      setMe(await fieldApi.me());
    } catch (err) {
      const parsed = normalizeError(err);
      setMe(null);
      // Only an ended or refused session signs someone out; no signal or a busy
      // server keeps them signed in so they can simply try again.
      if (parsed.kind === "session" || parsed.kind === "permission") {
        fieldSession.clear();
      } else {
        setProblem(parsed);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token && !me && !problem) void reload();
    if (!token) {
      // However the session ended, a signed-out phone must not keep showing messages.
      void forgetPush();
      setMe(null);
      setLoading(false);
    }
  }, [token, me, problem, reload]);

  return (
    <Context.Provider
      value={{
        me,
        loading,
        problem,
        reload,
        login: async (username, password) => {
          await fieldApi.login(username, password);
          setMe(await fieldApi.me());
        },
        logout: () => {
          clearVisitDrafts();
          setProblem(null);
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
