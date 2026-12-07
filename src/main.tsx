import { createRoot } from "react-dom/client";
import App from "./App";
import i18n from "./i18n";
import { useSettingStore } from "./store";
import { isFullScreen } from "./util";
import { initSentry } from "./sentry";

async function init() {
  initSentry().catch(() => {
    // Monitoring is optional; never block the game on it
  });
  await i18n.changeLanguage();
  useSettingStore.getState().setFullScreenEnabled(isFullScreen());
  const root = createRoot(document.getElementById("root")!);
  root.render(<App />);
}

init();
