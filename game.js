// ============================================================================
// 과몰입 성향 생존기 - 게임 엔진 & Vercel Analytics 연동
// ============================================================================

(function () {
  const { MBTI_PROFILES, TUTORIAL_QUESTIONS, THEMES, SCENARIOS } = window.GAME_DATA;

  const MAX_TURNS = 7;
  const AXES = [
    { key: "EI", left: "I", right: "E", labelLeft: "I (내향)", labelRight: "E (외향)" },
    { key: "NS", left: "S", right: "N", labelLeft: "S (현실)", labelRight: "N (직관)" },
    { key: "TF", left: "F", right: "T", labelLeft: "F (감성)", labelRight: "T (이성)" },
    { key: "JP", left: "P", right: "J", labelLeft: "P (즉흥)", labelRight: "J (계획)" }
  ];

  // 상태 관리
  const state = {
    selectedMbti: null,
    selectionMethod: "direct", // 'direct' | 'quiz'
    quizAnswers: {},
    selectedTheme: null,
    aiApiKey: sessionStorage.getItem("mbti_gemini_key") || "",
    aiMode: false,

    // 인게임 상태
    turn: 1,
    mental: 100,
    crisis: 0,
    maskCount: 0,
    instinctCount: 0,
    axesScore: { EI: 50, NS: 50, TF: 50, JP: 50 }, // 0=left(I/S/F/P), 100=right(E/N/T/J)
    deck: [],
    currentScenario: null,
    history: [],
    aiHistoryText: "",
    isLoadingTurn: false,
    analyticsLogs: []
  };

  // DOM 참조
  const el = {
    screenSetup: document.getElementById("screenSetup"),
    screenGame: document.getElementById("screenGame"),
    screenResult: document.getElementById("screenResult"),
    btnHome: document.getElementById("btnHome"),
    btnAiConfig: document.getElementById("btnAiConfig"),
    aiModeBadge: document.getElementById("aiModeBadge"),
    btnAnalytics: document.getElementById("btnAnalytics"),
    analyticsCountBadge: document.getElementById("analyticsCountBadge"),

    tabDirectMbti: document.getElementById("tabDirectMbti"),
    tabQuizMbti: document.getElementById("tabQuizMbti"),
    panelDirectMbti: document.getElementById("panelDirectMbti"),
    panelQuizMbti: document.getElementById("panelQuizMbti"),
    quizContainer: document.getElementById("quizContainer"),
    selectedMbtiBanner: document.getElementById("selectedMbtiBanner"),
    selectedMbtiEmoji: document.getElementById("selectedMbtiEmoji"),
    selectedMbtiCode: document.getElementById("selectedMbtiCode"),
    selectedMbtiTitle: document.getElementById("selectedMbtiTitle"),
    selectedMbtiMeme: document.getElementById("selectedMbtiMeme"),
    themeGrid: document.getElementById("themeGrid"),
    btnStartGame: document.getElementById("btnStartGame"),

    hudTurn: document.getElementById("hudTurn"),
    hudMbti: document.getElementById("hudMbti"),
    hudTheme: document.getElementById("hudTheme"),
    hudMaskRatio: document.getElementById("hudMaskRatio"),
    mentalValueText: document.getElementById("mentalValueText"),
    mentalBar: document.getElementById("mentalBar"),
    crisisLabelText: document.getElementById("crisisLabelText"),
    crisisValueText: document.getElementById("crisisValueText"),
    crisisBar: document.getElementById("crisisBar"),
    axesMiniGrid: document.getElementById("axesMiniGrid"),

    gmSourceBadge: document.getElementById("gmSourceBadge"),
    scenarioTitle: document.getElementById("scenarioTitle"),
    scenarioText: document.getElementById("scenarioText"),
    choicesList: document.getElementById("choicesList"),
    feedbackBox: document.getElementById("feedbackBox"),
    feedbackTag: document.getElementById("feedbackTag"),
    feedbackDeltas: document.getElementById("feedbackDeltas"),
    feedbackRoast: document.getElementById("feedbackRoast"),
    feedbackSoulMsg: document.getElementById("feedbackSoulMsg"),
    btnNextTurn: document.getElementById("btnNextTurn"),

    resultOutcomeBadge: document.getElementById("resultOutcomeBadge"),
    resultEmoji: document.getElementById("resultEmoji"),
    resultTitle: document.getElementById("resultTitle"),
    resultDesc: document.getElementById("resultDesc"),
    resMbtiShift: document.getElementById("resMbtiShift"),
    resMental: document.getElementById("resMental"),
    resMaskRatio: document.getElementById("resMaskRatio"),
    resTurns: document.getElementById("resTurns"),
    resultAxesBars: document.getElementById("resultAxesBars"),
    resultLogList: document.getElementById("resultLogList"),
    btnCopyResult: document.getElementById("btnCopyResult"),
    btnReplay: document.getElementById("btnReplay"),

    modalAi: document.getElementById("modalAi"),
    closeModalAi: document.getElementById("closeModalAi"),
    geminiApiKeyInput: document.getElementById("geminiApiKeyInput"),
    btnDisableAi: document.getElementById("btnDisableAi"),
    btnSaveAi: document.getElementById("btnSaveAi"),

    modalAnalytics: document.getElementById("modalAnalytics"),
    closeModalAnalytics: document.getElementById("closeModalAnalytics"),
    analyticsLogList: document.getElementById("analyticsLogList"),
    toast: document.getElementById("toast")
  };

  // --------------------------------------------------------------------------
  // Vercel Web Analytics 트래킹 헬퍼
  // --------------------------------------------------------------------------
  function trackEvent(name, data = {}) {
    try {
      if (typeof window.va === "function") {
        window.va("event", { name, data });
      }
    } catch (_) {
      // ignore
    }

    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 8);
    state.analyticsLogs.unshift({ name, data, time: timeStr });
    if (state.analyticsLogs.length > 50) state.analyticsLogs.pop();

    el.analyticsCountBadge.textContent = String(state.analyticsLogs.length);
    renderAnalyticsModal();
  }

  function renderAnalyticsModal() {
    if (state.analyticsLogs.length === 0) {
      el.analyticsLogList.innerHTML = `<div class="empty-log">아직 기록된 이벤트가 없습니다. 게임을 시작해 보세요!</div>`;
      return;
    }
    el.analyticsLogList.innerHTML = state.analyticsLogs
      .map(
        (item) => `
      <div class="analytics-item">
        <div class="analytics-item-head">
          <span class="analytics-ev-name">va('event', '${item.name}')</span>
          <span class="analytics-ev-time">${item.time}</span>
        </div>
        <div class="analytics-ev-data">${escapeHtml(JSON.stringify(item.data))}</div>
      </div>`
      )
      .join("");
  }

  // --------------------------------------------------------------------------
  // 유틸리티
  // --------------------------------------------------------------------------
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.toast.classList.add("hidden"), 2600);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function switchScreen(target) {
    [el.screenSetup, el.screenGame, el.screenResult].forEach((s) => s.classList.remove("active"));
    target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // --------------------------------------------------------------------------
  // 초기 화면 렌더링
  // --------------------------------------------------------------------------
  function initSetupUI() {
    // 16 MBTI 칩 렌더링
    el.panelDirectMbti.innerHTML = Object.values(MBTI_PROFILES)
      .map(
        (m) => `
      <button type="button" class="mbti-chip" data-mbti="${m.name}">
        <span class="mbti-chip-emoji">${m.emoji}</span>
        <span class="mbti-chip-code">${m.name}</span>
        <span class="mbti-chip-title">${m.title}</span>
      </button>`
      )
      .join("");

    el.panelDirectMbti.querySelectorAll(".mbti-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectMbti(btn.dataset.mbti, "direct");
      });
    });

    // 4문항 퀴즈 렌더링
    el.quizContainer.innerHTML = TUTORIAL_QUESTIONS.map(
      (q, idx) => `
      <div class="quiz-q-item">
        <div class="quiz-q-title">${q.title}</div>
        <div class="quiz-opts">
          ${q.options
            .map(
              (opt) => `
            <button type="button" class="quiz-opt-btn" data-axis="${q.axis}" data-trait="${opt.trait}" data-idx="${idx}">
              ${opt.text}
            </button>`
            )
            .join("")}
        </div>
      </div>`
    ).join("");

    el.quizContainer.querySelectorAll(".quiz-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const axis = btn.dataset.axis;
        const trait = btn.dataset.trait;
        state.quizAnswers[axis] = trait;

        // 버튼 선택 표시 갱신
        btn.parentElement.querySelectorAll(".quiz-opt-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");

        // 4문항 모두 선택되면 MBTI 계산
        if (Object.keys(state.quizAnswers).length === 4) {
          const code =
            state.quizAnswers.EI +
            state.quizAnswers.NS +
            state.quizAnswers.TF +
            state.quizAnswers.JP;
          selectMbti(code, "quiz");
        }
      });
    });

    // 테마 그리드 렌더링
    el.themeGrid.innerHTML = Object.values(THEMES)
      .map(
        (t) => `
      <button type="button" class="theme-card" data-theme="${t.id}">
        <div class="theme-card-top">
          <span class="theme-icon">${t.icon}</span>
          <span class="theme-badge">${t.badge}</span>
        </div>
        <div class="theme-name">${t.name}</div>
        <div class="theme-desc">${t.desc}</div>
      </button>`
      )
      .join("");

    el.themeGrid.querySelectorAll(".theme-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedTheme = btn.dataset.theme;
        el.themeGrid.querySelectorAll(".theme-card").forEach((c) => c.classList.remove("selected"));
        btn.classList.add("selected");
        updateStartButton();
      });
    });

    // AI 모드 초기화
    if (state.aiApiKey) {
      state.aiMode = true;
      el.geminiApiKeyInput.value = state.aiApiKey;
    }
    updateAiBadge();
  }

  function selectMbti(code, method) {
    state.selectedMbti = code;
    state.selectionMethod = method;

    el.panelDirectMbti.querySelectorAll(".mbti-chip").forEach((c) => {
      c.classList.toggle("selected", c.dataset.mbti === code);
    });

    const profile = MBTI_PROFILES[code];
    el.selectedMbtiEmoji.textContent = profile.emoji;
    el.selectedMbtiCode.textContent = profile.name;
    el.selectedMbtiTitle.textContent = profile.title;
    el.selectedMbtiMeme.textContent = `"${profile.meme}"`;
    el.selectedMbtiBanner.classList.remove("hidden");

    updateStartButton();
  }

  function updateStartButton() {
    if (state.selectedMbti && state.selectedTheme) {
      const theme = THEMES[state.selectedTheme];
      el.btnStartGame.disabled = false;
      el.btnStartGame.textContent = `${theme.icon} [${state.selectedMbti}]로 '${theme.name}' 생존 시작하기!`;
    } else if (state.selectedMbti) {
      el.btnStartGame.disabled = true;
      el.btnStartGame.textContent = "시나리오 테마를 선택해 주세요";
    } else if (state.selectedTheme) {
      el.btnStartGame.disabled = true;
      el.btnStartGame.textContent = "나의 MBTI를 선택해 주세요";
    } else {
      el.btnStartGame.disabled = true;
      el.btnStartGame.textContent = "MBTI와 테마를 선택해 주세요";
    }
  }

  // --------------------------------------------------------------------------
  // 게임 시작 & 턴 진행
  // --------------------------------------------------------------------------
  function startGame() {
    if (!state.selectedMbti || !state.selectedTheme) return;

    state.turn = 1;
    state.mental = 100;
    state.crisis = 0;
    state.maskCount = 0;
    state.instinctCount = 0;
    state.history = [];
    state.aiHistoryText = "";

    // 초기 4대 지표 세팅 (본인 성향 쪽으로 70 기울어져 시작)
    const m = state.selectedMbti;
    state.axesScore = {
      EI: m[0] === "E" ? 70 : 30,
      NS: m[1] === "N" ? 70 : 30,
      TF: m[2] === "T" ? 70 : 30,
      JP: m[3] === "J" ? 70 : 30
    };

    // 해당 테마의 12개 시나리오 중 7개를 랜덤 셔플
    state.deck = shuffle(SCENARIOS[state.selectedTheme]).slice(0, MAX_TURNS);

    trackEvent("game_start", {
      mbti: state.selectedMbti,
      theme: state.selectedTheme,
      selection_method: state.selectionMethod,
      mode: state.aiMode ? "ai_gm" : "builtin"
    });

    switchScreen(el.screenGame);
    loadTurn();
  }

  async function loadTurn() {
    el.feedbackBox.classList.add("hidden");
    renderHud();

    if (state.aiMode && state.aiApiKey) {
      await loadAiTurn();
    } else {
      const scenario = state.deck[state.turn - 1];
      renderScenario(scenario, false);
    }
  }

  function renderHud() {
    const theme = THEMES[state.selectedTheme];
    el.hudTurn.textContent = `TURN ${state.turn} / ${MAX_TURNS}`;
    el.hudMbti.textContent = state.selectedMbti;
    el.hudTheme.textContent = `${theme.icon} ${theme.name}`;

    const totalPicks = state.maskCount + state.instinctCount;
    const maskRatio = totalPicks === 0 ? 0 : Math.round((state.maskCount / totalPicks) * 100);
    el.hudMaskRatio.textContent = `🎭 가면 착용률 ${maskRatio}%`;

    el.mentalValueText.textContent = `${state.mental} / 100`;
    el.mentalBar.style.width = `${Math.max(0, state.mental)}%`;
    el.mentalBar.classList.toggle("low", state.mental <= 35);

    el.crisisLabelText.textContent = `⚠️ ${theme.crisisName}`;
    el.crisisValueText.textContent = `${state.crisis}%`;
    el.crisisBar.style.width = `${Math.min(100, state.crisis)}%`;

    el.axesMiniGrid.innerHTML = AXES.map((ax) => {
      const val = state.axesScore[ax.key];
      const dominant = val >= 50 ? ax.right : ax.left;
      const pct = val >= 50 ? val : 100 - val;
      return `
        <div class="axis-mini-item">
          <div class="axis-mini-labels">
            <span>${ax.left}</span>
            <span>${dominant} ${pct}%</span>
            <span>${ax.right}</span>
          </div>
          <div class="axis-mini-track">
            <div class="axis-mini-bar" style="width: ${val}%"></div>
          </div>
        </div>`;
    }).join("");
  }

  function renderScenario(scenario, isAi) {
    state.currentScenario = scenario;
    el.gmSourceBadge.textContent = isAi ? "🤖 AI 게임 마스터 실시간 생성" : "🎙️ GM의 상황 브리핑";
    el.scenarioTitle.textContent = scenario.title;
    el.scenarioText.textContent = scenario.situation;

    // 선택지 순서를 매번 살짝 섞어서 위치 외우기 방지
    const shuffledChoices = shuffle(scenario.choices);
    el.choicesList.innerHTML = shuffledChoices
      .map(
        (c, idx) => `
      <button type="button" class="choice-btn" data-idx="${idx}">
        <span class="choice-num">${idx + 1}</span>
        <span>${escapeHtml(c.text)}</span>
      </button>`
      )
      .join("");

    const buttons = el.choicesList.querySelectorAll(".choice-btn");
    buttons.forEach((btn, idx) => {
      btn.addEventListener("click", () => handleChoice(shuffledChoices[idx], btn, buttons));
    });
  }

  function getAxisForTrait(trait) {
    if (trait === "E" || trait === "I") return { axis: "EI", dir: trait === "E" ? 1 : -1, index: 0 };
    if (trait === "N" || trait === "S") return { axis: "NS", dir: trait === "N" ? 1 : -1, index: 1 };
    if (trait === "T" || trait === "F") return { axis: "TF", dir: trait === "T" ? 1 : -1, index: 2 };
    return { axis: "JP", dir: trait === "J" ? 1 : -1, index: 3 };
  }

  function handleChoice(choice, clickedBtn, allBtns) {
    allBtns.forEach((b) => (b.disabled = true));
    clickedBtn.classList.add("picked");

    const axisInfo = getAxisForTrait(choice.trait);
    const baseTrait = state.selectedMbti[axisInfo.index];
    const isMatch = choice.trait === baseTrait; // 본능 일치 여부

    // 성향 수치 이동
    state.axesScore[axisInfo.axis] = Math.max(
      0,
      Math.min(100, state.axesScore[axisInfo.axis] + axisInfo.dir * 14)
    );

    let mentalDelta = 0;
    let crisisDelta = 0;
    let soulMsg = "";

    if (isMatch) {
      // 본능대로 행동: 멘탈 회복, 현실 위기 반영
      mentalDelta = 10;
      crisisDelta = choice.crisisDelta >= 0 ? Math.max(6, choice.crisisDelta) : 4;
      state.instinctCount += 1;
      el.feedbackTag.textContent = `🔥 본능 발동! (${choice.trait} 성향 일치)`;
      el.feedbackTag.className = "feedback-tag tag-instinct";
      soulMsg = "내 성향대로 시원하게 질렀습니다! 속은 뚫렸지만 현실의 눈치가 살짝 따갑습니다...";
    } else {
      // 사회화 가면 착용: 멘탈 크게 소모, 현실 위기는 방어
      mentalDelta = choice.crisisDelta >= 12 ? -20 : -25;
      crisisDelta = choice.crisisDelta <= 0 ? -5 : Math.min(4, Math.floor(choice.crisisDelta * 0.25));
      state.maskCount += 1;
      el.feedbackTag.textContent = `🎭 사회화 가면 착용! (${baseTrait} → ${choice.trait} 연기)`;
      el.feedbackTag.className = "feedback-tag tag-mask";
      soulMsg = "💀 영혼이 빠져나가는 느낌입니다... 사회생활을 위해 내면의 나를 억눌렀습니다.";
    }

    state.mental = Math.max(0, Math.min(100, state.mental + mentalDelta));
    state.crisis = Math.max(0, Math.min(100, state.crisis + crisisDelta));

    // 기록 저장
    state.history.push({
      turn: state.turn,
      title: state.currentScenario.title,
      trait: choice.trait,
      isMask: !isMatch,
      roast: choice.roast
    });
    state.aiHistoryText += `\n[턴 ${state.turn}] 상황: ${state.currentScenario.title} / 선택: ${choice.text} (${choice.trait})`;

    trackEvent("turn_choice", {
      theme: state.selectedTheme,
      mbti: state.selectedMbti,
      turn: state.turn,
      choice_trait: choice.trait,
      is_mask: !isMatch,
      mental_after: state.mental,
      crisis_after: state.crisis
    });

    // 피드백 UI 표시
    const deltasHtml = [];
    deltasHtml.push(
      mentalDelta >= 0
        ? `<span class="delta-pill delta-good">멘탈 +${mentalDelta}</span>`
        : `<span class="delta-pill delta-bad">멘탈 ${mentalDelta}</span>`
    );
    deltasHtml.push(
      crisisDelta <= 0
        ? `<span class="delta-pill delta-good">위기 ${crisisDelta}%</span>`
        : `<span class="delta-pill delta-warn">위기 +${crisisDelta}%</span>`
    );

    el.feedbackDeltas.innerHTML = deltasHtml.join("");
    el.feedbackRoast.textContent = `🎙️ GM: "${choice.roast}"`;
    el.feedbackSoulMsg.textContent = soulMsg;
    el.feedbackSoulMsg.classList.remove("hidden");
    el.feedbackBox.classList.remove("hidden");

    renderHud();

    // 다음 버튼 라벨
    if (state.mental <= 0 || state.crisis >= 100 || state.turn >= MAX_TURNS) {
      el.btnNextTurn.textContent = "최종 결과 확인하기 →";
    } else {
      el.btnNextTurn.textContent = `다음 턴 (${state.turn + 1}/${MAX_TURNS})으로 →`;
    }
  }

  function advanceTurn() {
    if (state.mental <= 0) {
      finishGame("burnout");
      return;
    }
    if (state.crisis >= 100) {
      finishGame("crisis");
      return;
    }
    if (state.turn >= MAX_TURNS) {
      finishGame("clear");
      return;
    }
    state.turn += 1;
    loadTurn();
  }

  // --------------------------------------------------------------------------
  // 엔딩 & 결과 카드 생성
  // --------------------------------------------------------------------------
  function getFinalMbti() {
    const s = state.axesScore;
    return (
      (s.EI >= 50 ? "E" : "I") +
      (s.NS >= 50 ? "N" : "S") +
      (s.TF >= 50 ? "T" : "F") +
      (s.JP >= 50 ? "J" : "P")
    );
  }

  function finishGame(outcome) {
    const theme = THEMES[state.selectedTheme];
    const baseMbti = state.selectedMbti;
    const finalMbti = getFinalMbti();
    const totalPicks = state.maskCount + state.instinctCount;
    const maskRatio = totalPicks === 0 ? 0 : Math.round((state.maskCount / totalPicks) * 100);

    let title = "";
    let desc = "";
    let emoji = "";
    let badgeText = "";
    let badgeClass = "";

    if (outcome === "burnout") {
      badgeText = "BAD ENDING · 번아웃 사망";
      badgeClass = "badge-fail";
      emoji = "🪫";
      title = `[기 빨려 사망한 ${baseMbti}]`;
      desc = `남들의 눈치를 보고 사회화 가면을 쓰다 못해 영혼이 완전히 증발했습니다. ${theme.name} 현장에서 조용히 로그아웃 처리되었습니다...`;
    } else if (outcome === "crisis") {
      badgeText = "BAD ENDING · 현실 위기 폭발";
      badgeClass = "badge-fail";
      emoji = "💥";
      title = `[${theme.badEndingCrisisTitle}]`;
      desc = theme.badEndingCrisisDesc;
    } else {
      badgeText = "SURVIVAL CLEAR · 7턴 완주!";
      badgeClass = "badge-clear";
      if (maskRatio >= 70) {
        emoji = "🎭";
        title = `[완벽한 사회화 가면러 ${baseMbti}]`;
        desc = `내 본능을 철저히 숨기고 상황에 맞춘 가면을 완벽하게 소화했습니다! 살아남긴 했지만 오늘 밤 침대에 눕자마자 기절할 예정입니다.`;
      } else if (maskRatio <= 15) {
        emoji = "🦁";
        title = `[순도 100% 야생의 ${finalMbti}]`;
        desc = `가면 따위 개나 줘버린 마이웨이 생존자! 본능대로 행동하면서도 끝까지 살아남은 당신은 진정한 ${finalMbti}의 표본입니다.`;
      } else if (finalMbti !== baseMbti) {
        emoji = "🧬";
        title = `[성향 세탁 완료! ${baseMbti} 호소인 ${finalMbti}]`;
        desc = `극한 상황 속에서 생존을 위해 결국 성향 자체가 변이되어 버렸습니다. 이제 당신을 ${finalMbti} 협회에서 영입하려 합니다!`;
      } else if (state.mental >= 85) {
        emoji = "🛡️";
        title = `[멘탈 강철갑옷 ${finalMbti}]`;
        desc = `적당한 눈치와 적당한 마이웨이의 황금 밸런스! ${theme.name} 세계관에서 멘탈 스크래치 하나 없이 살아남은 고인물입니다.`;
      } else {
        emoji = "🏆";
        title = `[눈치 100단 프로 생존러 ${finalMbti}]`;
        desc = `아슬아슬한 줄타기 끝에 7턴을 무사히 버텨냈습니다! 당신의 유연한 사회화 능력에 GM이 박수를 보냅니다.`;
      }
    }

    el.resultOutcomeBadge.textContent = badgeText;
    el.resultOutcomeBadge.className = `result-outcome-badge ${badgeClass}`;
    el.resultEmoji.textContent = emoji;
    el.resultTitle.textContent = title;
    el.resultDesc.textContent = desc;

    el.resMbtiShift.textContent = baseMbti === finalMbti ? `${baseMbti} (유지)` : `${baseMbti} → ${finalMbti}`;
    el.resMental.textContent = `${state.mental} / 100`;
    el.resMaskRatio.textContent = `${maskRatio}%`;
    el.resTurns.textContent = `${state.history.length} / ${MAX_TURNS} 턴`;

    // 4대 지표 상세
    el.resultAxesBars.innerHTML = AXES.map((ax) => {
      const val = state.axesScore[ax.key];
      const dom = val >= 50 ? ax.labelRight : ax.labelLeft;
      return `
        <div class="res-axis-row">
          <div class="res-axis-head">
            <span>${ax.labelLeft}</span>
            <span>${dom}</span>
            <span>${ax.labelRight}</span>
          </div>
          <div class="progress-track">
            <div class="axis-mini-bar" style="width: ${val}%"></div>
          </div>
        </div>`;
    }).join("");

    // 하이라이트 로그
    el.resultLogList.innerHTML = state.history
      .map(
        (h) =>
          `<li><strong>T${h.turn}. ${escapeHtml(h.title)}</strong> (${
            h.isMask ? "🎭 가면" : "🔥 본능"
          } · ${h.trait}) — ${escapeHtml(h.roast)}</li>`
      )
      .join("");

    state.lastResultSummary = {
      title,
      mbti: baseMbti,
      finalMbti,
      themeName: theme.name,
      outcome,
      mental: state.mental,
      maskRatio,
      turns: state.history.length
    };

    trackEvent("game_end", {
      mbti: baseMbti,
      final_mbti: finalMbti,
      theme: state.selectedTheme,
      outcome,
      ending_title: title,
      turns_survived: state.history.length,
      mask_ratio: maskRatio
    });

    switchScreen(el.screenResult);
  }

  // --------------------------------------------------------------------------
  // AI 게임 마스터 모드 (Gemini API 실시간 생성)
  // --------------------------------------------------------------------------
  async function loadAiTurn() {
    el.gmSourceBadge.textContent = "🤖 AI GM이 상황을 생성 중입니다...";
    el.scenarioTitle.textContent = `TURN ${state.turn} 시나리오 생성 중...`;
    el.scenarioText.textContent = "잠시만 기다려 주세요. 당신의 MBTI를 시험할 극한 딜레마를 짜고 있습니다...";
    el.choicesList.innerHTML = "";

    const theme = THEMES[state.selectedTheme];
    const systemPrompt = `당신은 MZ세대를 위한 초현실주의 MBTI 텍스트 생존 게임의 '게임 마스터(GM)'입니다.
플레이어 MBTI: ${state.selectedMbti}, 테마: ${theme.name}, 현재 턴: ${state.turn}/${MAX_TURNS}, 멘탈: ${state.mental}/100, 위기: ${state.crisis}%.
반드시 아래 JSON 형식으로만 응답하세요. 선택지 4개는 각각 E/I, N/S, T/F, J/P 중 서로 다른 4가지 성향을 대변해야 하며, 선택지 텍스트에 MBTI 알파벳을 직접 쓰지 마세요.
{
  "title": "짧고 강렬한 상황 제목",
  "situation": "3~4문장의 생생하고 웃긴 MZ풍 상황 묘사",
  "choices": [
    { "trait": "E 또는 I", "text": "선택지 내용", "roast": "선택 시 촌철살인 팩폭 해설 1문장", "crisisDelta": -5에서 22 사이 정수 },
    { "trait": "N 또는 S", "text": "...", "roast": "...", "crisisDelta": 0 },
    { "trait": "T 또는 F", "text": "...", "roast": "...", "crisisDelta": 10 },
    { "trait": "J 또는 P", "text": "...", "roast": "...", "crisisDelta": 12 }
  ]
}`;

    const userPrompt = `이전 진행 내역:${state.aiHistoryText || " (첫 턴 시작)"}\n위 내용과 겹치지 않는 새로운 턴 ${state.turn} 딜레마를 JSON으로 생성해 주세요.`;

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          state.aiApiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig: { responseMimeType: "application/json", temperature: 0.9 }
          })
        }
      );

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = JSON.parse(rawText);

      if (!parsed.title || !parsed.situation || !Array.isArray(parsed.choices) || parsed.choices.length < 4) {
        throw new Error("Invalid AI schema");
      }
      renderScenario(parsed, true);
    } catch (err) {
      showToast("AI GM 응답 실패 — 내장 시나리오로 자동 전환합니다.");
      const fallback = state.deck[state.turn - 1];
      renderScenario(fallback, false);
    }
  }

  function updateAiBadge() {
    if (state.aiMode && state.aiApiKey) {
      el.aiModeBadge.textContent = "ON";
      el.aiModeBadge.className = "dot-on";
    } else {
      el.aiModeBadge.textContent = "OFF";
      el.aiModeBadge.className = "dot-off";
    }
  }

  // --------------------------------------------------------------------------
  // 이벤트 바인딩
  // --------------------------------------------------------------------------
  el.tabDirectMbti.addEventListener("click", () => {
    el.tabDirectMbti.classList.add("active");
    el.tabQuizMbti.classList.remove("active");
    el.panelDirectMbti.classList.remove("hidden");
    el.panelQuizMbti.classList.add("hidden");
  });

  el.tabQuizMbti.addEventListener("click", () => {
    el.tabQuizMbti.classList.add("active");
    el.tabDirectMbti.classList.remove("active");
    el.panelQuizMbti.classList.remove("hidden");
    el.panelDirectMbti.classList.add("hidden");
  });

  el.btnStartGame.addEventListener("click", startGame);
  el.btnNextTurn.addEventListener("click", advanceTurn);
  el.btnReplay.addEventListener("click", () => switchScreen(el.screenSetup));
  el.btnHome.addEventListener("click", () => switchScreen(el.screenSetup));

  el.btnCopyResult.addEventListener("click", async () => {
    const r = state.lastResultSummary;
    if (!r) return;
    const shareText = [
      `🧠 [과몰입 성향 생존기] 결과 카드`,
      `━━━━━━━━━━━━━━━━━━`,
      `🏆 최종 칭호: ${r.title}`,
      `🎭 테마: ${r.themeName} (${r.turns}/7턴)`,
      `🧬 성향: ${r.mbti} → ${r.finalMbti}`,
      `🔋 최종 멘탈: ${r.mental}/100 | 가면 착용률: ${r.maskRatio}%`,
      `━━━━━━━━━━━━━━━━━━`,
      `나도 살아남아 보기 👉 ${window.location.href}`
    ].join("\n");

    try {
      await navigator.clipboard.writeText(shareText);
      showToast("결과 카드가 클립보드에 복사되었습니다! SNS에 붙여넣어 보세요 🔥");
      trackEvent("result_shared", {
        mbti: r.mbti,
        theme: state.selectedTheme,
        ending_title: r.title
      });
    } catch (_) {
      showToast("복사에 실패했습니다. 브라우저 권한을 확인해 주세요.");
    }
  });

  // AI 모달
  el.btnAiConfig.addEventListener("click", () => el.modalAi.classList.remove("hidden"));
  el.closeModalAi.addEventListener("click", () => el.modalAi.classList.add("hidden"));
  el.btnDisableAi.addEventListener("click", () => {
    state.aiMode = false;
    updateAiBadge();
    el.modalAi.classList.add("hidden");
    showToast("내장 48종 시나리오 모드로 설정되었습니다.");
  });
  el.btnSaveAi.addEventListener("click", () => {
    const key = el.geminiApiKeyInput.value.trim();
    if (!key) {
      showToast("Gemini API 키를 입력해 주세요.");
      return;
    }
    state.aiApiKey = key;
    state.aiMode = true;
    sessionStorage.setItem("mbti_gemini_key", key);
    updateAiBadge();
    el.modalAi.classList.add("hidden");
    showToast("AI 게임 마스터 모드가 활성화되었습니다!");
    trackEvent("mode_switch", { mode: "ai_gm" });
  });

  // Analytics 모달
  el.btnAnalytics.addEventListener("click", () => {
    renderAnalyticsModal();
    el.modalAnalytics.classList.remove("hidden");
  });
  el.closeModalAnalytics.addEventListener("click", () => el.modalAnalytics.classList.add("hidden"));

  // 모달 바깥 클릭 닫기
  [el.modalAi, el.modalAnalytics].forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m) m.classList.add("hidden");
    });
  });

  initSetupUI();
})();
