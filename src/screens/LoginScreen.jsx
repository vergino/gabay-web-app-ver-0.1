import { useState } from "react";
import { actions } from "../lib/store.js";

export default function LoginScreen() {
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const valid = name.trim() && consent;

  const submit = (e) => {
    e.preventDefault();
    if (valid) actions.login(name.trim(), consent);
  };

  return (
    <form className="login" onSubmit={submit}>
      <h1 className="brand">GABAY</h1>
      <p className="subtitle">AI Location Assistance para sa mga Komuter</p>
      <label className="field">
        <span>Pangalan / Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        Payag sa location data / Consent to location use
      </label>
      <button className="btn" type="submit" disabled={!valid}>Simulan ang Biyahe / Start</button>
    </form>
  );
}
