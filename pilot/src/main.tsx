import { createRoot } from "react-dom/client";
import { RELEASE } from "../content/release.ts";
import { PilotServer } from "../server/api.ts";
import { App } from "./App.tsx";
import { registerServiceWorker, startRuntime } from "./runtime.ts";
import "./styles.css";

async function boot() {
  const runtime = await startRuntime();
  const server = new PilotServer({ release: RELEASE, store: runtime.store, evaluator: runtime.evaluator });
  createRoot(document.getElementById("root")!).render(<App server={server} runtime={runtime} />);
  registerServiceWorker();
}

void boot();
