// ==================================================
// テストの準備
//   ゲームのファイルを読み込んで、中の関数をテストから使えるようにする
//   この仕組みは難しいので、今は「テストの準備をする場所」とだけ覚えれば大丈夫
// ==================================================
import { readFileSync } from "node:fs";

// ブラウザと同じ順番で、ファイルの中身を文字として読み込む
const files = ["../js/logic.js", "../js/storage.js"];
const code = files
  .map((file) => readFileSync(new URL(file, import.meta.url), "utf8"))
  .join("\n");

// テストで使う名前
const names = `{
  LEVELS, RANKING_SIZE, createAnswer, judgeGuess, cleanInput, checkInput,
  compareRecords, addRecord, startCountdown, updateStreak,
  RANKING_KEY, OLD_BEST_KEY, BROKEN_KEY, storageStatus,
  readItem, writeItem, isValidRecord, checkRanking, loadRanking, saveRecord,
  STREAK_KEY, PLAYING_KEY, isValidStreak, loadStreaks, saveStreak, savePlaying, endLeftGame,
}`;

// 読み込んだコードを動かして、関数を受け取る
// 呼ぶたびに新しく作られるので、前のテストの影響を受けない
export function loadGame(localStorage = createFakeStorage()) {
  return new Function("localStorage", `${code}\nreturn ${names};`)(localStorage);
}

// 本物の代わりに使う、偽の localStorage
export function createFakeStorage(firstData = {}) {
  const data = { ...firstData };
  return {
    data, // テストで中身を確かめるため
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value); // 本物と同じように、文字にして保存する
    },
  };
}
