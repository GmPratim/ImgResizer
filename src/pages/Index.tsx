
import { useEffect } from "react";
import Hero from "@/components/Hero";
import Features from "@/components/Features";
import Benefits from "@/components/Benefits";
import CTA from "@/components/CTA";
import Footer from "@/components/Footer";

const Index = () => {
  useEffect(() => {
    const backendUrl =
      import.meta.env.VITE_BACKEND_URL ||
      (window.location.hostname === "localhost"
        ? "http://localhost:5001"
        : "https://imgresizer.onrender.com");
    fetch(`${backendUrl}/health`).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen">
      <Hero />
      <Features />
      <Benefits />
      <CTA />
      <Footer />
    </div>
  );
};

export default Index;
