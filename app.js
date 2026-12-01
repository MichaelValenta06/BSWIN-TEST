document.addEventListener("DOMContentLoaded", () => {
    // State
    let currentQuestions = [];
    let currentIndex = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let currentMode = "shuffle-mix";
    let answeredCurrent = false;

    // Elements
    const views = {
        menu: document.getElementById("menuView"),
        quiz: document.getElementById("quizView"),
        summary: document.getElementById("summaryView"),
        all: document.getElementById("allView")
    };

    const totalCountBadge = document.getElementById("totalCountBadge");
    const topicSelect = document.getElementById("topicSelect");
    const allTopicFilter = document.getElementById("allTopicFilter");
    const searchInput = document.getElementById("searchInput");

    const quizProgress = document.getElementById("quizProgress");
    const scoreCorrect = document.getElementById("scoreCorrect");
    const scoreWrong = document.getElementById("scoreWrong");
    const progressBar = document.getElementById("progressBar");

    const questionTopic = document.getElementById("questionTopic");
    const questionTypeBadge = document.getElementById("questionTypeBadge");
    const questionText = document.getElementById("questionText");
    const abcdContainer = document.getElementById("abcdContainer");
    const inputContainer = document.getElementById("inputContainer");
    const textAnswerInput = document.getElementById("textAnswerInput");
    const submitTextBtn = document.getElementById("submitTextBtn");

    const feedbackBox = document.getElementById("feedbackBox");
    const feedbackStatus = document.getElementById("feedbackStatus");
    const feedbackDetail = document.getElementById("feedbackDetail");
    const nextQuestionBtn = document.getElementById("nextQuestionBtn");

    // Theme setup
    const savedTheme = localStorage.getItem("sw-theme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);

    document.getElementById("themeToggle").addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("sw-theme", next);
    });

    // Populate Topics
    const topics = [...new Set(QUESTIONS_DATA.map(item => item.topic))];
    topics.forEach(topic => {
        const opt1 = document.createElement("option");
        opt1.value = topic;
        opt1.textContent = topic;
        topicSelect.appendChild(opt1);

        const opt2 = document.createElement("option");
        opt2.value = topic;
        opt2.textContent = topic;
        allTopicFilter.appendChild(opt2);
    });

    totalCountBadge.textContent = QUESTIONS_DATA.length;

    // Navigation helper
    function showView(viewName) {
        Object.values(views).forEach(v => v.classList.remove("active"));
        views[viewName].classList.add("active");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    document.getElementById("homeBtn").addEventListener("click", () => showView("menu"));
    document.getElementById("backFromQuizBtn").addEventListener("click", () => showView("menu"));
    document.getElementById("backFromSummaryBtn").addEventListener("click", () => showView("menu"));
    document.getElementById("backFromAllBtn").addEventListener("click", () => showView("menu"));

    // Menu cards click
    document.querySelectorAll(".menu-card").forEach(card => {
        card.addEventListener("click", () => {
            const mode = card.getAttribute("data-mode");
            if (mode === "all") {
                allTopicFilter.value = topicSelect.value;
                renderAllList();
                showView("all");
            } else {
                startQuiz(mode);
            }
        });
    });

    document.getElementById("restartQuizBtn").addEventListener("click", () => {
        startQuiz(currentMode);
    });

    // Fisher-Yates shuffle
    function shuffleArray(arr) {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    // Normalize string for text comparison
    function normalize(str) {
        return str
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/['".,!?()\-–]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    // Start Quiz
    function startQuiz(mode) {
        currentMode = mode;
        const selectedTopic = topicSelect.value;

        let pool = selectedTopic === "all"
            ? [...QUESTIONS_DATA]
            : QUESTIONS_DATA.filter(q => q.topic === selectedTopic);

        if (mode === "shuffle-input") {
            const shortPool = pool.filter(q => q.shortAnswer);
            pool = shortPool.length > 0 ? shortPool : pool;
        }

        currentQuestions = shuffleArray(pool);
        currentIndex = 0;
        correctCount = 0;
        wrongCount = 0;

        updateStatsUI();
        renderQuestion();
        showView("quiz");
    }

    function updateStatsUI() {
        quizProgress.textContent = `${Math.min(currentIndex + 1, currentQuestions.length)} / ${currentQuestions.length}`;
        scoreCorrect.textContent = correctCount;
        scoreWrong.textContent = wrongCount;
        const pct = (currentIndex / currentQuestions.length) * 100;
        progressBar.style.width = `${pct}%`;
    }

    function getDistractors(correctItem) {
        const isBool = correctItem.a === "True" || correctItem.a === "False";
        if (isBool) {
            return shuffleArray(["True", "False"]);
        }

        // Prefer distractors from same topic and similar length
        const sameTopic = QUESTIONS_DATA.filter(
            item => item.topic === correctItem.topic &&
                    item.a !== correctItem.a &&
                    item.a !== "True" &&
                    item.a !== "False"
        );

        const otherTopics = QUESTIONS_DATA.filter(
            item => item.topic !== correctItem.topic &&
                    item.a !== correctItem.a &&
                    item.a !== "True" &&
                    item.a !== "False"
        );

        const candidates = [...shuffleArray(sameTopic), ...shuffleArray(otherTopics)];
        const uniqueAnswers = new Set([correctItem.a]);

        for (const cand of candidates) {
            if (uniqueAnswers.size >= 4) break;
            uniqueAnswers.add(cand.a);
        }

        return shuffleArray([...uniqueAnswers]);
    }

    function renderQuestion() {
        answeredCurrent = false;
        feedbackBox.classList.add("hidden");
        feedbackBox.classList.remove("correct", "wrong");
        nextQuestionBtn.classList.add("hidden");

        const item = currentQuestions[currentIndex];
        questionTopic.textContent = item.topic;
        questionText.textContent = item.q;
        updateStatsUI();

        // Decide question type (ABCD vs Short Input)
        let useInput = false;
        if (currentMode === "shuffle-input") {
            useInput = true;
        } else if (currentMode === "shuffle-mix" && item.shortAnswer && item.a !== "True" && item.a !== "False") {
            useInput = Math.random() < 0.4;
        }

        if (useInput) {
            questionTypeBadge.textContent = "Doplnění odpovědi";
            abcdContainer.classList.add("hidden");
            inputContainer.classList.remove("hidden");
            textAnswerInput.value = "";
            textAnswerInput.disabled = false;
            submitTextBtn.disabled = false;
            setTimeout(() => textAnswerInput.focus(), 50);
        } else {
            questionTypeBadge.textContent = (item.a === "True" || item.a === "False") ? "True / False" : "Výběr ABCD";
            inputContainer.classList.add("hidden");
            abcdContainer.classList.remove("hidden");
            abcdContainer.innerHTML = "";

            const options = getDistractors(item);
            const letters = ["A", "B", "C", "D"];

            options.forEach((optText, idx) => {
                const btn = document.createElement("button");
                btn.className = "option-btn";
                btn.innerHTML = `
                    <span class="option-letter">${letters[idx]}</span>
                    <span>${optText}</span>
                `;
                btn.addEventListener("click", () => handleAbcdAnswer(btn, optText, item.a));
                abcdContainer.appendChild(btn);
            });
        }
    }

    function handleAbcdAnswer(clickedBtn, selectedText, correctText) {
        if (answeredCurrent) return;
        answeredCurrent = true;

        const isCorrect = selectedText === correctText;
        const buttons = abcdContainer.querySelectorAll(".option-btn");

        buttons.forEach(btn => {
            btn.disabled = true;
            const text = btn.children[1].textContent;
            if (text === correctText) {
                btn.classList.add("correct");
            } else if (btn === clickedBtn && !isCorrect) {
                btn.classList.add("wrong");
            }
        });

        showFeedback(isCorrect, correctText);
    }

    function handleTextAnswer() {
        if (answeredCurrent) return;
        const userVal = textAnswerInput.value.trim();
        if (!userVal) return;

        answeredCurrent = true;
        textAnswerInput.disabled = true;
        submitTextBtn.disabled = true;

        const item = currentQuestions[currentIndex];
        const normUser = normalize(userVal);
        const normCorrect = normalize(item.a);

        // Accept exact match or key phrase match for longer short answers
        const isCorrect = normUser === normCorrect ||
            (normUser.length >= 3 && normCorrect.includes(normUser) && normUser.length >= normCorrect.length * 0.65);

        showFeedback(isCorrect, item.a);
    }

    submitTextBtn.addEventListener("click", handleTextAnswer);
    textAnswerInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            if (!answeredCurrent) {
                handleTextAnswer();
            } else {
                goNextQuestion();
            }
        }
    });

    function showFeedback(isCorrect, correctText) {
        if (isCorrect) {
            correctCount++;
            feedbackBox.classList.add("correct");
            feedbackStatus.textContent = "Správně!";
            feedbackDetail.textContent = `Odpověď: ${correctText}`;
        } else {
            wrongCount++;
            feedbackBox.classList.add("wrong");
            feedbackStatus.textContent = "Chybná odpověď";
            feedbackDetail.textContent = `Správná odpověď je: ${correctText}`;
        }

        scoreCorrect.textContent = correctCount;
        scoreWrong.textContent = wrongCount;
        feedbackBox.classList.remove("hidden");
        nextQuestionBtn.classList.remove("hidden");
        nextQuestionBtn.textContent = currentIndex + 1 >= currentQuestions.length ? "Zobrazit výsledky" : "Další otázka →";
    }

    function goNextQuestion() {
        currentIndex++;
        if (currentIndex >= currentQuestions.length) {
            progressBar.style.width = "100%";
            showSummary();
        } else {
            renderQuestion();
        }
    }

    nextQuestionBtn.addEventListener("click", goNextQuestion);

    function showSummary() {
        const total = currentQuestions.length;
        const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

        document.getElementById("finalCorrect").textContent = correctCount;
        document.getElementById("finalWrong").textContent = wrongCount;
        document.getElementById("finalPercent").textContent = `${pct} %`;
        document.getElementById("summaryText").textContent = `Zodpovězeno ${total} otázek z vybraného okruhu.`;

        showView("summary");
    }

    // All Questions View Rendering
    function renderAllList() {
        const query = normalize(searchInput.value);
        const topic = allTopicFilter.value;

        const filtered = QUESTIONS_DATA.filter(item => {
            const matchesTopic = topic === "all" || item.topic === topic;
            const matchesSearch = !query ||
                normalize(item.q).includes(query) ||
                normalize(item.a).includes(query);
            return matchesTopic && matchesSearch;
        });

        document.getElementById("allListCount").textContent = `Zobrazeno ${filtered.length} z ${QUESTIONS_DATA.length} otázek`;
        const listEl = document.getElementById("allQuestionsList");
        listEl.innerHTML = "";

        filtered.forEach((item, idx) => {
            const div = document.createElement("div");
            div.className = "all-item";
            div.innerHTML = `
                <div class="all-item-topic">${item.topic}</div>
                <div class="all-item-q">${idx + 1}. ${item.q}</div>
                <div class="all-item-a">✓ ${item.a}</div>
            `;
            listEl.appendChild(div);
        });
    }

    searchInput.addEventListener("input", renderAllList);
    allTopicFilter.addEventListener("change", renderAllList);
});