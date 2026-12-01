import { useRef, useState } from "react";
import Modal from "../components/Modal.jsx";
import { runAiTest } from "../lib/ai.js";
import { useTheme } from "../lib/theme.js";
import { actions, allSaved, allTrips, useStore } from "../lib/store.js";

function makeAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Please choose a valid image file."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 320;
        const scale = Math.min(size / img.width, size / img.height, 1);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileScreen() {
  const s = useStore();
  const { theme, set: setTheme } = useTheme();
  const saved = allSaved(s), trips = allTrips(s);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [editName, setEditName] = useState(s.profileName || s.userName || "");
  const [email, setEmail] = useState(s.email || "");
  const [phone, setPhone] = useState(s.phone || "");
  const [results, setResults] = useState(null);
  const [profileNotice, setProfileNotice] = useState("");
  const photoInput = useRef(null);
  const passed = results?.filter((r) => r.pass).length ?? 0;
  const savePlace = () => { actions.addSaved(name.trim()); setName(""); setShowAdd(false); };
  const saveProfile = () => {
    if (!editName.trim()) { setProfileNotice("Please enter your display name."); return; }
    actions.updateProfile({ profileName: editName.trim(), userName: editName.trim(), email: email.trim(), phone: phone.trim() });
    setProfileNotice("Profile details saved.");
  };
  const changePhoto = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setProfileNotice("Choose an image file for your profile photo."); return; }
    if (file.size > 8 * 1024 * 1024) { setProfileNotice("Choose an image smaller than 8 MB."); return; }
    try { const profilePhoto = await makeAvatarDataUrl(file); actions.updateProfile({ profilePhoto }); setProfileNotice("Profile picture updated."); }
    catch (error) { setProfileNotice(error.message); }
  };

  return (
    <div className="page profile-page">
      <div className="profile-hero card">
        <div className="profile-avatar-wrap">
          {s.profilePhoto ? <img className="profile-avatar" src={s.profilePhoto} alt="Your profile" /> : <div className="profile-avatar profile-avatar-placeholder" aria-label="No profile picture">{(s.profileName || s.userName || "G").trim().charAt(0).toUpperCase()}</div>}
          <button className="avatar-edit" type="button" onClick={() => photoInput.current?.click()} aria-label="Change profile picture">✎</button>
          <input ref={photoInput} className="visually-hidden" type="file" accept="image/*" onChange={e => changePhoto(e.target.files?.[0])} />
        </div>
        <div className="profile-hero-copy"><div className="title big">{s.profileName || s.userName || "Commuter"}</div><div className="muted small">GABAY commuter account</div><button className="link profile-photo-link" type="button" onClick={() => photoInput.current?.click()}>Change profile picture</button></div>
      </div>

      <section className="card profile-details">
        <div className="row between"><h3 className="profile-section-title">Personal information</h3><span className="badge ok">Account</span></div>
        <label className="field"><span>Display name</span><input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Your name" /></label>
        <label className="field"><span>Email address (optional)</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
        <label className="field"><span>Phone number (optional)</span><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="09xx xxx xxxx" /></label>
        <button className="btn" type="button" onClick={saveProfile}>Save profile</button>
        {profileNotice && <p className="muted small" role="status">{profileNotice}</p>}
      </section>

      <label className="row between card profile-setting"><span><strong>Location consent</strong><small className="muted">Allow GABAY to use device location when requested</small></span><input type="checkbox" role="switch" checked={s.consent} onChange={(e) => actions.setConsent(e.target.checked)} /></label>
      <section className="card"><h4 className="h">Wika / Language</h4><div className="chips">{[["en", "English"], ["tl", "Filipino"]].map(([k, label]) => <button key={k} className={"chip" + (s.lang === k ? " on" : "")} onClick={() => actions.setLang(k)}>{label}</button>)}</div></section>
      <section className="card"><h4 className="h">Tema / Theme</h4><div className="chips">{[["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([k, label]) => <button key={k} className={"chip" + (theme === k ? " on" : "")} onClick={() => setTheme(k)}>{label}</button>)}</div></section>

      <section className="card"><h4 className="h">Mga Naka-save na Lugar / Saved Places</h4><div className="chips wrap">{saved.map((p) => <span key={p.name} className="chip">{p.name}</span>)}<button className="link" onClick={() => setShowAdd(true)}>+ Add</button></div></section>
      <section><h4 className="h">Trip History</h4>{trips.length ? trips.map((t) => <div key={t.id} className="card row profile-trip"><div className="grow"><div className="title">{t.dest}</div><div className="muted small">{t.fare == null ? "Personal vehicle" : `₱${t.fare}`} • ~{t.minutes} min • {t.time}</div></div><span aria-label={`${t.rating || 0} of 5 stars`}>{t.rating ? "★".repeat(t.rating) + "☆".repeat(5 - t.rating) : "—"}</span></div>) : <p className="muted small">Your completed trips will appear here.</p>}</section>

      <section className="card"><h4 className="h">AI Module — Accuracy Test (Chapter 3)</h4><button className="btn secondary" onClick={() => setResults(runAiTest())}>Run AI Accuracy Test</button>{results && <div className="card profile-test-results"><div className="title">Intent accuracy: {passed}/{results.length} ({Math.round((passed * 100) / results.length)}%)</div>{results.map((r) => <div key={r.q} className="small">{r.pass ? "✓" : "✗"} {r.q}</div>)}</div>}</section>

      <button className="btn logout-button" type="button" onClick={() => { if (window.confirm("Log out of GABAY?")) actions.logout(); }}>Log out</button>
      {showAdd && <Modal title="Save Place" onClose={() => setShowAdd(false)} actions={<button className="link" onClick={savePlace} disabled={!name.trim()}>Save</button>}><label className="field"><span>Pangalan ng lugar</span><input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label></Modal>}
    </div>
  );
}
