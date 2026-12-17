// ==================================================
// 記録の保存と読み込み
//   localStorage は失敗することがある（保存の禁止、容量いっぱいなど）
//   中身が壊れていることもある。どの場合でも、ゲームが止まらないようにする
//   1. 設定       3. 形の検証
//   2. 読み書き   4. ランキング
// ==================================================


// ===== 1. 設定 =====

// ブラウザに保存するときの名前
const RANKING_KEY = "number-game-ranking";
const SOUND_KEY = "number-game-sound";
const OLD_BEST_KEY = "number-game-best";             // 一番最初の版の最高記録
const BROKEN_KEY = "number-game-ranking-broken";     // 壊れていたデータの保管場所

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
