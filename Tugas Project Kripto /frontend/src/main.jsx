import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import { ToasterProvider } from "./components/Toaster.jsx";

createRoot(document.getElementById("root")).render(
  <ToasterProvider>
    <App />
  </ToasterProvider>
);
