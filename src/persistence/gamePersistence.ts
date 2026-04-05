import type { GameStateSnapshot } from "../gameTypes.js";

export interface GamePersistence {
  load(): Promise<GameStateSnapshot | null>;
  save(snapshot: GameStateSnapshot): Promise<void>;
  clear(): Promise<void>;
}
