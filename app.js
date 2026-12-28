const STORAGE_KEY = "gyaan-pargaas-tests-v1";
const letters = ["A", "B", "C", "D"];
const screens = {
  library: document.querySelector("#library-screen"),
  builder: document.querySelector("#builder-screen"),
  quiz: document.querySelector("#quiz-screen"),
};
const notice = document.querySelector("#notice");
let tests = [];
let startupError = "";
try {
  tests = loadTests();
} catch (error) {
  startupError = error.message;
}
let draftQuestions = [];
let currentQuiz = null;
let noticeTimer;
let installPrompt = null;

function loadTests() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  const parsed = JSON.parse(stored);
  if (!Array.isArray(parsed) || parsed.some((test) => !isValidTest(test))) {
    throw new Error("Saved test data is invalid. Import a valid backup to continue.");
  }
  return parsed;
}

function isValidTest(test) {
  return Boolean(
    test &&
    typeof test.id === "string" &&
    typeof test.title === "string" &&
    Array.isArray(test.questions) &&
    test.questions.length > 0 &&
    test.questions.every((question) =>
      question &&
      typeof question.prompt === "string" &&
      Array.isArray(question.options) &&
      question.options.length === 4 &&
      question.options.every((option) => typeof option === "string") &&
      Number.isInteger(question.answer) &&
      question.answer >= 0 &&
      question.answer <= 3
    )
  );
}

function saveTests() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tests));
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function announce(message, isError = false) {
  window.clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.toggle("error", isError);
  notice.hidden = false;
  noticeTimer = window.setTimeout(() => { notice.hidden = true; }, 5000);
}

function setScreen(name) {
  Object.entries(screens).forEach(([key, element]) => { element.hidden = key !== name; });
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.screen === name;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  if (name === "library") renderLibrary();
  if (name === "builder") renderDraft();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderLibrary() {
  const list = document.querySelector("#test-list");
  const empty = document.querySelector("#empty-state");
  empty.hidden = tests.length > 0;
  list.innerHTML = tests.map((test) => `
    <article class="test-card">
      <div class="test-card-top">
        <div>
          <h3>${escapeHTML(test.title)}</h3>
          ${test.category ? `<span class="test-category">${escapeHTML(test.category)}</span>` : ""}
        </div>
      </div>
      <p class="test-meta">${test.questions.length} ${test.questions.length === 1 ? "question" : "questions"}</p>
      <div class="card-actions">
        <button class="button button-primary" data-action="start" data-id="${escapeHTML(test.id)}">Take test</button>
        <button class="button button-outline" data-action="export" data-id="${escapeHTML(test.id)}">Export JSON</button>
        <button class="text-button" data-action="delete" data-id="${escapeHTML(test.id)}">Delete</button>
      </div>
    </article>
  `).join("");
}

function readQuestionForm() {
  const question = {
    prompt: document.querySelector("#question-prompt").value.trim(),
    options: [0, 1, 2, 3].map((index) => document.querySelector(`#option-${index}`).value.trim()),
    answer: Number(document.querySelector("#correct-answer").value),
    section: document.querySelector("#question-section").value.trim(),
    topic: document.querySelector("#question-topic").value.trim(),
    explanation: document.querySelector("#question-explanation").value.trim(),
  };
  if (!question.prompt || question.options.some((option) => !option)) {
    throw new Error("Add the question and all four answer options first.");
  }
  return question;
}

function clearQuestionForm() {
  ["#question-prompt", "#option-0", "#option-1", "#option-2", "#option-3",
    "#question-section", "#question-topic", "#question-explanation"].forEach((selector) => {
    document.querySelector(selector).value = "";
  });
  document.querySelector("#correct-answer").value = "0";
}

function renderDraft() {
  document.querySelector("#question-number").textContent = String(draftQuestions.length + 1);
  document.querySelector("#save-count").textContent = draftQuestions.length
    ? `(${draftQuestions.length} ${draftQuestions.length === 1 ? "question" : "questions"})`
    : "";
  document.querySelector("#draft-list").innerHTML = draftQuestions.map((question, index) => `
    <div class="draft-item">
      <span>${index + 1}. ${escapeHTML(question.prompt)}</span>
      <button class="text-button" type="button" data-remove-question="${index}">Remove</button>
    </div>
  `).join("");
}

function addQuestion() {
  const question = readQuestionForm();
  draftQuestions.push(question);
  clearQuestionForm();
  renderDraft();
  announce(`Question ${draftQuestions.length} added.`);
}

function saveTest(event) {
  event.preventDefault();
  const title = document.querySelector("#test-title").value.trim();
  if (!title) {
    document.querySelector("#test-title").focus();
    announce("Enter a title for your test.", true);
    return;
  }
  const questions = [...draftQuestions];
  const prompt = document.querySelector("#question-prompt").value.trim();
  const hasOptions = [0, 1, 2, 3].some((index) =>
    document.querySelector(`#option-${index}`).value.trim()
  );
  if (prompt || hasOptions) questions.push(readQuestionForm());
  if (!questions.length) {
    announce("Add at least one complete question before saving.", true);
    return;
  }
  tests.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    category: document.querySelector("#test-category").value.trim(),
    questions,
  });
  saveTests();
  event.currentTarget.reset();
  draftQuestions = [];
  renderDraft();
  announce("Test saved on this device.");
  setScreen("library");
}

function startQuiz(test) {
  currentQuiz = { test, index: 0, answers: Array(test.questions.length).fill(null), submitted: false };
  renderQuiz();
  setScreen("quiz");
}

function renderQuiz() {
  const { test, index, answers, submitted } = currentQuiz;
  if (submitted) {
    renderResults();
    return;
  }
  const question = test.questions[index];
  screens.quiz.innerHTML = `
    <div class="quiz-header">
      <div><p class="eyebrow">${escapeHTML(test.category || "PRACTICE TEST")}</p><h2>${escapeHTML(test.title)}</h2>
      <span class="quiz-progress">Question ${index + 1} of ${test.questions.length}</span></div>
      <button class="button button-outline" data-action="exit-quiz">Exit</button>
    </div>
    <article class="question-card">
      <h3>${escapeHTML(question.prompt)}</h3>
      <div class="quiz-options">${question.options.map((option, optionIndex) => `
        <label class="quiz-option">
          <input type="radio" name="answer" value="${optionIndex}" ${answers[index] === optionIndex ? "checked" : ""}>
          <span><strong>${letters[optionIndex]}.</strong> ${escapeHTML(option)}</span>
        </label>
      `).join("")}</div>
      ${question.section || question.topic ? `<p class="test-meta">${[question.section, question.topic].filter(Boolean).map(escapeHTML).join(" • ")}</p>` : ""}
    </article>
    <div class="quiz-nav">
      <button class="button button-outline" data-action="previous" ${index === 0 ? "disabled" : ""}>Previous</button>
      ${index === test.questions.length - 1
        ? '<button class="button button-primary" data-action="submit-quiz">Submit test</button>'
        : '<button class="button button-primary" data-action="next">Next question</button>'}
    </div>
  `;
}

function renderResults() {
  const { test, answers } = currentQuiz;
  const score = test.questions.reduce((total, question, index) =>
    total + (answers[index] === question.answer ? 1 : 0), 0
  );
  screens.quiz.innerHTML = `
    <div class="quiz-header"><div><p class="eyebrow">TEST COMPLETE</p><h2>${escapeHTML(test.title)}</h2></div>
      <button class="button button-outline" data-action="exit-quiz">Back to tests</button></div>
    <div class="result-score"><strong>${score} / ${test.questions.length}</strong><span>Correct answers</span></div>
    <h3>Answer review</h3>
    <div class="review-list">${test.questions.map((question, index) => {
      const correct = answers[index] === question.answer;
      const userAnswer = answers[index] === null ? "Not answered" : `${letters[answers[index]]}. ${question.options[answers[index]]}`;
      return `<article class="review-item">
        <h3>${index + 1}. ${escapeHTML(question.prompt)}</h3>
        <p class="${correct ? "correct" : "incorrect"}">${correct ? "Correct" : "Review"} · Your answer: ${escapeHTML(userAnswer)}</p>
        <p>Answer: ${letters[question.answer]}. ${escapeHTML(question.options[question.answer])}</p>
        ${question.explanation ? `<p>${escapeHTML(question.explanation)}</p>` : ""}
        ${question.section || question.topic ? `<p>${[question.section, question.topic].filter(Boolean).map(escapeHTML).join(" • ")}</p>` : ""}
      </article>`;
    }).join("")}</div>
  `;
}

function exportTest(test) {
  const file = new Blob([JSON.stringify(test, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${test.title.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "gyaan-test"}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => setScreen(tab.dataset.screen));
});
document.querySelector("[data-go-builder]").addEventListener("click", () => setScreen("builder"));
document.querySelector("#add-question").addEventListener("click", () => {
  try { addQuestion(); } catch (error) { announce(error.message, true); }
});
document.querySelector("#test-form").addEventListener("submit", (event) => {
  try { saveTest(event); } catch (error) { announce(error.message, true); }
});
document.querySelector("#draft-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-question]");
  if (!button) return;
  draftQuestions.splice(Number(button.dataset.removeQuestion), 1);
  renderDraft();
});
document.querySelector("#test-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const test = tests.find((item) => item.id === button.dataset.id);
  if (!test) return;
  if (button.dataset.action === "start") startQuiz(test);
  if (button.dataset.action === "export") exportTest(test);
  if (button.dataset.action === "delete" && window.confirm(`Delete "${test.title}" from this device?`)) {
    const remainingTests = tests.filter((item) => item.id !== test.id);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remainingTests));
      tests = remainingTests;
      renderLibrary();
      announce("Test deleted from this device.");
    } catch (error) {
      announce(`Could not save the change: ${error.message}`, true);
    }
  }
});
screens.quiz.addEventListener("change", (event) => {
  if (event.target.matches('input[name="answer"]')) {
    currentQuiz.answers[currentQuiz.index] = Number(event.target.value);
  }
});
screens.quiz.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || !currentQuiz) return;
  if (button.dataset.action === "exit-quiz") {
    currentQuiz = null;
    setScreen("library");
  } else if (button.dataset.action === "previous" && currentQuiz.index > 0) {
    currentQuiz.index -= 1;
    renderQuiz();
  } else if (button.dataset.action === "next" && currentQuiz.index < currentQuiz.test.questions.length - 1) {
    currentQuiz.index += 1;
    renderQuiz();
  } else if (button.dataset.action === "submit-quiz") {
    currentQuiz.submitted = true;
    renderQuiz();
  }
});
document.querySelector("#import-file").addEventListener("change", async (event) => {
  const [file] = event.target.files || [];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    const candidates = Array.isArray(imported) ? imported : [imported];
    if (!candidates.length || candidates.some((test) => !isValidTest(test))) {
      throw new Error("This file is not a valid Gyaan Pargaas test backup.");
    }
    const existing = new Set(tests.map((test) => test.id));
    candidates.forEach((test) => {
      if (existing.has(test.id)) test.id = `${test.id}-import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      existing.add(test.id);
      tests.unshift(test);
    });
    saveTests();
    renderLibrary();
    announce(`${candidates.length} test${candidates.length === 1 ? "" : "s"} imported.`);
  } catch (error) {
    announce(error.message || "Could not read this test backup.", true);
  } finally {
    event.target.value = "";
  }
});

function updateConnectionStatus() {
  const status = document.querySelector("#connection-status");
  const offline = !navigator.onLine;
  status.textContent = offline ? "Offline ready" : "Online";
  status.classList.toggle("offline", offline);
}
window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();
renderLibrary();
renderDraft();
if (startupError) announce(startupError, true);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  document.querySelector("#install-button").hidden = false;
});
document.querySelector("#install-button").addEventListener("click", async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  document.querySelector("#install-button").hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      announce(`Offline caching could not start: ${error.message}`, true);
    });
  });
}
