import { useState } from "react";
import Modal from "../components/Modal.jsx";
import { REPORT_TYPES } from "../data/network.js";
import { actions, allReports, useStore } from "../lib/store.js";

export default function ReportsScreen() {
  const reports = allReports(useStore());
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="page">
      <p className="muted small">Ang mga report ay sine-validate ng Admin bago ipakita sa ibang komuter.</p>
      <button className="btn" onClick={() => setShowForm(true)}>+ Mag-report / Add Report</button>

      {reports.map((r) => (
        <div key={r.id} className="card">
          <div className="row">
            <strong>{REPORT_TYPES[r.type].toUpperCase()}</strong>
            <span className={"badge " + (r.verified ? "ok" : "warn")}>{r.verified ? "VERIFIED" : "PENDING"}</span>
            <span className="grow" />
            <span className="muted small">{r.time}</span>
          </div>
          <div className="title">{r.place}</div>
          <div>{r.details}</div>
        </div>
      ))}

      {showForm && <ReportForm onClose={() => setShowForm(false)} />}
    </div>
  );
}

function ReportForm({ onClose }) {
  const [type, setType] = useState("DELAY");
  const [place, setPlace] = useState("");
  const [details, setDetails] = useState("");
  const valid = place.trim() && details.trim();

  const submit = () => {
    actions.addReport(type, place.trim(), details.trim());
    onClose();
  };

  return (
    <Modal title="New Community Report" onClose={onClose}
           actions={<>
             <button className="link" onClick={onClose}>Cancel</button>
             <button className="link" onClick={submit} disabled={!valid}>Submit</button>
           </>}>
      <div className="chips scroll-x">
        {Object.entries(REPORT_TYPES).map(([k, label]) => (
          <button key={k} className={"chip" + (type === k ? " on" : "")} onClick={() => setType(k)}>{label}</button>
        ))}
      </div>
      <label className="field"><span>Location / Lugar</span>
        <input value={place} onChange={(e) => setPlace(e.target.value)} /></label>
      <label className="field"><span>Details</span>
        <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)} /></label>
    </Modal>
  );
}
