import { useEffect } from "react";
import { Crop } from "lucide-react";
import ImageResizer from "@/components/ImageResizer";
import { backendUrl } from "@/lib/resize";
import "@/App.css";

export default function Index() {
  useEffect(() => {
    fetch(`${backendUrl}/health`).catch(() => {});
  }, []);

  return (
    <div className="resizer-page">
      <header className="masthead">
        <div className="wordmark"><Crop aria-hidden="true" />ImgResizer</div>
      </header>
      <main className="workbench">
        <h1>Resize an image</h1>
        <p className="introduction">Choose a photo and set the file size you need.</p>
        <ImageResizer />
      </main>
    </div>
  );
}
