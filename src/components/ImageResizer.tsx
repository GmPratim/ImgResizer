import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { ArrowDownToLine, ArrowRight, Image as ImageIcon, Plus, X } from "lucide-react";
import { backendUrl } from "@/lib/resize";

const acceptedTypes = ["image/jpeg", "image/jpg", "image/png"];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes >= 1024 ** 2;
  const count = bytes / (mb ? 1024 ** 2 : 1024);
  return `${Number(count.toFixed(1))} ${mb ? "MB" : "KB"}`;
}

function usePreview(blob: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

export default function ImageResizer() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Blob | null>(null);
  const [target, setTarget] = useState("200");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  const dragDepth = useRef(0);
  const originalUrl = usePreview(file);
  const resultUrl = usePreview(result);
  const sizeChange = file && result ? file.size - result.size : 0;
  const validTarget = Number.isSafeInteger(Number(target)) && Number(target) >= 1;

  useEffect(() => {
    if (resultUrl) download.current?.focus();
  }, [resultUrl]);

  function selectFile(next?: File) {
    if (!next || busy) return;
    if (!acceptedTypes.includes(next.type)) {
      setError("Choose a JPG or PNG image.");
      return;
    }
    if (next.size > 10 * 1024 ** 2 || next.size === 0) {
      setError(next.size ? "Choose an image of 10 MB or less." : "This file is empty. Choose another image.");
      return;
    }
    setFile(next);
    setResult(null);
    setError("");
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    selectFile(event.dataTransfer.files[0]);
  }

  function changeTarget(value: string) {
    setTarget(value);
    setResult(null);
    setError("");
  }

  async function resize(event: FormEvent) {
    event.preventDefault();
    if (!file || !validTarget || busy) return;
    setError("");
    setBusy(true);
    const data = new FormData();
    data.append("image", file);
    data.append("targetSizeKB", String(Number(target)));
    try {
      const response = await fetch(`${backendUrl}/api/resize`, { method: "POST", body: data });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.error || "The image could not be resized. Try again.");
      }
      const image = await response.blob();
      if (!image.type.startsWith("image/") || !image.size) throw new Error("The server returned an unreadable image. Try again.");
      setResult(image);
    } catch (cause) {
      setError(cause instanceof TypeError ? "Couldn’t reach the resize server. Try again." :
        cause instanceof Error ? cause.message : "The image could not be resized. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="resize-form" onSubmit={resize}>
      <section aria-labelledby="source-title" className="source-section">
        <h2 id="source-title">Source image</h2>
        <input hidden ref={picker} type="file" accept={acceptedTypes.join(",")} onChange={event => {
          selectFile(event.target.files?.[0]);
          event.target.value = "";
        }} />
        <div className={`image-stage${dragging ? " dragging" : ""}`}
          onDragEnter={event => { event.preventDefault(); dragDepth.current++; setDragging(!busy); }}
          onDragOver={event => event.preventDefault()}
          onDragLeave={() => { if (--dragDepth.current <= 0) setDragging(false); }}
          onDrop={drop}>
          {file ? (
            <div className={result ? "previews paired" : "previews"}>
              <figure><img src={originalUrl || undefined} alt="Original image" /><figcaption>Original<strong>{formatBytes(file.size)}</strong></figcaption></figure>
              {result && <figure><img src={resultUrl || undefined} alt="Resized image" /><figcaption>Resized<strong>{formatBytes(result.size)}</strong></figcaption></figure>}
            </div>
          ) : (
            <div className="empty-stage">
              <div className="prints" aria-hidden="true"><div className="back-print" /><div className="front-print"><div className="print-art"><i /></div></div></div>
              <strong>{dragging ? "Drop to add your image" : "Drop your image here"}</strong>
              <span>JPG or PNG · Up to 10 MB</span>
              <button ref={choose} type="button" className="choose-button" onClick={() => picker.current?.click()}><Plus size={16} />Choose image</button>
            </div>
          )}
        </div>
        {file && <div className="file-row"><ImageIcon size={16} /><span title={file.name}>{file.name}</span>
          <button type="button" aria-label="Remove image" disabled={busy} onClick={() => {
            setFile(null); setResult(null); setError("");
            requestAnimationFrame(() => choose.current?.focus());
          }}><X size={17} /></button></div>}
      </section>
      <section aria-labelledby="settings-title" className="settings">
        <h2 id="settings-title">Output settings</h2>
        <label htmlFor="target-size">Target file size</label>
        <div className="size-field"><input id="target-size" type="number" inputMode="numeric" min="1" step="1" required disabled={busy}
          value={target} onChange={event => changeTarget(event.target.value)} aria-describedby="target-help" /><span>KB</span></div>
        <p id="target-help" className="hint">The final size depends on the image.</p>
        <div className="export-action">
          {result && resultUrl ? <a ref={download} className="action" href={resultUrl}
            download={`resized-${file!.name.replace(/\.[^.]+$/, "")}.${result.type === "image/png" ? "png" : "jpg"}`}>
            Download image <ArrowDownToLine size={17} /></a> :
            <button className="action" type="submit" disabled={!file || !validTarget || busy}>
              {busy ? "Resizing…" : "Resize image"} <ArrowRight size={17} /></button>}
          <p role="status" className="status">
            {busy ? "Processing your image on the server…" : result ? (
              <strong className="size-change">{sizeChange === 0 ? "Same file size" :
                `${formatBytes(Math.abs(sizeChange))} ${sizeChange > 0 ? "smaller" : "larger"}`}</strong>
            ) :
            file ? (!validTarget ? "Enter a whole number of at least 1 KB." : "Your image will be sent for processing.") : "Choose an image to get started."}
          </p>
        </div>
      </section>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
