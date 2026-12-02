const localHosts = ["localhost", "127.0.0.1", "[::1]"];

export const backendUrl = import.meta.env.VITE_BACKEND_URL ||
  (localHosts.includes(window.location.hostname)
    ? "http://localhost:5001"
    : "https://imgresizer.onrender.com");
