// Standard browser/Vite entry point. Not used for the chat artifact bundle
// (see scripts/build-artifact.mjs) — the artifact runtime mounts the
// default-exported App component directly and doesn't need this
// ReactDOM.createRoot boilerplate, which is why this file lives outside
// src/app/ and is kept separate rather than merged into App.jsx.
import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./app/App.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
