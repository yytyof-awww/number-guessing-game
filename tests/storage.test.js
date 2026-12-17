// 保存データの検証と復旧のテスト
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFakeStorage, loadGame } from "./load-game.js";

const RANKING_KEY = "number-game-ranking";
const BROKEN_KEY = "number-game-ranking-broken";
const EMPTY = { easy: [], normal: [], hard: [] };

// わざと問題を起こすので、テスト中は警告の表示を止める
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

// 保存データがある状態で、ゲームを読み込む
function loadGameWith(text) {
  const storage = createFakeStorage({ [RANKING_KEY]: text });
  return { storage, game: loadGame(storage) };
}


describe("正しい保存データ", () => {
  test("保存した記録を、そのまま読み込める", () => {
    const storage = createFakeStorage();
    const rank = loadGame(storage).saveRecord("easy", { count: 3, time: 8.5 });
    expect(rank).toBe(1);

    const game = loadGame(storage); // ページを開き直したのと同じ
    expect(game.loadRanking()).toEqual({ ...EMPTY, easy: [{ count: 3, time: 8.5 }] });
    expect(game.storageStatus).toEqual({ unavailable: false, repaired: false });
  });

  test("難易度ごとに、別々に保存する", () => {
    const game = loadGame();
    game.saveRecord("easy", { count: 3, time: 8 });
    game.saveRecord("hard", { count: 9, time: 70 });
    const ranking = game.loadRanking();
    expect(ranking.easy).toHaveLength(1);
    expect(ranking.normal).toHaveLength(0);
    expect(ranking.hard).toHaveLength(1);
  });

  test("一番最初の版の最高記録を、中級に引き継ぐ", () => {
    const game = loadGame(createFakeStorage({ "number-game-best": "6" }));
    expect(game.loadRanking().normal).toEqual([{ count: 6, time: null }]);
  });

  test("引き継ぐ記録が壊れていたら、使わない", () => {
    const game = loadGame(createFakeStorage({ "number-game-best": "abc" }));
    expect(game.loadRanking()).toEqual(EMPTY);
  });
});


describe("記録の形の検証", () => {
  const { isValidRecord, LEVELS } = loadGame();

  test.each([
    { count: 1, time: 0 },
    { count: 100, time: 60 },
    { count: 5, time: null },
    { count: 5, time: 60.1 }, // 前の版で残ることがあった記録
  ])("正しい記録：%o", (record) => {
    expect(isValidRecord(record, LEVELS.normal)).toBe(true);
  });

  test.each([
    null,
    "4回",
    {},
    { count: 0, time: 5 },
    { count: 101, time: 5 },
    { count: 2.5, time: 5 },
    { count: "4", time: 5 },
    { count: 4 },
    { count: 4, time: -1 },
    { count: 4, time: 999 },
    { count: 4, time: "5" },
  ])("壊れた記録：%o", (record) => {
    expect(isValidRecord(record, LEVELS.normal)).toBe(false);
  });
});


describe("壊れた保存データからの復旧", () => {
  test.each(["{broken", "", "null", "123", "[]", '"abc"'])(
    "「%s」なら、空のランキングで始める",
    (text) => {
      const { storage, game } = loadGameWith(text);
      expect(game.loadRanking()).toEqual(EMPTY);
      expect(game.storageStatus.repaired).toBe(true);
      expect(storage.data[BROKEN_KEY]).toBe(text); // 元のデータを残している
      expect(JSON.parse(storage.data[RANKING_KEY])).toEqual(EMPTY);
    },
  );

  test("正しい記録は残し、壊れた記録だけを除く", () => {
    const { game } = loadGameWith(JSON.stringify({
      easy: [{ count: 2, time: 5 }],
      normal: [{ count: "x", time: 5 }, { count: 6, time: 20 }, null, { count: 4, time: 30 }],
      hard: "壊れています",
    }));
    expect(game.loadRanking()).toEqual({
      easy: [{ count: 2, time: 5 }],
      normal: [{ count: 4, time: 30 }, { count: 6, time: 20 }],
      hard: [],
    });
  });

  test("直したあとは、普通に記録を保存できる", () => {
    const { storage, game } = loadGameWith("{broken");
    expect(game.saveRecord("normal", { count: 5, time: 15 })).toBe(1);

    const reopened = loadGame(storage);
    expect(reopened.loadRanking().normal).toEqual([{ count: 5, time: 15 }]);
    expect(reopened.storageStatus.repaired).toBe(false);
  });
});


describe("localStorage が使えないとき", () => {
  const fail = () => {
    throw new Error("使えません");
  };

  test("読み込みも保存もできなくても、止まらずに記録を覚えている", () => {
    const game = loadGame({ getItem: fail, setItem: fail });
    expect(game.loadRanking()).toEqual(EMPTY);
    expect(game.saveRecord("easy", { count: 3, time: 8 })).toBe(1);
    expect(game.loadRanking().easy).toEqual([{ count: 3, time: 8 }]);
    expect(game.storageStatus.unavailable).toBe(true);
  });

  test("容量がいっぱいで保存だけ失敗しても、前の記録と一緒に覚えている", () => {
    const storage = createFakeStorage({
      [RANKING_KEY]: JSON.stringify({ ...EMPTY, easy: [{ count: 2, time: 5 }] }),
    });
    storage.setItem = fail;
    const game = loadGame(storage);
    expect(game.saveRecord("easy", { count: 4, time: 8 })).toBe(2);
    expect(game.loadRanking().easy).toHaveLength(2);
  });
});
