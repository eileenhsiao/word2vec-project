document.addEventListener("DOMContentLoaded", () => {
  const navLinks = document.querySelectorAll('a[href^="#"]');
  const topNavbar = document.querySelector(".top-navbar");

  navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");

      // 忽略空錨點
      if (!targetId || targetId === "#") return;

      const targetElement = document.querySelector(targetId);
      if (!targetElement) return;

      event.preventDefault();

      // 動態取得目前斷點下的導覽列高度，避免遮擋目標標題
      const navbarHeight = topNavbar ? topNavbar.offsetHeight : 0;
      const targetPosition =
        targetElement.getBoundingClientRect().top + window.scrollY - navbarHeight;

      window.scrollTo({
        top: targetPosition,
        behavior: "smooth",
      });

      // 同步更新網址列 Hash（不觸發瀏覽器預設生硬跳轉）
      history.pushState(null, "", targetId);
    });
  });
  // ==================== 實際遊玩：語意猜字遊戲邏輯 ====================
  let currentPuzzle = null;
  let guesses = [];
  let latestWord = "";

  const selectEl = document.getElementById("puzzle-select");
  const giveupBtn = document.getElementById("giveup-btn");
  const resetBtn = document.getElementById("reset-btn");
  const hintBox = document.getElementById("hint-box");
  const inputEl = document.getElementById("guess-input");
  const btnEl = document.getElementById("guess-btn");
  const msgEl = document.getElementById("message");
  const listEl = document.getElementById("guess-list");

  function getStorageKey(puzzleId) {
    return `my_semantle_puzzle_${puzzleId}`;
  }

  function saveProgress() {
    if (!currentPuzzle) return;
    const dataToSave = {
      guesses: guesses,
      latestWord: latestWord,
    };
    localStorage.setItem(getStorageKey(currentPuzzle.id), JSON.stringify(dataToSave));
  }

  function loadProgress(puzzleId) {
    const saved = localStorage.getItem(getStorageKey(puzzleId));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        guesses = parsed.guesses || [];
        latestWord = parsed.latestWord || "";
        return;
      } catch (e) {
        console.error("存檔讀取失敗，將重置進度", e);
      }
    }
    guesses = [];
    latestWord = "";
  }

  async function initSemantle() {
    if (!selectEl) return;
    try {
      const res = await fetch("./puzzles/index.json");
      const indexData = await res.json();

      indexData.forEach((item) => {
        const opt = document.createElement("option");
        opt.value = item.file;
        const saved = localStorage.getItem(getStorageKey(item.id));
        const isSolved = saved && JSON.parse(saved).guesses?.some((g) => g.rank === 0);
        opt.textContent = `第 ${item.id} 題 ${isSolved ? "✅" : ""}`;
        selectEl.appendChild(opt);
      });

      const lastPuzzleFile = localStorage.getItem("my_semantle_last_puzzle");
      const targetFile = indexData.some((i) => i.file === lastPuzzleFile)
        ? lastPuzzleFile
        : indexData[0]?.file;

      if (targetFile) {
        selectEl.value = targetFile;
        loadPuzzle(targetFile);
      }

      selectEl.addEventListener("change", (e) => {
        const selectedFile = e.target.value;
        localStorage.setItem("my_semantle_last_puzzle", selectedFile);

        // 1. 切換當下立刻清空記憶體狀態與畫面表格，避免殘留上一題紀錄
        guesses = [];
        latestWord = "";
        msgEl.textContent = "";
        hintBox.textContent = "載入題庫中...";
        renderTable();

        loadPuzzle(selectedFile);
      });
    } catch (err) {
      msgEl.textContent = "無法讀取題庫，請確認 puzzles 資料夾已上傳並使用伺服器開啟。";
    }
  }

  async function loadPuzzle(filePath) {
    try {
      const normalizedPath = filePath.startsWith("./") ? filePath : `./${filePath}`;
      const res = await fetch(normalizedPath);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const puzzleData = await res.json();

      // 2. 防止快速連點切換關卡時，舊請求較晚回來蓋掉目前選中的關卡
      if (selectEl && selectEl.value !== filePath) return;

      currentPuzzle = puzzleData;

      // 3. 讀取該題本地存檔（無存檔時會自動將 guesses 設為 []）
      loadProgress(currentPuzzle.id);
      msgEl.textContent = "";

      hintBox.innerHTML = `
        本題線索：最接近的第 1 名相似度為 <strong>${currentPuzzle.top1_score}%</strong>，
        第 10 名為 <strong>${currentPuzzle.top10_score}%</strong>，
        第 1000 名門檻為 <strong>${currentPuzzle.top1000_score}%</strong>。
      `;

      const solvedRecord = guesses.find((g) => g.rank === 0);
      if (solvedRecord) {
        msgEl.style.color = "#198754";
        msgEl.textContent = `🎉 本題已破關！答案是 "${solvedRecord.word}"（共猜了 ${guesses.length} 次）。`;
      }

      // 4. 立即重繪表格（若該題有歷史紀錄會立刻顯示，沒紀錄則維持空白）
      renderTable();
    } catch (err) {
      console.error("載入題目失敗：", err);
      msgEl.style.color = "#a5a5a5";
      msgEl.textContent = "此關卡題庫載入失敗，請確認檔案路徑是否正確。";
    }
  }

  function handleGuess() {
    if (!currentPuzzle) return;
    const word = inputEl.value.toLowerCase().trim();
    inputEl.value = "";
    msgEl.textContent = "";
    msgEl.style.color = "#dc3545";

    if (!word || !/^[a-z]+$/.test(word)) {
      msgEl.textContent = "請輸入有效的純英文字母單字。";
      return;
    }

    if (guesses.some((g) => g.word === word)) {
      msgEl.textContent = `你已經猜過 "${word}" 了！`;
      latestWord = word;
      saveProgress();
      renderTable();
      return;
    }

    const record = currentPuzzle.words[word];
    let score = 0;
    let rank = null;

    // 判定是否在前 5000 名內
    if (record && record[1] <= 5000) {
      score = record[0];
      rank = record[1];
    } else {
      score = 0;
      rank = 5001; // 5000 名以外
    }

    latestWord = word;
    guesses.push({
      order: guesses.length + 1,
      word: word,
      score: score,
      rank: rank,
    });

    saveProgress();

    if (rank === 0) {
      msgEl.style.color = "#198754";
      msgEl.textContent = `恭喜答對！答案就是 "${word}"（共猜了 ${guesses.length} 次）！`;
      const currentOption = selectEl.options[selectEl.selectedIndex];
      if (!currentOption.textContent.includes("✅")) {
        currentOption.textContent += " ✅";
      }
    }

    renderTable();
  }

  function renderTable() {
    const sorted = [...guesses].sort((a, b) => b.score - a.score);
    listEl.innerHTML = "";

    sorted.forEach((item) => {
      const tr = document.createElement("tr");
      if (item.word === latestWord) tr.classList.add("latest-guess");

      let rankDisplay = "";
      let barHtml = "";

      if (item.rank === 0) {
        rankDisplay = "🎉 正確答案！";
        barHtml = `<div class="bar-bg"><div class="bar-fill" style="width: 100%;"></div></div>`;
      } else if (item.rank <= 1000) {
        rankDisplay = `第 ${item.rank} 名 / 1000`;
        const barPercent = Math.max(5, Math.round(((1000 - item.rank) / 1000) * 100));
        barHtml = `<div class="bar-bg"><div class="bar-fill" style="width: ${barPercent}%;"></div></div>`;
      } else if (item.rank <= 5000) {
        // 1001 ~ 5000 名：只顯示排名文字，不產生 barHtml
        rankDisplay = `第 ${item.rank} 名 / 5000`;
      } else {
        rankDisplay = "距離很遠 (5000名外)";
      }

      const scoreText = item.rank <= 5000 ? `${item.score.toFixed(2)}%` : "--";

      tr.innerHTML = `
        <td>${item.order}</td>
        <td><strong>${item.word}</strong></td>
        <td>${scoreText}</td>
        <td>
          <div style="font-size: 0.82rem; ${barHtml ? "margin-bottom: 4px;" : ""}">${rankDisplay}</div>
          ${barHtml}
        </td>
      `;
      listEl.appendChild(tr);
    });
  }

  if (resetBtn && btnEl && inputEl) {
    resetBtn.addEventListener("click", () => {
      if (!currentPuzzle) return;
      if (confirm(`確定要清除「第 ${currentPuzzle.id} 題」的所有猜測紀錄並重新開始嗎？`)) {
        localStorage.removeItem(getStorageKey(currentPuzzle.id));
        guesses = [];
        latestWord = "";
        msgEl.textContent = "";
        const currentOption = selectEl.options[selectEl.selectedIndex];
        currentOption.textContent = `第 ${currentPuzzle.id} 題 `;
        renderTable();
      }
    });

    if (giveupBtn) {
      giveupBtn.addEventListener("click", () => {
        if (!currentPuzzle) return;
        if (confirm("確定要放棄並直接查看本題答案嗎？")) {
          msgEl.style.color = "#0d6efd";
          msgEl.textContent = `本題的正確答案是：「${currentPuzzle.target}」`;
        }
      });
    }

    btnEl.addEventListener("click", handleGuess);
    inputEl.addEventListener("keypress", (e) => {
      if (e.key === "Enter") handleGuess();
    });

    initSemantle();
  }

  // ==================== 圖片點擊放大燈箱 (Lightbox) ====================
  const lightboxModal = document.getElementById("image-lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");

  if (lightboxModal && lightboxImg) {
    // 支援頁面上所有帶有 .zoomable-img 的圖片（包含未來在視覺化說明加入的圖）
    document.addEventListener("click", (e) => {
      if (e.target.classList.contains("zoomable-img")) {
        lightboxImg.src = e.target.src;
        lightboxCaption.textContent = e.target.alt || "";
        lightboxModal.classList.add("active");
        lightboxModal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden"; // 鎖定背景捲動
      }
    });

    const closeLightbox = () => {
      lightboxModal.classList.remove("active");
      lightboxModal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };

    if (lightboxClose) {
      lightboxClose.addEventListener("click", closeLightbox);
    }

    // 點擊黑色遮罩背景關閉（點擊圖片本身不關閉）
    lightboxModal.addEventListener("click", (e) => {
      if (e.target === lightboxModal) {
        closeLightbox();
      }
    });

    // 按下 Esc 鍵關閉
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && lightboxModal.classList.contains("active")) {
        closeLightbox();
      }
    });
  }
});