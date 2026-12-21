import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";

const FOCUS = "focus-visible:outline-[6px] focus-visible:outline-ps-orange";
const FIELD = `w-full min-h-11 px-4 rounded-[10px] border-2 border-ps-border bg-white text-base text-ps-text ${FOCUS}`;

/** Wrong email or password, as opposed to a dropped connection. */
const WRONG_LOGIN = ["auth/invalid-credential", "auth/invalid-email", "auth/user-not-found", "auth/wrong-password", "auth/user-disabled"];

/**
 * The page a voice recorder signs in on before teacher mode opens.
 * Recordings save only for a signed-in recorder (see storage.rules), so nothing else shows until then.
 */
export default function RecorderSignIn({ auth, logo, appName }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(WRONG_LOGIN.includes(err.code)
        ? "That email and password don't match. Try again."
        : "Couldn't sign in. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-ps-bg font-sans text-ps-text">
      <header className="bg-teal-light border-b-4 border-header-bg">
        <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3">
          <img src={logo} alt="" className="w-11 h-11 shrink-0" />
          <h1 className="text-2xl sm:text-[28px] font-bold text-ps-dark-teal leading-tight whitespace-nowrap">{appName}</h1>
        </div>
      </header>
      <main className="px-4 py-6">
        <form onSubmit={signIn} className="max-w-sm mx-auto bg-white rounded-3xl border-2 border-ps-border p-6 flex flex-col gap-4">
          <h2 className="text-2xl font-bold text-ps-blue">Sign in to record</h2>
          <label className="flex flex-col gap-1 font-bold">
            Email
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
          </label>
          <label className="flex flex-col gap-1 font-bold">
            Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
          </label>
          <p role="alert" className="text-danger-text font-bold empty:hidden">{error}</p>
          <button type="submit" aria-disabled={busy || undefined} className={`min-h-11 px-6 rounded-[10px] bg-ps-green text-white font-bold aria-disabled:opacity-50 ${FOCUS}`}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </main>
    </div>
  );
}
