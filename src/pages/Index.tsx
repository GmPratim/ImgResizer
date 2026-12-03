import { useEffect } from "react";
import { Crop } from "lucide-react";
import PageMotion from "@/components/PageMotion";
import ResizeHero from "@/components/ResizeHero";
import ImageResizer from "@/components/ImageResizer";
import { backendUrl } from "@/lib/resize";
import "@/App.css";

export default function Index() {
  useEffect(() => {
    fetch(`${backendUrl}/health`).catch(() => {});
  }, []);

  return (
    <div className="resizer-page">
      <PageMotion />
      <header className="masthead">
        <div className="wordmark"><Crop aria-hidden="true" />ImgResizer</div>
      </header>
      <main className="workbench">
        <ResizeHero />
        <ImageResizer />
      </main>
    </div>
  );
}
