import { useId, useRef, useState } from "react";
import { loginAsAdmin } from "../../api.js";
import { card, inFieldButton, primaryButton, textField } from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import AppLogo from "../AppLogo.jsx";
import FieldError from "../forms/FieldError.jsx";
import { EyeIcon, EyeOffIcon } from "../icons.jsx";
import Notice from "../Notice.jsx";

// A wrong password gets 401. After 20 wrong ones the server sends 429, with the wait time in its message.
function loginErrorMessage(error) {
  if (error.status === 401) {
    return "Wrong password. Check it and try again.";
  }
  return error.message;
}

// notice: a message from the page, for example that the session ended.
// headingRef: the heading, so the page can give it the focus.
export default function LoginForm({ notice, headingRef, onLogin }) {
  const [password, setPassword] = useState("");
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const [isSending, setIsSending] = useState(false);
  // A message under the field, when the admin sends it blank.
  const [passwordError, setPasswordError] = useState(null);
  const [loginError, setLoginError] = useState(null);
  const passwordField = useRef(null);
  const passwordId = useId();
  const passwordErrorId = useId();
  const loginErrorId = useId();

  function handlePasswordChange(event) {
    setPassword(event.target.value);
    setPasswordError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoginError(null);
    if (password === "") {
      setPasswordError("Write the password first.");
      passwordField.current.focus();
      return;
    }

    setIsSending(true);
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
    // noValidate: the form shows its own message under the field, not the browser's bubble.
    <form
      noValidate
      onSubmit={handleSubmit}
      className={`${card} flex w-full max-w-sm flex-col gap-5`}
    >
      <header className="flex flex-col items-center gap-3 text-center">
        <AppLogo className="size-12" />
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-4xl font-extrabold tracking-tight outline-none"
        >
          Admin
        </h1>
        <p className="text-balance text-muted">
          Add and remove dilemmas, and read the players' suggestions and reports.
        </p>
      </header>

      {notice && <Notice>{notice}</Notice>}

      <div className="flex flex-col gap-2">
        <label htmlFor={passwordId} className="font-semibold">
          Password
        </label>
        <div className="relative">
          <input
            id={passwordId}
            ref={passwordField}
            type={isPasswordShown ? "text" : "password"}
            required
            readOnly={isSending}
            autoComplete="current-password"
            aria-invalid={passwordError !== null || loginError?.status === 401}
            aria-describedby={`${passwordErrorId} ${loginErrorId}`}
            className={`${textField} pr-14`}
            value={password}
            onChange={handlePasswordChange}
          />
          <button
            type="button"
            aria-label={isPasswordShown ? "Hide password" : "Show password"}
            title={isPasswordShown ? "Hide password" : "Show password"}
            className={inFieldButton}
            onClick={() => setIsPasswordShown(!isPasswordShown)}
          >
            {/* Show what the button does: the open eye shows, the crossed eye hides. */}
            {isPasswordShown ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
        <FieldError id={passwordErrorId} message={passwordError} />
      </div>

      {loginError && (
        <Notice tone="error">
          <span id={loginErrorId}>{loginErrorMessage(loginError)}</span>
        </Notice>
      )}

      <ActionButton
        type="submit"
        className={`${primaryButton} w-full`}
        isBusy={isSending}
        label="Log in"
        busyLabel="Logging in…"
      />
    </form>
  );
}
