import { useEffect, useRef, useState } from "react";
import { greeting, respond } from "../lib/ai.js";
import { askLLM } from "../lib/llm.js";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function AiChatScreen() {
  const [msgs, setMsgs] = useState(() => [{ id: 0, fromUser: false, text: greeting() }]);
  const [input, setInput] = useState("");
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(null);
  const endRef = useRef(null);
  const fileRef = useRef(null);
  const abortRef = useRef(null);
  const nextId = useRef(1);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy, searching]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const chooseImage = (file) => {
    setImageError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) { setImageError("Please select an image file."); return; }
    if (file.size > MAX_IMAGE_BYTES) { setImageError("Image is too large. Please choose an image under 5 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => setImage({ name: file.name, dataUrl: reader.result });
    reader.onerror = () => setImageError("Could not read that image. Please try another one.");
    reader.readAsDataURL(file);
  };

  const send = async (e) => {
    e.preventDefault();
    const q = input.trim() || (image ? "Please analyze this image. If possible, identify visible landmarks or clues about where it was taken, and suggest useful next steps." : "");
    if ((!q && !image) || busy) return;
    const outgoingImage = image;
    const userMsg = { id: nextId.current++, fromUser: true, text: q, imageUrl: outgoingImage?.dataUrl || null, imageName: outgoingImage?.name || null, imageData: outgoingImage?.dataUrl || null };
    const history = [...msgs, userMsg];
    setMsgs(history);
    setInput(""); setImage(null); setImageError("");
    if (fileRef.current) fileRef.current.value = "";
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let reply;
    try {
      reply = await askLLM(history.slice(1), ctrl.signal, setSearching);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      reply = { text: outgoingImage
        ? "I received your image, but the connected AI model could not analyze images. Configure VITE_VISION_MODEL in your .env with a vision-capable model supported by your API provider, then try again. For location help, you can also share your current GPS location from the Routes screen."
        : respond(q), searched: null };
    }
    setSearching(null);
    setMsgs((m) => [...m, { id: nextId.current++, fromUser: false, ...reply }]);
    setBusy(false);
  };

  return (
    <div className="chat">
      <div className="msgs">
        {msgs.map((m) => (
          <div key={m.id} className={"bubble-row " + (m.fromUser ? "user" : "bot")}>
            <div className="bubble">
              {m.imageUrl && <img className="chat-image" src={m.imageUrl} alt={m.imageName || "User-uploaded image"} />}
              {m.text}
              {m.searched && <div className="src">Searched: {m.searched}</div>}
            </div>
          </div>
        ))}
        {busy && <div className="bubble-row bot"><div className="bubble muted">{searching ? `Naghahanap: ${searching}…` : "Gabay AI is analyzing…"}</div></div>}
        <div ref={endRef} />
      </div>
      {image && <div className="chat-image-preview"><img src={image.dataUrl} alt="Selected image preview" /><div><strong>{image.name}</strong><button type="button" className="link" onClick={() => { setImage(null); if (fileRef.current) fileRef.current.value = ""; }}>Remove</button></div></div>}
      {imageError && <p className="chat-error" role="alert">{imageError}</p>}
      <form className="composer chat-composer" onSubmit={send}>
        <input ref={fileRef} className="chat-file-input" type="file" accept="image/*" capture="environment" onChange={(e) => chooseImage(e.target.files?.[0])} aria-label="Attach an image" />
        <button className="btn small" type="button" disabled={busy} onClick={() => fileRef.current?.click()} aria-label="Attach image" title="Attach image">＋</button>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask or send a photo..." />
        <button className="btn small" type="submit" disabled={busy || (!input.trim() && !image)} aria-label="Send">Send</button>
      </form>
      <p className="chat-privacy-hint">Photo location is estimated from visible clues, not guaranteed. For your exact current position, use device GPS in Routes.</p>
    </div>
  );
}
