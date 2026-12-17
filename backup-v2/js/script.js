// ==================================================
// 数字当てゲーム
//   1. 設定             7. タイマー
//   2. 画面の部品       8. ランキング
//   3. ゲームの状態     9. 効果音
//   4. 入力チェック     10. アニメーション
//   5. 判定する         11. ゲームの開始
//   6. 画面を書き換える 12. ボタンの動き
// ==================================================


// ===== 1. 設定 =====

// 難易度ごとの設定を、オブジェクト { 名前: 値 } でまとめる
// 変えるときは、index.html の難易度の文字も一緒に変える
const LEVELS = {
  easy:   { name: "初級", min: 1, max: 10,   seconds: 30 },
  normal: { name: "中級", min: 1, max: 100,  seconds: 60 },
  hard:   { name: "上級", min: 1, max: 1000, seconds: 90 },
};

const HURRY_SECONDS = 10; // 残りがこの秒数になったら、色を変える
const RANKING_SIZE = 5;   // ランキングに残す数

// ブラウザに保存するときの名前
const RANKING_KEY = "number-game-ranking";
const SOUND_KEY = "number-game-sound";
const OLD_BEST_KEY = "number-game-best"; // 前の版の最高記録


// ===== 2. 画面の部品 =====
// HTMLの id を使って部品を取り出し、名前を付けておく
const startScreen = document.querySelector("#start-screen");
const playScreen = document.querySelector("#play-screen");
const clearScreen = document.querySelector("#clear-screen");
const overScreen = document.querySelector("#over-screen");

const soundButton = document.querySelector("#sound-button");
const soundText = document.querySelector("#sound-text");

const startTitle = document.querySelector("#start-title");
const startRankingTitle = document.querySelector("#start-ranking-title");
const startRanking = document.querySelector("#start-ranking");

const levelText = document.querySelector("#level-text");
const time = document.querySelector("#time");
const timeText = document.querySelector("#time-text");
const bestText = document.querySelector("#best-text");
const bigNumber = document.querySelector("#big-number");
const hint = document.querySelector("#hint");
const form = document.querySelector("#guess-form");
const input = document.querySelector("#guess-input");
const error = document.querySelector("#error");
const rangeText = document.querySelector("#range-text");
const rangeBar = document.querySelector("#range-bar");
const rangeMin = document.querySelector("#range-min");
const rangeMax = document.querySelector("#range-max");
const countText = document.querySelector("#count-text");
const historyList = document.querySelector("#history-list");

const clearTitle = document.querySelector("#clear-title");
const clearNumber = document.querySelector("#clear-number");
const clearCount = document.querySelector("#clear-count");
const clearTime = document.querySelector("#clear-time");
const clearBest = document.querySelector("#clear-best");
const clearRankingTitle = document.querySelector("#clear-ranking-title");
const clearRanking = document.querySelector("#clear-ranking");

const overTitle = document.querySelector("#over-title");
const overNumber = document.querySelector("#over-number");
const overCount = document.querySelector("#over-count");

const confetti = document.querySelector("#confetti");


// ===== 3. ゲームの状態 =====
// let：あとから変わる値に使う
let levelKey;   // 選んだ難易度の名前（"easy" "normal" "hard"）
let level;      // 選んだ難易度の設定（LEVELS の中のひとつ）
let answer;     // 正解の数字
let guesses;    // 予想した数字の一覧（配列）。長さが、そのまま試行回数になる
let low;        // 答えがありそうな範囲の、一番小さい数
let high;       // 答えがありそうな範囲の、一番大きい数
let startTime;  // ゲームを始めた時刻
let endTime;    // 時間切れになる時刻
let timerId;    // 動いているタイマーの番号。止めるときに使う
let audio;      // 音を作る装置。最初に音を鳴らすときに用意する
let soundOn = localStorage.getItem(SOUND_KEY) !== "off"; // 効果音を鳴らすか


// 難易度に合わせて、ランダムな整数を作る
function createAnswer() {
  // Math.random() は 0以上1未満の小数。中級なら100倍して 0〜99.99…
  // Math.floor() で小数点から下を切り捨てて 0〜99、最後に1を足して 1〜100
  return Math.floor(Math.random() * (level.max - level.min + 1)) + level.min;
}


// ===== 4. 入力チェック =====
// 問題があればエラーの文章を、なければ空の文字 "" を返す
function checkInput(text) {
  if (text === "") {
    return "数字を入力してください。";
  }

  const number = Number(text); // 文字を数字に変える。変えられないと NaN になる

  if (Number.isNaN(number)) {
    return "数字だけを入力してください。";
  }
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


// ===== 5. 判定する =====
function judge(number) {
  guesses.push(number); // 配列の最後に、今回の予想を加える

  if (number === answer) {
    showClear();
  } else if (number > answer) {
    // 予想が大きすぎた → 答えは number より小さい
    high = Math.min(high, number - 1);
    showHint(number, "もっと小さい", "↓", "is-lower");
  } else {
    // 予想が小さすぎた → 答えは number より大きい
    low = Math.max(low, number + 1);
    showHint(number, "もっと大きい", "↑", "is-higher");
  }
}


// ===== 6. 画面を書き換える =====

// 4つの画面のうち、渡された画面だけを表示する
function showScreen(screen) {
  for (const item of [startScreen, playScreen, clearScreen, overScreen]) {
    item.hidden = item !== screen;
  }
  window.scrollTo(0, 0);
}

// ヒントと履歴を表示する
function showHint(number, message, arrow, colorClass) {
  bigNumber.textContent = number;
  bigNumber.className = `big-number ${colorClass}`;

  hint.textContent = `${arrow} ${message}`;
  hint.className = `hint ${colorClass}`;

  // 履歴に「50 ↑」のような項目をひとつ加える
  const item = document.createElement("li");
  item.textContent = `${number} ${arrow}`;
  item.className = colorClass;
  historyList.append(item);

  showRange();
  playAnimation(bigNumber, "pop");
  playAnimation(hint, "pop");
  playSound("wrong");
}

// 範囲のバーと回数を、今の状態に合わせる
function showRange() {
  countText.textContent = guesses.length;

  if (low === high) {
    rangeText.textContent = low;
  } else {
    rangeText.textContent = `${low}〜${high}`;
  }

  // 全体の何%の位置から、何%の長さにするかを計算する
  const total = level.max - level.min + 1;
  const left = ((low - level.min) / total) * 100;
  const width = ((high - low + 1) / total) * 100;

  // バーは最低でも8px見せる。min() は、そのとき右端からはみ出さないようにするため
  rangeBar.style.left = `min(${left}%, 100% - 8px)`;
  rangeBar.style.width = `${width}%`;
}

// エラーを表示する。空の文字を渡すと、エラーが消える
function showError(message) {
  error.textContent = message;
  input.classList.toggle("has-error", message !== "");
  input.setAttribute("aria-invalid", message !== "");
}

// スタート画面を表示する
function showStart() {
  stopTimer();
  confetti.replaceChildren();
  selectLevel();
  showScreen(startScreen);
}

// クリア画面を表示する
function showClear() {
  stopTimer();

  // 今回の記録。時間は、小数第1位までの秒にする
  const record = {
    count: guesses.length,
    time: Math.round((Date.now() - startTime) / 100) / 10,
  };
  const rank = saveRecord(record);

  clearNumber.textContent = answer;
  clearCount.textContent = record.count;
  clearTime.textContent = formatTime(record.time);

  if (rank === 1) {
    clearBest.textContent = "新記録！";
  } else if (rank <= RANKING_SIZE) {
    clearBest.textContent = `ランキング${rank}位に入りました！`;
  } else {
    clearBest.textContent = `最高記録は${loadRanking()[levelKey][0].count}回です`;
  }
  clearBest.classList.toggle("is-new", rank <= RANKING_SIZE);

  showRanking(clearRankingTitle, clearRanking, rank);
  showScreen(clearScreen);
  clearTitle.focus(); // 読み上げソフトに「正解！」を伝える

  throwConfetti();
  playSound("correct");
}

// ゲームオーバー画面を表示する
function showGameOver() {
  stopTimer();

  overNumber.textContent = answer;
  overCount.textContent = `${level.name}・${guesses.length}回予想しました`;

  showScreen(overScreen);
  overTitle.focus();
  playSound("over");
}


// ===== 7. タイマー =====

function startTimer() {
  stopTimer(); // 前のタイマーが残っていたら止める

  startTime = Date.now(); // 今の時刻（ミリ秒。1000で1秒）
  endTime = startTime + level.seconds * 1000;

  updateTimer();
  timerId = setInterval(updateTimer, 100); // 0.1秒ごとに updateTimer を動かす
}

function stopTimer() {
  clearInterval(timerId);
}

// 残り時間を計算して表示する
// 「1秒ごとに1を引く」のではなく時刻から計算するので、時間がずれない
function updateTimer() {
  const rest = endTime - Date.now();

  if (rest <= 0) {
    showGameOver();
    return;
  }

  const seconds = Math.ceil(rest / 1000); // 切り上げ。0.5秒なら「1」と表示する
  timeText.textContent = seconds;
  time.classList.toggle("is-hurry", seconds <= HURRY_SECONDS);
}


// ===== 8. ランキング =====

// 保存したランキングを読み込む
function loadRanking() {
  const saved = localStorage.getItem(RANKING_KEY);
  if (saved !== null) {
    return JSON.parse(saved); // 保存した文字を、オブジェクトに戻す
  }

  // まだなければ、空のランキングを作る
  const ranking = { easy: [], normal: [], hard: [] };

  // 前の版の最高記録があれば、同じ1〜100の中級に引き継ぐ（時間の記録はない）
  const oldBest = localStorage.getItem(OLD_BEST_KEY);
  if (oldBest !== null) {
    ranking.normal.push({ count: Number(oldBest), time: null });
  }
  return ranking;
}

// 記録を加えて保存し、順位を返す
function saveRecord(record) {
  const ranking = loadRanking();
  const records = ranking[levelKey];

  records.push(record);
  records.sort(compareRecords);
  const rank = records.indexOf(record) + 1; // indexOf は 0 から数えるので、1を足す

  ranking[levelKey] = records.slice(0, RANKING_SIZE); // 上位だけを残す
  localStorage.setItem(RANKING_KEY, JSON.stringify(ranking)); // 文字に変えて保存する
  return rank;
}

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

// ランキングを画面に表示する。myRank は、色を付けたい順位（なければ 0）
function showRanking(title, list, myRank) {
  const records = loadRanking()[levelKey];

  title.textContent = `${level.name}ランキング`;
  list.replaceChildren();

  if (records.length === 0) {
    const item = document.createElement("li");
    item.className = "ranking-empty";
    item.textContent = "まだ記録がありません";
    list.append(item);
    return;
  }

  // forEach：配列の中身をひとつずつ取り出して、同じ処理をする
  records.forEach((record, index) => {
    const item = document.createElement("li");
    const texts = [`${index + 1}位`, `${record.count}回`, formatTime(record.time)];

    for (const text of texts) {
      const span = document.createElement("span");
      span.textContent = text;
      item.append(span);
    }
    item.classList.toggle("is-mine", index + 1 === myRank);
    list.append(item);
  });
}

// 遊ぶ画面の「最高」を表示する
function showBest() {
  const records = loadRanking()[levelKey];
  bestText.textContent = records.length === 0 ? "まだなし" : `${records[0].count}回`;
}

function formatTime(seconds) {
  return seconds === null ? "時間なし" : `${seconds.toFixed(1)}秒`;
}


// ===== 9. 効果音 =====

// 音の高さ（数字が大きいほど高い）と、1音の長さ（秒）
const SOUNDS = {
  correct: { notes: [523, 659, 784, 1047], length: 0.13 }, // ド・ミ・ソ・高いド
  wrong:   { notes: [196], length: 0.18 },
  over:    { notes: [392, 330, 262, 196], length: 0.25 },
};

// ブラウザは、ユーザーが何か操作するまで音を出せない
// そのため、ボタンを押したときにこの関数を呼んで準備する
function prepareAudio() {
  if (audio === undefined) {
    audio = new AudioContext();
  }
  if (audio.state === "suspended") {
    audio.resume();
  }
}

function playSound(name) {
  if (!soundOn) {
    return;
  }
  prepareAudio();

  const sound = SOUNDS[name];
  sound.notes.forEach((note, index) => {
    const begin = audio.currentTime + index * sound.length; // 1音ずつ、ずらして鳴らす
    const end = begin + sound.length * 1.5;                 // 少し重ねて、なめらかにする

    const oscillator = audio.createOscillator(); // 音を出す部品
    const volume = audio.createGain();           // 音量を決める部品

    oscillator.type = "triangle"; // やわらかい音
    oscillator.frequency.value = note;

    // 音量を 0 → 0.25 → ほぼ0 と変える。急に切ると「プツッ」と鳴るため
    volume.gain.setValueAtTime(0, begin);
    volume.gain.linearRampToValueAtTime(0.25, begin + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, end);

    // 音を出す部品 → 音量 → スピーカー の順につなぐ
    oscillator.connect(volume);
    volume.connect(audio.destination);
    oscillator.start(begin);
    oscillator.stop(end);
  });
}

function showSoundButton() {
  soundText.textContent = soundOn ? "オン" : "オフ";
}


// ===== 10. アニメーション =====

// CSSのアニメーションを、最初から動かす
function playAnimation(element, className) {
  element.classList.remove(className);
  element.offsetWidth; // 大きさを調べると、外したことが画面に反映され、もう一度動かせる
  element.classList.add(className);
}

// 紙吹雪を降らせる
function throwConfetti() {
  // 「動きを減らす」設定の人には出さない
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const colors = ["#ffe08a", "#ff9d75", "#74d0ff", "#eef1ff"];

  for (let i = 0; i < 80; i++) {
    const paper = document.createElement("span");
    paper.style.left = `${Math.random() * 100}%`;
    paper.style.backgroundColor = colors[i % colors.length]; // 4色を順番に使う
    paper.style.animationDelay = `${Math.random()}s`;
    paper.addEventListener("animationend", () => paper.remove()); // 落ちたら片付ける
    confetti.append(paper);
  }
}


// ===== 11. ゲームの開始 =====

// 選ばれている難易度を調べて、ランキングを合わせる
function selectLevel() {
  levelKey = document.querySelector('input[name="level"]:checked').value;
  level = LEVELS[levelKey];
  showRanking(startRankingTitle, startRanking, 0);
}

// すべてを最初の状態に戻して、新しいゲームを始める
function startGame() {
  answer = createAnswer();
  guesses = [];
  low = level.min;
  high = level.max;

  levelText.textContent = level.name;
  bigNumber.textContent = "?";
  bigNumber.className = "big-number";
  hint.textContent = `${level.min}〜${level.max}のどれかを当ててください`;
  hint.className = "hint is-start";
  rangeMin.textContent = level.min;
  rangeMax.textContent = level.max;
  historyList.replaceChildren(); // 履歴を空にする
  confetti.replaceChildren();
  input.value = "";

  showError("");
  showRange();
  showBest();

  showScreen(playScreen);
  input.focus(); // すぐに入力できるようにする
  startTimer();
}


// ===== 12. ボタンの動き =====

// 「予想する」を押したとき、または Enter キーを押したとき
form.addEventListener("submit", (event) => {
  event.preventDefault(); // ページが読み込み直されるのを止める

  // normalize("NFKC")：全角の「５０」を半角の「50」に直す。trim()：前後の空白を消す
  const text = input.value.normalize("NFKC").trim();
  const message = checkInput(text);

  showError(message);

  if (message !== "") {
    playAnimation(input, "shake");
    input.focus();
    return; // エラーなので、ここで終わり。回数には数えない
  }

  input.value = "";
  input.focus(); // 続けて入力できるようにする
  judge(Number(text));
});

// 入力し直したら、エラーを消す
input.addEventListener("input", () => showError(""));

// 難易度を選び直したら、その難易度のランキングに変える
for (const radio of document.querySelectorAll('input[name="level"]')) {
  radio.addEventListener("change", selectLevel);
}

document.querySelector("#start-button").addEventListener("click", () => {
  prepareAudio();
  startGame();
});

// 「最初からやり直す」と「もう一度遊ぶ」は、どちらも同じ難易度で新しく始める
for (const button of document.querySelectorAll(".js-again")) {
  button.addEventListener("click", startGame);
}

// 「難易度を変える」
for (const button of document.querySelectorAll(".js-change")) {
  button.addEventListener("click", () => {
    showStart();
    startTitle.focus();
  });
}

// 効果音のオンとオフを切り替えて、設定を保存する
soundButton.addEventListener("click", () => {
  soundOn = !soundOn; // ! は「反対」。true なら false になる
  localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off");
  showSoundButton();
  playSound("correct"); // オンにしたときだけ、試しに鳴る
});

// ページを開いたときに、スタート画面を表示する
showSoundButton();
showStart();
