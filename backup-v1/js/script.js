// ==================================================
// 数字当てゲーム
//   1. 設定             5. 判定する
//   2. 画面の部品       6. 画面を書き換える
//   3. ゲームの状態     7. 最高記録
//   4. 入力チェック     8. アニメーション
//                       9. ゲームの開始とボタンの動き
// ==================================================


// ===== 1. 設定 =====
// const：あとから変えない値に使う
const MIN = 1;
const MAX = 100;
const BEST_KEY = "number-game-best"; // 最高記録を保存するときの名前


// ===== 2. 画面の部品 =====
// HTMLの id を使って部品を取り出し、名前を付けておく
const playScreen = document.querySelector("#play-screen");
const clearScreen = document.querySelector("#clear-screen");
const bigNumber = document.querySelector("#big-number");
const hint = document.querySelector("#hint");
const form = document.querySelector("#guess-form");
const input = document.querySelector("#guess-input");
const error = document.querySelector("#error");
const rangeText = document.querySelector("#range-text");
const rangeBar = document.querySelector("#range-bar");
const countText = document.querySelector("#count-text");
const historyList = document.querySelector("#history-list");
const bestText = document.querySelector("#best-text");
const clearTitle = document.querySelector("#clear-title");
const clearNumber = document.querySelector("#clear-number");
const clearCount = document.querySelector("#clear-count");
const clearBest = document.querySelector("#clear-best");
const confetti = document.querySelector("#confetti");


// ===== 3. ゲームの状態 =====
// let：あとから変わる値に使う
let answer;   // 正解の数字
let guesses;  // 予想した数字の一覧（配列）。長さが、そのまま試行回数になる
let low;      // 答えがありそうな範囲の、一番小さい数
let high;     // 答えがありそうな範囲の、一番大きい数


// 1〜100のランダムな整数を作る
function createAnswer() {
  // Math.random() は 0以上1未満の小数。100倍すると 0〜99.99…
  // Math.floor() で小数点から下を切り捨てて 0〜99、最後に1を足して 1〜100
  return Math.floor(Math.random() * (MAX - MIN + 1)) + MIN;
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
  if (number < MIN || number > MAX) {
    return `${MIN}〜${MAX}の数字を入力してください。`;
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
}

// 範囲のバーと回数を、今の状態に合わせる
function showRange() {
  countText.textContent = guesses.length;

  if (low === high) {
    rangeText.textContent = low;
  } else {
    rangeText.textContent = `${low}〜${high}`;
  }

  // 数字が全部で100個なので、1個ぶんの幅は1%
  const total = MAX - MIN + 1;
  rangeBar.style.left = `${((low - MIN) / total) * 100}%`;
  rangeBar.style.width = `${((high - low + 1) / total) * 100}%`;
}

// エラーを表示する。空の文字を渡すと、エラーが消える
function showError(message) {
  error.textContent = message;
  input.classList.toggle("has-error", message !== "");
  input.setAttribute("aria-invalid", message !== "");
}

// クリア画面を表示する
function showClear() {
  const count = guesses.length;
  const isNewRecord = saveBest(count);

  clearNumber.textContent = answer;
  clearCount.textContent = count;
  clearBest.textContent = isNewRecord ? "新記録！" : `最高記録は${loadBest()}回です`;
  clearBest.classList.toggle("is-new", isNewRecord);

  playScreen.hidden = true;
  clearScreen.hidden = false;
  window.scrollTo(0, 0);
  clearTitle.focus(); // 読み上げソフトに「正解！」を伝える

  showBest();
  throwConfetti();
}


// ===== 7. 最高記録 =====

// 保存した記録を読み込む。まだなければ null（何もない）を返す
function loadBest() {
  const saved = localStorage.getItem(BEST_KEY);
  return saved === null ? null : Number(saved); // 保存された値は文字なので、数字に戻す
}

// 今回の回数が一番少なければ保存する。新記録なら true を返す
function saveBest(count) {
  const best = loadBest();
  if (best === null || count < best) {
    localStorage.setItem(BEST_KEY, count);
    return true;
  }
  return false;
}

function showBest() {
  const best = loadBest();
  bestText.textContent = best === null ? "まだなし" : `${best}回`;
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


// ===== 9. ゲームの開始とボタンの動き =====

// すべてを最初の状態に戻して、新しいゲームを始める
function startGame() {
  answer = createAnswer();
  guesses = [];
  low = MIN;
  high = MAX;

  bigNumber.textContent = "?";
  bigNumber.className = "big-number";
  hint.textContent = `${MIN}〜${MAX}のどれかを当ててください`;
  hint.className = "hint is-start";
  historyList.replaceChildren(); // 履歴を空にする
  confetti.replaceChildren();
  input.value = "";

  showError("");
  showRange();
  showBest();

  clearScreen.hidden = true;
  playScreen.hidden = false;
}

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

// 「最初からやり直す」と「もう一度遊ぶ」は、どちらも新しいゲームを始める
document.querySelector("#reset-button").addEventListener("click", () => {
  startGame();
  input.focus();
});
document.querySelector("#again-button").addEventListener("click", () => {
  startGame();
  input.focus();
});

// ページを開いたときに、最初のゲームを始める
startGame();
