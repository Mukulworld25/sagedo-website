import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

function mountApp() {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;
  createRoot(rootEl).render(<App />);
}

const deferredCss = document.querySelector<HTMLLinkElement>('link[data-sagedo-main-css="true"]');
if (deferredCss && deferredCss.rel !== "stylesheet") {
  let mounted = false;
  const finish = () => {
    if (mounted) return;
    mounted = true;
    mountApp();
  };
  deferredCss.addEventListener("load", finish, { once: true });
  deferredCss.addEventListener("error", finish, { once: true });
  // Ensure app always mounts even on stalled CSS networks
  window.setTimeout(finish, 3000);
} else {
  mountApp();
}
