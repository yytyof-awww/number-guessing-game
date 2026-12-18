// 連続正解の保存と読み込みのテスト
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeStorage, loadGame } from "./load-game.js";

const STREAK_KEY = "number-game-streak";
const PLAYING_KEY = "number-game-playing";
const ZERO = { current: 0, best: 0 };

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());


describe("連続正解の保存", () => {
  test("保存がなければ、すべての難易度が0から始まる", () => {
    const game = loadGame();
    expect(game.loadStreaks()).toEqual({ easy: ZERO, normal: ZERO, hard: ZERO });
    expect(game.storageStatus.repaired).toBe(false);
  });

  test("ページを開き直しても、今の連続と最高が残る", () => {
    const storage = createFakeStorage();
    const game = loadGame(storage);
    game.saveStreak("normal", true);
    game.saveStreak("normal", true);

    const reopened = loadGame(storage); // 再読み込みと同じ
    expect(reopened.loadStreaks().normal).toEqual({ current: 2, best: 2 });
  });

  test("途切れても最高は消えず、次の連続はまた1から数える", () => {
    const game = loadGame();
    game.saveStreak("easy", true);
    game.saveStreak("easy", true);
    game.saveStreak("easy", true);
    expect(game.saveStreak("easy", false)).toEqual({ current: 0, best: 3 });
    expect(game.saveStreak("easy", true)).toEqual({ current: 1, best: 3 });
  });

  test("難易度ごとに、別々に数える", () => {
    const game = loadGame();
    game.saveStreak("easy", true);
    expect(game.loadStreaks()).toEqual({ easy: { current: 1, best: 1 }, normal: ZERO, hard: ZERO });
  });
});


describe("壊れた連続正解の記録", () => {
  test.each([
    "{broken",
    "null",
    "123",
    JSON.stringify({ easy: { current: -1, best: 0 } }),
    JSON.stringify({ easy: { current: 3, best: 2 } }),
    JSON.stringify({ easy: { current: "1", best: 2 } }),
  ])("「%s」は0に直して、お知らせを出す", (text) => {
    const storage = createFakeStorage({ [STREAK_KEY]: text });
    const game = loadGame(storage);
    expect(game.loadStreaks().easy).toEqual(ZERO);
    expect(game.storageStatus.repaired).toBe(true);
    expect(game.isValidStreak(JSON.parse(storage.data[STREAK_KEY]).easy)).toBe(true);
  });

  test("正しい難易度の記録は残す", () => {
    const storage = createFakeStorage({
      [STREAK_KEY]: JSON.stringify({ easy: "壊れています", normal: { current: 2, best: 4 } }),
    });
    const streaks = loadGame(storage).loadStreaks();
    expect(streaks.easy).toEqual(ZERO);
    expect(streaks.normal).toEqual({ current: 2, best: 4 });
  });
});


describe("遊んでいる途中でページを離れたとき", () => {
  test("その難易度の連続は途切れるが、最高は残る", () => {
    const storage = createFakeStorage({
      [STREAK_KEY]: JSON.stringify({ easy: ZERO, normal: { current: 3, best: 5 }, hard: ZERO }),
      [PLAYING_KEY]: "normal",
    });
    const game = loadGame(storage);
    game.endLeftGame();
    expect(game.loadStreaks().normal).toEqual({ current: 0, best: 5 });
    expect(storage.data[PLAYING_KEY]).toBe("");
  });

  test("途中のゲームがなければ、何も変えない", () => {
    const storage = createFakeStorage({
      [STREAK_KEY]: JSON.stringify({ easy: ZERO, normal: { current: 3, best: 5 }, hard: ZERO }),
      [PLAYING_KEY]: "",
    });
    const game = loadGame(storage);
    game.endLeftGame();
    expect(game.loadStreaks().normal).toEqual({ current: 3, best: 5 });
  });

  test("知らない難易度の名前は無視する", () => {
    const storage = createFakeStorage({ [PLAYING_KEY]: "toString" });
    const game = loadGame(storage);
    game.endLeftGame();
    expect(game.loadStreaks()).toEqual({ easy: ZERO, normal: ZERO, hard: ZERO });
    expect(storage.data[PLAYING_KEY]).toBe("");
  });
});
