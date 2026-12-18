// ==================================================
// 記録の保存と読み込み
//   localStorage は失敗することがある（保存の禁止、容量いっぱいなど）
//   中身が壊れていることもある。どの場合でも、ゲームが止まらないようにする
//   1. 設定       3. 形の検証   5. 連続正解
//   2. 読み書き   4. ランキング
// ==================================================


// ===== 1. 設定 =====

// ブラウザに保存するときの名前
const RANKING_KEY = "number-game-ranking";
const SOUND_KEY = "number-game-sound";
const OLD_BEST_KEY = "number-game-best";             // 一番最初の版の最高記録
const BROKEN_KEY = "number-game-ranking-broken";     // 壊れていたデータの保管場所
const STREAK_KEY = "number-game-streak";             // 連続正解の記録
const PLAYING_KEY = "number-game-playing";           // 遊んでいる途中の難易度（遊んでいなければ ""）

// 保存に失敗した値を、ページを閉じるまで覚えておく場所
const memory = {};

// 起きた問題の記録。script.js がこれを見て、画面にお知らせを出す
const storageStatus = {
  unavailable: false, // 保存や読み込みができなかった
  repaired: false,    // 壊れたデータを直した
};


// ===== 2. 読み書き =====

// 読み込む。なければ null を返す
function readItem(key) {
  if (key in memory) {
    return memory[key];
  }
  // try の中でエラーが起きると、止まらずに catch に移る
  try {
    return localStorage.getItem(key);
  } catch (problem) {
    storageStatus.unavailable = true;
    console.warn("読み込めませんでした。", problem);
    return null;
  }
}

// 保存する。できないときは、代わりに memory に入れる
function writeItem(key, text) {
  try {
    localStorage.setItem(key, text);
    delete memory[key];
    storageStatus.unavailable = false;
  } catch (problem) {
    memory[key] = text;
    storageStatus.unavailable = true;
    console.warn("保存できませんでした。", problem);
  }
}


// ===== 3. 形の検証 =====

// 正しい記録なら true を返す。正しい形は { count: 回数, time: 秒 または null }
function isValidRecord(record, level) {
  // typeof null は "object" になるので、null は別に調べる
  if (typeof record !== "object" || record === null) {
    return false;
  }

  // 同じ数字は2回予想できないので、回数は数字の個数より多くならない
  const maxCount = level.max - level.min + 1;
  const countIsValid =
    Number.isInteger(record.count) && record.count >= 1 && record.count <= maxCount;

  // 前の版では、制限時間を少しだけ過ぎた記録が残ることがあったので、1秒の余裕を持たせる
  const timeIsValid =
    record.time === null ||
    (Number.isFinite(record.time) && record.time >= 0 && record.time <= level.seconds + 1);

  return countIsValid && timeIsValid;
}

// ランキング全体を調べて、正しい記録だけを残す
function checkRanking(data) {
  const ranking = {};
  let broken = false;

  // Object.keys：オブジェクトの名前の一覧 → ["easy", "normal", "hard"]
  for (const key of Object.keys(LEVELS)) {
    // ?. は、data が null のときもエラーにせず undefined を返す
    const records = data?.[key];

    if (!Array.isArray(records)) {
      ranking[key] = [];
      broken = true;
      continue; // 次の難易度に進む
    }

    // filter：条件に合うものだけを残した配列を作る
    const validRecords = records.filter((record) => isValidRecord(record, LEVELS[key]));
    if (validRecords.length !== records.length) {
      broken = true;
    }
    ranking[key] = validRecords.sort(compareRecords).slice(0, RANKING_SIZE);
  }

  return { ranking, broken };
}


// ===== 4. ランキング =====

// まだ保存されていないときの、最初のランキングを作る
function createFirstRanking() {
  const ranking = { easy: [], normal: [], hard: [] };

  // 一番最初の版の最高記録があれば、同じ1〜100の中級に引き継ぐ（時間の記録はない）
  const oldBest = readItem(OLD_BEST_KEY);
  if (oldBest !== null) {
    const record = { count: Number(oldBest), time: null };
    if (isValidRecord(record, LEVELS.normal)) {
      ranking.normal.push(record);
    }
  }
  return ranking;
}

// 保存したランキングを読み込む。壊れていたら直す
function loadRanking() {
  const saved = readItem(RANKING_KEY);
  if (saved === null) {
    return createFirstRanking();
  }

  let data = null;
  try {
    data = JSON.parse(saved); // 保存した文字を、オブジェクトに戻す
  } catch (problem) {
    // 読み取れないときは data が null のまま進み、checkRanking で「壊れている」と判定される
    console.warn("ランキングを読み取れませんでした。", problem);
  }

  const { ranking, broken } = checkRanking(data);

  if (broken) {
    writeItem(BROKEN_KEY, saved); // 元のデータは、念のため別の名前で残す
    writeItem(RANKING_KEY, JSON.stringify(ranking));
    storageStatus.repaired = true;
  }
  return ranking;
}

// 記録を加えて保存し、順位を返す
function saveRecord(levelKey, record) {
  const ranking = loadRanking();
  const result = addRecord(ranking[levelKey], record);

  ranking[levelKey] = result.records;
  writeItem(RANKING_KEY, JSON.stringify(ranking)); // 文字に変えて保存する
  return result.rank;
}


// ===== 5. 連続正解 =====
// 保存する形：{ easy: { current: 2, best: 5 }, normal: {...}, hard: {...} }

// 正しい連続正解の記録なら true を返す
function isValidStreak(streak) {
  if (typeof streak !== "object" || streak === null) {
    return false;
  }
  return (
    Number.isInteger(streak.current) &&
    Number.isInteger(streak.best) &&
    streak.current >= 0 &&
    streak.current <= streak.best // 今の連続が、最高より多いことはない
  );
}

// 連続正解の記録を、すべての難易度の分だけ読み込む。壊れていたら直す
function loadStreaks() {
  const saved = readItem(STREAK_KEY);

  let data = null;
  if (saved !== null) {
    try {
      data = JSON.parse(saved);
    } catch (problem) {
      console.warn("連続正解の記録を読み取れませんでした。", problem);
    }
  }

  const streaks = {};
  let broken = false;

  for (const key of Object.keys(LEVELS)) {
    const streak = data?.[key];
    if (isValidStreak(streak)) {
      streaks[key] = { current: streak.current, best: streak.best };
    } else {
      // まだ遊んでいない（保存がない）ときも、ここで 0 から始める
      streaks[key] = { current: 0, best: 0 };
      if (saved !== null) {
        broken = true; // 保存はあったのに、形が正しくなかった
      }
    }
  }

  if (broken) {
    writeItem(STREAK_KEY, JSON.stringify(streaks));
    storageStatus.repaired = true;
  }
  return streaks;
}

// 1ゲームの結果を記録して保存し、その難易度の新しい記録を返す
function saveStreak(levelKey, cleared) {
  const streaks = loadStreaks();
  streaks[levelKey] = updateStreak(streaks[levelKey], cleared); // logic.js で計算する
  writeItem(STREAK_KEY, JSON.stringify(streaks));
  return streaks[levelKey];
}

// 遊んでいる途中の難易度を保存する。遊び終わったら "" を渡す
// 遊んでいる途中にページを閉じたり再読み込みしたりしたことを、次に開いたときに知るため
function savePlaying(levelKey) {
  writeItem(PLAYING_KEY, levelKey);
}

// 前回、遊んでいる途中でページを離れていたら、その難易度の連続正解を途切れさせる
// （再読み込みで、時間切れや負けをなかったことにはできない）
function endLeftGame() {
  const levelKey = readItem(PLAYING_KEY);
  if (levelKey === null || levelKey === "") {
    return; // 途中のゲームはなかった
  }
  // Object.hasOwn：LEVELS が、その名前の項目を自分で持っているかを調べる
  // 「levelKey in LEVELS」だと、"toString" のような名前でも true になってしまう
  if (Object.hasOwn(LEVELS, levelKey)) {
    saveStreak(levelKey, false);
  }
  savePlaying("");
}
