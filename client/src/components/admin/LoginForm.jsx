import { useRef, useState } from "react";
import { loginAsAdmin } from "../../api.js";
import Notice from "../Notice.jsx";
import { card, primaryButton, textField } from "../styles.js";

// A wrong password gets 401. After 5 wrong ones the server sends 429, with the wait time in its message.
function loginErrorMessage(error) {
  if (error.status === 401) {
    return "Wrong password. Check it and try again.";
  }
  return error.message;
}

// notice: a message from the page, for example that the session ended.
export default function LoginForm({ notice, onLogin }) {
  const [password, setPassword] = useState("");
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const passwordField = useRef(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSending(true);
    setLoginError(null);
    try {
      await loginAsAdmin(password);
      onLogin();
    } catch (error) {
      setLoginError(error);
      setIsSending(false);
      // Select the password, so the admin can type it again at once.
      passwordField.current.focus();
      passwordField.current.select();
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${card} flex w-full max-w-sm flex-col gap-5`}>
      <header className="flex flex-col items-center gap-3 text-center">
        <img src="/favicon.svg" alt="" className="logo-tile size-12" />
        <h1 className="text-4xl font-extrabold tracking-tight">Admin</h1>
        <p className="text-balance text-muted">
          Add and remove dilemmas, and read the players' suggestions.
        </p>
      </header>

      {notice && <Notice>{notice}</Notice>}

      <div className="flex flex-col gap-2">
        <label htmlFor="admin-password" className="font-semibold">
          Password
        </label>
        <div className="relative">
          <input
            id="admin-password"
            ref={passwordField}
            type={isPasswordShown ? "text" : "password"}
            required
            autoComplete="current-password"
            aria-invalid={loginError?.status === 401}
            className={`${textField} pr-20`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            aria-label={isPasswordShown ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 rounded-r-xl px-4 text-sm font-semibold text-muted transition hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            onClick={() => setIsPasswordShown(!isPasswordShown)}
          >
            {isPasswordShown ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {loginError && <Notice tone="error">{loginErrorMessage(loginError)}</Notice>}

      <button type="submit" className={`${primaryButton} w-full`} disabled={isSending}>
        {isSending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
