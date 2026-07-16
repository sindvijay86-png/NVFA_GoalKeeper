import React from "react";
import { RepositoryProvider } from "../repositories/index.js";
import { AppShell } from "../components/AppShell.jsx";

// Top-level application composition only. No curriculum data, no engine
// implementations, no repository factories, no DEV fixtures, no full screen
// implementations — those all live in their own packages and are imported.
export default function App() {
  return (
    <RepositoryProvider>
      <AppShell />
    </RepositoryProvider>
  );
}
