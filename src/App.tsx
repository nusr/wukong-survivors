import React, { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { useAppStore } from "./store";
import CharacterSelect from "./pages/CharacterSelect";
import MapSelect from "./pages/MapSelect";
import Shop from "./pages/Shop";
import "./App.css";
import { type Screen } from "./types";
import Home from "./pages/Home";
import Settings from "./pages/Settings";
import Stats from "./pages/Stats";
import Wiki from "./pages/Wiki";
import LoadingOverlay from "./pages/Game/LoadingOverlay";

// The game page pulls in Phaser (~1.3 MB), so load it only when needed
const loadGame = () => import("./pages/Game");
const Game = lazy(loadGame);

const App: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<Screen>("home");
  useEffect(() => {
    useAppStore.getState().checkUnlocks();
    // Warm up the game chunk while the player is picking a character / map
    if (currentScreen === "characterSelect" || currentScreen === "mapSelect") {
      loadGame().catch(() => {
        // Ignore: React.lazy retries when the game screen is opened
      });
    }
  }, [currentScreen]);

  const onGoToGame = useCallback(() => {
    setCurrentScreen("game");
  }, []);

  const onGoToHome = useCallback(() => {
    setCurrentScreen("home");
  }, []);

  const onGoToMap = useCallback(() => {
    setCurrentScreen("mapSelect");
  }, []);

  const onGoToCharacter = useCallback(() => {
    setCurrentScreen("characterSelect");
  }, []);

  // Only the active screen is created
  switch (currentScreen) {
    case "mapSelect":
      return <MapSelect onConfirm={onGoToGame} onBack={onGoToCharacter} />;
    case "shop":
      return <Shop onBack={onGoToHome} />;
    case "game":
      return (
        <Suspense fallback={<LoadingOverlay />}>
          <Game onBack={onGoToHome} />
        </Suspense>
      );
    case "characterSelect":
      return <CharacterSelect onConfirm={onGoToMap} onBack={onGoToHome} />;
    case "settings":
      return <Settings onBack={onGoToHome} />;
    case "stats":
      return <Stats onBack={onGoToHome} />;
    case "wiki":
      return <Wiki onBack={onGoToHome} />;
    default:
      return <Home changeScreen={setCurrentScreen} />;
  }
};

export default App;
