import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { LanguageProvider } from "./context/LanguageContext";
import { TourProvider } from "./context/TourContext";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

createRoot(rootEl).render(
  <StrictMode>
    <LanguageProvider>
      <TourProvider>
        <App />
      </TourProvider>
    </LanguageProvider>
  </StrictMode>
);
