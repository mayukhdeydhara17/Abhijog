import GoogleSignIn from "./GoogleSignIn.jsx";

export default function AuthBar({ user, view, onView, onCredential, onSignOut, error }) {
  return (
    <nav className="authbar" aria-label="Account">
      {user ? (
        <>
          <div className="who">
            {user.picture && <img src={user.picture} alt="" referrerPolicy="no-referrer" />}
            <span>{user.name || user.email}</span>
          </div>
          <div className="authactions">
            <button className="ghost" aria-pressed={view === "home"} onClick={() => onView("home")}>New complaint</button>
            <button className="ghost" aria-pressed={view === "mine"} onClick={() => onView("mine")}>My complaints</button>
            <button className="ghost" onClick={onSignOut}>Sign out</button>
          </div>
        </>
      ) : (
        <>
          <GoogleSignIn onCredential={onCredential} />
          <span className="authnote">Sign in to send complaints to the department and track them.</span>
        </>
      )}
      {error && <p className="status error" role="alert">{error}</p>}
    </nav>
  );
}
