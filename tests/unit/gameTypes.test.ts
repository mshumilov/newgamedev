import { describe, expect, it } from "vitest";
import {
  SCHEMA_VERSION,
  parseGameSaveDocument,
  parseGameStateSnapshot,
} from "../../src/gameTypes.js";

const validSnapshot = {
  phase: "playing" as const,
  score: 1,
  hitStreak: 2,
  paddleX: 100,
  ballX: 50,
  ballY: 30,
  ballVy: -1,
};

describe("parseGameStateSnapshot", () => {
  it("восстанавливает снимок из валидного объекта", () => {
    expect(parseGameStateSnapshot(validSnapshot)).toEqual(validSnapshot);
  });

  it("возвращает null при неверной фазе", () => {
    expect(parseGameStateSnapshot({ ...validSnapshot, phase: "pause" })).toBeNull();
  });

  it("подставляет hitStreak = 0 при отсутствии или невалидном значении", () => {
    const { hitStreak, ...rest } = validSnapshot;
    void hitStreak;
    expect(parseGameStateSnapshot(rest)).toEqual({ ...validSnapshot, hitStreak: 0 });
    expect(parseGameStateSnapshot({ ...validSnapshot, hitStreak: -1 })).toEqual({
      ...validSnapshot,
      hitStreak: 0,
    });
  });
});

describe("parseGameSaveDocument", () => {
  it("принимает документ при совпадении slotId с путём", () => {
    const doc = {
      schemaVersion: SCHEMA_VERSION,
      playerId: "p1",
      slotId: "slot-a",
      state: validSnapshot,
    };
    expect(parseGameSaveDocument(doc, "slot-a")).toEqual(doc);
  });

  it("отклоняет документ при несовпадении slotId", () => {
    const doc = {
      schemaVersion: SCHEMA_VERSION,
      playerId: "p1",
      slotId: "slot-a",
      state: validSnapshot,
    };
    expect(parseGameSaveDocument(doc, "other")).toBeNull();
  });
});
