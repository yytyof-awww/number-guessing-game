// ==================================================
// 画面・音・ボタンの動き
//   ルールと計算は logic.js、保存は storage.js にある
//   1. 設定とエラーの見張り  6. ランキングの表示
//   2. 画面の部品            7. 効果音
//   3. ゲームの状態          8. アニメーション
//   4. 判定する              9. ゲームの開始
//   5. 画面を書き換える      10. ボタンの動き
// ==================================================


// ===== 1. 設定とエラーの見張り =====
const HURRY_SECONDS = 10; // 残りがこの秒数になったら、色を変える

// 予想していないエラーが起きたら、画面で知らせる
// くわしい原因は、ブラウザが Console に赤い文字で表示する
window.addEventListener("error", () => {
  showNotice("予期しない問題が起きました。ページを読み込み直してください。");
});

// ===== 2. 画面の部品 =====
// HTMLの id を使って部品を取り出し、名前を付けておく
const notice = document.querySelector("#notice");
const startScreen = document.querySelector("#start-screen");
const playScreen = document.querySelector("#play-screen");
const clearScreen = document.querySelector("#clear-screen");
const overScreen = document.querySelector("#over-screen");

const soundButton = document.querySelector("#sound-button");
const soundText = document.querySelector("#sound-text");

const startTitle = document.querySelector("#start-title");
const startRankingTitle = document.querySelector("#start-ranking-title");
const startRanking = document.querySelector("#start-ranking");
const startStreak = document.querySelector("#start-streak");
const playStreak = document.querySelector("#play-streak");
const clearStreak = document.querySelector("#clear-streak");
const overStreak = document.querySelector("#over-streak");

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
let countdown;  // 動いているタイマー。まだなければ undefined
let isPlaying = false; // ゲームの途中なら true。正解・時間切れ・途中でやめたら false
let audio;      // 音を作る装置。最初に音を鳴らすときに用意する
let soundOn = readItem(SOUND_KEY) !== "off"; // 効果音を鳴らすか


// ===== 4. 判定する =====
function judge(number) {
  guesses.push(number); // 配列の最後に、今回の予想を加える

  const result = judgeGuess(number, answer); // logic.js で比べる

  if (result === "correct") {
    showClear();
  } else if (result === "lower") {
    // 答えは number より小さい
    high = Math.min(high, number - 1);
    showHint(number, "もっと小さい", "↓", "is-lower");
  } else {
    // 答えは number より大きい
    low = Math.max(low, number + 1);
    showHint(number, "もっと大きい", "↑", "is-higher");
  }
}


// ===== 5. 画面を書き換える =====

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

// お知らせを表示する。空の文字を渡すと、お知らせが消える
function showNotice(message) {
  notice.textContent = message;
  notice.hidden = message === "";
}

// 保存で問題が起きていたら、お知らせを出す
function showStorageNotice() {
  if (storageStatus.unavailable) {
    showNotice("このブラウザには記録を保存できません。ページを閉じると、新しい記録は消えます。");
  } else if (storageStatus.repaired) {
    showNotice("保存データの一部が壊れていたため、正しい記録だけを残しました。");
  } else {
    showNotice("");
  }
}

// 残り時間を表示する。タイマーから0.1秒ごとに呼ばれる
function showTime(seconds) {
  timeText.textContent = seconds;
  time.classList.toggle("is-hurry", seconds <= HURRY_SECONDS);
}

// タイマーが動いていたら止める
function stopTimer() {
  if (countdown !== undefined) {
    countdown.stop();
  }
}

// スタート画面を表示する
function showStart() {
  stopTimer();
  // ゲームの途中で「難易度を変える」を押したら、やめたことになるので連続が途切れる
  // （selectLevel で levelKey が変わる前に、記録しておく）
  if (isPlaying) {
    recordStreak(false);
  }
  confetti.replaceChildren();
  selectLevel();
  showStorageNotice();
  showScreen(startScreen);
}

// クリア画面を表示する
function showClear() {
  stopTimer();

  // 今回の記録
  const record = { count: guesses.length, time: countdown.getElapsed() };
  const rank = saveRecord(levelKey, record);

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

  // 連続正解を1つ増やす
  const streak = recordStreak(true);
  if (streak.current === streak.best) {
    clearStreak.textContent = `${streak.current}連続正解！（最高記録）`;
  } else {
    clearStreak.textContent = `${streak.current}連続正解！（最高 ${streak.best}回）`;
  }

  showRanking(clearRankingTitle, clearRanking, rank);
  showStorageNotice();
  showScreen(clearScreen);
  clearTitle.focus(); // 読み上げソフトに「正解！」を伝える

  throwConfetti();
  playSound("correct");
}

// ゲームオーバー画面を表示する
function showGameOver() {
  overNumber.textContent = answer;
  overCount.textContent = `${level.name}・${guesses.length}回予想しました`;

  // 途切れる前の連続回数を、先に調べておく
  const before = loadStreaks()[levelKey].current;
  const streak = recordStreak(false);
  if (before > 0) {
    overStreak.textContent = `${before}回続いた連続正解が途切れました（最高 ${streak.best}回）`;
  } else {
    overStreak.textContent = formatStreak(streak);
  }

  showScreen(overScreen);
  overTitle.focus();
  playSound("over");
}


// ===== 6. ランキングの表示 =====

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

// 連続正解の記録を「連続正解 2回（最高 5回）」のような文字にする
function formatStreak(streak) {
  return `連続正解 ${streak.current}回（最高 ${streak.best}回）`;
}

// 1ゲームが終わったときに呼ぶ。連続正解を記録して、新しい記録を返す
//   cleared：正解したら true、時間切れや途中でやめたら false
function recordStreak(cleared) {
  isPlaying = false;
  savePlaying(""); // もう途中のゲームはない
  return saveStreak(levelKey, cleared);
}


// ===== 7. 効果音 =====

// 音の高さ（数字が大きいほど高い）と、1音の長さ（秒）
const SOUNDS = {
  correct: { notes: [523, 659, 784, 1047], length: 0.13 }, // ド・ミ・ソ・高いド
  wrong:   { notes: [196], length: 0.18 },
  over:    { notes: [392, 330, 262, 196], length: 0.25 },
};

// ブラウザは、ユーザーが何か操作するまで音を出せない
// そのため、ボタンを押したときにこの関数を呼んで準備する
// 音が使えない環境でも、ゲームは続けられるようにする
function prepareAudio() {
  try {
    if (audio === undefined) {
      audio = new AudioContext();
    }
    if (audio.state === "suspended") {
      // resume() はあとから失敗することがある。それは try ではなく .catch で受け取る
      audio.resume().catch((problem) => console.warn("音を再開できませんでした。", problem));
    }
  } catch (problem) {
    console.warn("音を準備できませんでした。", problem);
  }
}

function playSound(name) {
  if (!soundOn) {
    return;
  }
  prepareAudio();
  if (audio === undefined) {
    return; // 準備できなかったので、音は鳴らさない
  }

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


// ===== 8. アニメーション =====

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


// ===== 9. ゲームの開始 =====

// 選ばれている難易度を調べて、ランキングを合わせる
function selectLevel() {
  levelKey = document.querySelector('input[name="level"]:checked').value;
  level = LEVELS[levelKey];
  showRanking(startRankingTitle, startRanking, 0);
  startStreak.textContent = `${level.name}の${formatStreak(loadStreaks()[levelKey])}`;
}

// すべてを最初の状態に戻して、新しいゲームを始める
function startGame() {
  stopTimer(); // 前のタイマーが残っていたら止める

  // ゲームの途中で「最初からやり直す」を押したら、やめたことになるので連続が途切れる
  // 最高記録は updateStreak の中でそのまま残る
  if (isPlaying) {
    recordStreak(false);
  }

  answer = createAnswer(level);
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
  playStreak.textContent = formatStreak(loadStreaks()[levelKey]);

  storageStatus.repaired = false; // もう知らせたので、次からは出さない
  showNotice("");

  showScreen(playScreen);
  input.focus(); // すぐに入力できるようにする

  // ここからゲームの途中。ページを閉じても分かるように、保存もしておく
  isPlaying = true;
  savePlaying(levelKey);

  countdown = startCountdown(level.seconds, showTime, showGameOver);
}


// ===== 10. ボタンの動き =====

// 「予想する」を押したとき、または Enter キーを押したとき
form.addEventListener("submit", (event) => {
  event.preventDefault(); // ページが読み込み直されるのを止める

  // 時間切れの直後に送られた予想は、受け付けない
  countdown.check();
  if (countdown.isFinished()) {
    return;
  }

  const text = cleanInput(input.value);
  const message = checkInput(text, level, guesses);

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
  writeItem(SOUND_KEY, soundOn ? "on" : "off");
  showSoundButton();
  playSound("correct"); // オンにしたときだけ、試しに鳴る
});

// ページを開いたときに、スタート画面を表示する
endLeftGame(); // 前回ゲームの途中でページを離れていたら、連続を途切れさせる
showSoundButton();
showStart();
