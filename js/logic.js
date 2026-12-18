// ==================================================
// ゲームのルールと計算
//   画面（HTML）には触らない。そのため、自動テストで確かめやすい
//   1. 設定           4. ランキングの並べ替え
//   2. 正解と判定     5. タイマー
//   3. 入力チェック   6. 連続正解
// ==================================================


// ===== 1. 設定 =====

// 難易度ごとの設定を、オブジェクト { 名前: 値 } でまとめる
// 変えるときは、index.html の難易度の文字と、tests/logic.test.js も一緒に変える
const LEVELS = {
  easy:   { name: "初級", min: 1, max: 10,   seconds: 30 },
  normal: { name: "中級", min: 1, max: 100,  seconds: 60 },
  hard:   { name: "上級", min: 1, max: 1000, seconds: 90 },
};

const RANKING_SIZE = 5; // ランキングに残す数


// ===== 2. 正解と判定 =====

// 難易度に合わせて、ランダムな整数を作る
function createAnswer(level) {
  // Math.random() は 0以上1未満の小数。中級なら100倍して 0〜99.99…
  // Math.floor() で小数点から下を切り捨てて 0〜99、最後に1を足して 1〜100
  return Math.floor(Math.random() * (level.max - level.min + 1)) + level.min;
}

// 予想と正解を比べて、結果を文字で返す
function judgeGuess(number, answer) {
  if (number === answer) {
    return "correct"; // 正解
  }
  if (number > answer) {
    return "lower";   // 予想が大きすぎた → もっと小さい
  }
  return "higher";    // 予想が小さすぎた → もっと大きい
}


// ===== 3. 入力チェック =====

// 入力された文字を整える
// normalize("NFKC")：全角の「５０」を半角の「50」に直す。trim()：前後の空白を消す
function cleanInput(text) {
  return text.normalize("NFKC").trim();
}

// 問題があればエラーの文章を、なければ空の文字 "" を返す
function checkInput(text, level, guesses) {
  if (text === "") {
    return "数字を入力してください。";
  }

  // 「数字だけ」「マイナス付き」「小数」の形かどうかを調べる
  // Number() だけだと、"0x10" が16、"1e2" が100に変わってしまう
  if (!/^-?[0-9]+(\.[0-9]+)?$/.test(text)) {
    return "数字だけを入力してください。";
  }

  const number = Number(text); // 文字を数字に変える

  if (!Number.isInteger(number)) {
    return "小数ではなく、整数を入力してください。";
  }
  if (number < level.min || number > level.max) {
    return `${level.min}〜${level.max}の数字を入力してください。`;
  }
  if (guesses.includes(number)) {
    return `${number}はもう予想しました。別の数字を入力してください。`;
  }
  return "";
}


// ===== 4. ランキングの並べ替え =====

// 並べ替えのルール。マイナスを返すと a が上、プラスを返すと b が上になる
function compareRecords(a, b) {
  if (a.count !== b.count) {
    return a.count - b.count; // 回数が少ない方が上
  }
  // 回数が同じなら、時間が短い方が上。時間なしは、とても遅い記録として扱う
  const timeA = a.time === null ? 9999 : a.time;
  const timeB = b.time === null ? 9999 : b.time;
  return timeA - timeB;
}

// 記録を加えた新しいランキングと、その順位を返す
function addRecord(records, record) {
  // [...records, record]：元の配列は変えずに、新しい配列を作る
  const sorted = [...records, record].sort(compareRecords);
  return {
    records: sorted.slice(0, RANKING_SIZE), // 上位だけを残す
    rank: sorted.indexOf(record) + 1,       // indexOf は 0 から数えるので、1を足す
  };
}


// ===== 5. タイマー =====

// 残り時間を数え始める
//   onTick：残り時間が変わったかもしれないときに呼ぶ関数（残りの秒数を渡す）
//   onEnd ：時間切れのときに、1回だけ呼ぶ関数
function startCountdown(seconds, onTick, onEnd) {
  const startTime = Date.now(); // 今の時刻（ミリ秒。1000で1秒）
  const endTime = startTime + seconds * 1000;
  let finished = false;

  // 「1秒ごとに1を引く」のではなく時刻から計算するので、時間がずれない
  function check() {
    if (finished) {
      return; // もう終わっているので、何もしない
    }
    const rest = endTime - Date.now();
    if (rest <= 0) {
      stop();
      onEnd();
      return;
    }
    onTick(Math.ceil(rest / 1000)); // 切り上げ。0.5秒なら「1」になる
  }

  function stop() {
    finished = true;
    clearInterval(timerId);
  }

  const timerId = setInterval(check, 100); // 0.1秒ごとに確認する
  check(); // 最初の表示のため、すぐに1回確認する

  // 外から使える操作だけを返す
  return {
    check,
    stop,
    isFinished: () => finished,
    // 始めてからの時間を、小数第1位までの秒で返す
    getElapsed: () => Math.max(0, Math.round((Date.now() - startTime) / 100) / 10),
  };
}


// ===== 6. 連続正解 =====

// 1ゲームの結果から、新しい連続正解の記録を作って返す
//   streak ：今の記録 { current: 今の連続回数, best: 最高の連続回数 }
//   cleared：正解したら true、時間切れや途中でやめたら false
function updateStreak(streak, cleared) {
  if (!cleared) {
    // 連続が途切れたので、今の回数だけを0に戻す。最高記録はそのまま残す
    return { current: 0, best: streak.best };
  }
  const current = streak.current + 1;
  // Math.max：大きい方を選ぶ。今回の連続が最高を超えたら、最高を書き換える
  return { current, best: Math.max(streak.best, current) };
}
