// ルールと計算のテスト
//   describe：テストをまとめる見出し
//   test    ：ひとつのテスト
//   expect(実際の値).toBe(期待する値)：同じなら成功、違えば失敗
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loadGame } from "./load-game.js";

const game = loadGame();
const { LEVELS } = game;


describe("難易度ごとの設定", () => {
  test("初級は1〜10で30秒", () => {
    expect(LEVELS.easy).toEqual({ name: "初級", min: 1, max: 10, seconds: 30 });
  });

  test("中級は1〜100で60秒", () => {
    expect(LEVELS.normal).toEqual({ name: "中級", min: 1, max: 100, seconds: 60 });
  });

  test("上級は1〜1000で90秒", () => {
    expect(LEVELS.hard).toEqual({ name: "上級", min: 1, max: 1000, seconds: 90 });
  });

  // test.each：同じテストを、値を変えて繰り返す
  test.each(["easy", "normal", "hard"])("%s の正解は、最小から最大までに収まる", (key) => {
    const level = LEVELS[key];

    // Math.random() が、一番小さい値と一番大きい値を返すように細工する
    const random = vi.spyOn(Math, "random");
    random.mockReturnValue(0);
    expect(game.createAnswer(level)).toBe(level.min);
    random.mockReturnValue(0.999999);
    expect(game.createAnswer(level)).toBe(level.max);
    random.mockRestore(); // 細工を元に戻す
  });
});


describe("数字の正誤判定", () => {
  test("同じ数字なら正解", () => {
    expect(game.judgeGuess(50, 50)).toBe("correct");
  });

  test("予想が大きければ「もっと小さい」", () => {
    expect(game.judgeGuess(80, 50)).toBe("lower");
  });

  test("予想が小さければ「もっと大きい」", () => {
    expect(game.judgeGuess(20, 50)).toBe("higher");
  });

  test("1つ違いでも正解にしない", () => {
    expect(game.judgeGuess(51, 50)).toBe("lower");
    expect(game.judgeGuess(49, 50)).toBe("higher");
  });
});


describe("入力値の検証", () => {
  // 中級で、まだ何も予想していないときのチェック
  const check = (text, guesses = []) =>
    game.checkInput(game.cleanInput(text), LEVELS.normal, guesses);

  test.each(["1", "50", "100"])("「%s」は使える", (text) => {
    expect(check(text)).toBe("");
  });

  test("全角の数字と、前後の空白も使える", () => {
    expect(game.cleanInput(" ５０ ")).toBe("50");
    expect(check(" ５０ ")).toBe("");
  });

  test.each(["", "   "])("空欄はエラー（「%s」）", (text) => {
    expect(check(text)).toBe("数字を入力してください。");
  });

  test.each(["abc", "5a", "0x10", "1e2", "Infinity"])("「%s」は数字ではないのでエラー", (text) => {
    expect(check(text)).toBe("数字だけを入力してください。");
  });

  test("小数はエラー", () => {
    expect(check("3.5")).toBe("小数ではなく、整数を入力してください。");
  });

  test.each(["0", "101", "-5"])("「%s」は範囲の外なのでエラー", (text) => {
    expect(check(text)).toBe("1〜100の数字を入力してください。");
  });

  test("範囲は難易度によって変わる", () => {
    expect(game.checkInput("11", LEVELS.easy, [])).toBe("1〜10の数字を入力してください。");
    expect(game.checkInput("1000", LEVELS.hard, [])).toBe("");
  });

  test("一度予想した数字はエラー", () => {
    expect(check("50", [20, 50])).toBe("50はもう予想しました。別の数字を入力してください。");
  });
});


describe("ランキングの並べ替え", () => {
  test("回数が少ない方が上になる", () => {
    const records = [{ count: 7, time: 5 }, { count: 3, time: 50 }, { count: 5, time: 20 }];
    records.sort(game.compareRecords);
    expect(records.map((record) => record.count)).toEqual([3, 5, 7]);
  });

  test("回数は文字ではなく、数字として比べる（10回は9回より下）", () => {
    const records = [{ count: 10, time: 5 }, { count: 9, time: 5 }];
    records.sort(game.compareRecords);
    expect(records.map((record) => record.count)).toEqual([9, 10]);
  });

  test("回数が同じなら、速い方が上。時間なしは一番下", () => {
    const records = [{ count: 4, time: null }, { count: 4, time: 30 }, { count: 4, time: 12.3 }];
    records.sort(game.compareRecords);
    expect(records.map((record) => record.time)).toEqual([12.3, 30, null]);
  });

  test("上位5位だけを残し、順位を返す", () => {
    const records = [1, 2, 3, 5, 6].map((count) => ({ count, time: 10 }));
    const result = game.addRecord(records, { count: 4, time: 10 });
    expect(result.rank).toBe(4);
    expect(result.records.map((record) => record.count)).toEqual([1, 2, 3, 4, 5]);
  });

  test("6位以下の記録は残さない", () => {
    const records = [1, 2, 3, 4, 5].map((count) => ({ count, time: 10 }));
    const result = game.addRecord(records, { count: 9, time: 10 });
    expect(result.rank).toBe(6);
    expect(result.records).toEqual(records);
  });
});


describe("タイマーの終了処理", () => {
  // 偽の時計を使うので、本当に90秒待つ必要はない
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test.each(["easy", "normal", "hard"])("%s は、制限時間ちょうどで終わる", (key) => {
    const { seconds } = LEVELS[key];
    const onEnd = vi.fn(); // 呼ばれた回数を数えてくれる、偽の関数
    const countdown = game.startCountdown(seconds, () => {}, onEnd);

    vi.advanceTimersByTime(seconds * 1000 - 1); // 時計を、終わる直前まで進める
    expect(onEnd).not.toHaveBeenCalled();
    expect(countdown.isFinished()).toBe(false);

    vi.advanceTimersByTime(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(countdown.isFinished()).toBe(true);
  });

  test("終わったあとは、二度と呼ばれない", () => {
    const onTick = vi.fn();
    const onEnd = vi.fn();
    const countdown = game.startCountdown(30, onTick, onEnd);
    vi.advanceTimersByTime(30000);
    const tickCount = onTick.mock.calls.length;

    vi.advanceTimersByTime(60000);
    countdown.check();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onTick).toHaveBeenCalledTimes(tickCount);
    expect(vi.getTimerCount()).toBe(0); // 動いているタイマーが残っていない
  });

  test("途中で止めたら、時間切れにならない", () => {
    const onEnd = vi.fn();
    const countdown = game.startCountdown(30, () => {}, onEnd);
    vi.advanceTimersByTime(10000);
    countdown.stop();
    vi.advanceTimersByTime(60000);
    expect(onEnd).not.toHaveBeenCalled();
  });

  test("タイマーの確認が遅れても、check() で時間切れになる", () => {
    const onEnd = vi.fn();
    const countdown = game.startCountdown(30, () => {}, onEnd);
    vi.setSystemTime(Date.now() + 30050); // 時刻だけを進める
    countdown.check();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(countdown.isFinished()).toBe(true);
  });

  test("残りの秒数を、切り上げて伝える", () => {
    const onTick = vi.fn();
    game.startCountdown(30, onTick, () => {});
    expect(onTick).toHaveBeenLastCalledWith(30);
    vi.advanceTimersByTime(29500);
    expect(onTick).toHaveBeenLastCalledWith(1);
  });

  test("かかった時間を、小数第1位までの秒で返す", () => {
    const countdown = game.startCountdown(30, () => {}, () => {});
    vi.advanceTimersByTime(12340);
    countdown.stop();
    expect(countdown.getElapsed()).toBe(12.3);
  });
});


describe("連続正解の計算", () => {
  test("正解すると、今の連続が1増える", () => {
    expect(game.updateStreak({ current: 2, best: 5 }, true)).toEqual({ current: 3, best: 5 });
  });

  test("最高を超えたら、最高も一緒に増える", () => {
    expect(game.updateStreak({ current: 5, best: 5 }, true)).toEqual({ current: 6, best: 6 });
  });

  test("途切れたら今の連続は0に戻るが、最高はそのまま", () => {
    expect(game.updateStreak({ current: 4, best: 7 }, false)).toEqual({ current: 0, best: 7 });
  });

  test("元の記録は書き換えない", () => {
    const streak = { current: 1, best: 1 };
    game.updateStreak(streak, true);
    expect(streak).toEqual({ current: 1, best: 1 });
  });
});
