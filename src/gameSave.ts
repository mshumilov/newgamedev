/**
 * Совместимость: типы состояния и схема в `gameTypes.ts`;
 * персистентность — `persistence/createGamePersistence.ts`.
 */
export type { GameStateSnapshot, Phase } from "./gameTypes.js";
export { SCHEMA_VERSION } from "./gameTypes.js";
