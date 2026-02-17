// ============================================
// Data Layer & LocalStorage Management
// ============================================

const STORAGE_KEYS = {
  FLASHCARDS: "cram_flashcards",
  LEARN_PROGRESS: "cram_learn_progress",
};

const CardState = {
  MULTIPLE_CHOICE: "multiple_choice",
  FLIP: "flip",
  WRITTEN: "written",
  LEARNED: "learned",
};

function getFlashcards() {
  const data = localStorage.getItem(STORAGE_KEYS.FLASHCARDS);
  return data ? JSON.parse(data) : [];
}

function saveFlashcards(cards) {
  localStorage.setItem(STORAGE_KEYS.FLASHCARDS, JSON.stringify(cards));
}

function addFlashcard(front, back) {
  const cards = getFlashcards();
  const newCard = {
    id: Date.now().toString(),
    front: front.trim(),
    back: back.trim(),
    createdAt: new Date().toISOString(),
  };
  cards.push(newCard);
  saveFlashcards(cards);
  return newCard;
}

function deleteFlashcard(id) {
  const cards = getFlashcards();
  const filtered = cards.filter((c) => c.id !== id);
  saveFlashcards(filtered);
}

function getLearnProgress() {
  const data = localStorage.getItem(STORAGE_KEYS.LEARN_PROGRESS);
  return data ? JSON.parse(data) : {};
}

function saveLearnProgress(progress) {
  localStorage.setItem(STORAGE_KEYS.LEARN_PROGRESS, JSON.stringify(progress));
}

function clearLearnProgress() {
  localStorage.removeItem(STORAGE_KEYS.LEARN_PROGRESS);
}

// ============================================
// Utility Functions
// ============================================

function shuffle(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function normalizeText(text) {
  return text.toLowerCase().trim().replace(/\s+/g, " ");
}

function checkAnswer(userAnswer, correctAnswer) {
  return normalizeText(userAnswer) === normalizeText(correctAnswer);
}

// ============================================
// Navigation & View Management
// ============================================

function switchView(viewName) {
  // Update nav buttons
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });

  // Update views
  document.querySelectorAll(".view").forEach((view) => {
    view.classList.toggle("active", view.id === `${viewName}-view`);
  });

  // Update home card count
  if (viewName === "home") {
    updateHomeCardCount();
  }

  // Load view cards when switching to view tab
  if (viewName === "view") {
    loadViewCards();
  }
}

function updateHomeCardCount() {
  const count = getFlashcards().length;
  document.getElementById("total-cards").textContent = count;
}

// ============================================
// Create Feature
// ============================================

function initCreate() {
  const form = document.getElementById("create-form");
  const message = document.getElementById("create-message");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const front = document.getElementById("front-input").value;
    const back = document.getElementById("back-input").value;

    if (!front.trim() || !back.trim()) {
      showMessage(message, "Please fill in both fields.", "error");
      return;
    }

    addFlashcard(front, back);
    form.reset();
    showMessage(message, "Flashcard added successfully!", "success");
  });
}

function showMessage(element, text, type) {
  element.textContent = text;
  element.className = `message show ${type}`;
  setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

// ============================================
// View Mode
// ============================================

let viewCards = [];
let viewIndex = 0;

function initView() {
  const randomCheckbox = document.getElementById("view-random");
  const repeatCheckbox = document.getElementById("view-repeat");
  const cardsContainer = document.getElementById("view-cards");
  const prevBtn = document.getElementById("view-prev");
  const nextBtn = document.getElementById("view-next");
  const progressSpan = document.getElementById("view-progress");

  randomCheckbox.addEventListener("change", loadViewCards);
  repeatCheckbox.addEventListener("change", loadViewCards);

  prevBtn.addEventListener("click", () => {
    if (viewIndex > 0) {
      viewIndex--;
      renderViewCard();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (viewIndex < viewCards.length - 1) {
      viewIndex++;
      renderViewCard();
    }
  });
}

function loadViewCards() {
  const random = document.getElementById("view-random").checked;
  const repeat = document.getElementById("view-repeat").checked;

  let cards = getFlashcards();

  if (random) {
    cards = shuffle(cards);
  }

  if (repeat && cards.length > 0) {
    // Duplicate cards for repeat mode
    cards = [...cards, ...cards];
  }

  viewCards = cards;
  viewIndex = 0;
  renderViewCard();
}

function renderViewCard() {
  const container = document.getElementById("view-cards");
  const progressSpan = document.getElementById("view-progress");
  const prevBtn = document.getElementById("view-prev");
  const nextBtn = document.getElementById("view-next");

  if (viewCards.length === 0) {
    container.innerHTML =
      '<p class="no-cards">No flashcards created yet. Create some first!</p>';
    progressSpan.textContent = "0 / 0";
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    return;
  }

  const card = viewCards[viewIndex];
  container.innerHTML = `
        <div class="card-item">
            <div class="front">${escapeHtml(card.front)}</div>
            <div class="back">${escapeHtml(card.back)}</div>
        </div>
    `;

  progressSpan.textContent = `${viewIndex + 1} / ${viewCards.length}`;
  prevBtn.disabled = viewIndex === 0;
  nextBtn.disabled = viewIndex === viewCards.length - 1;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// ============================================
// Cram Mode
// ============================================

let cramSession = {
  queue: [],
  wrongQueue: [],
  runthrough: 1,
  currentCard: null,
  saveProgress: false,
};

function initCram() {
  const startBtn = document.getElementById("cram-start");
  const restartBtn = document.getElementById("cram-restart");
  const showBtn = document.getElementById("cram-show");
  const wrongBtn = document.getElementById("cram-wrong");
  const correctBtn = document.getElementById("cram-correct");
  const card = document.getElementById("cram-card");

  startBtn.addEventListener("click", startCramSession);
  restartBtn.addEventListener("click", () => {
    document.getElementById("cram-complete").classList.add("hidden");
    document.getElementById("cram-setup").classList.remove("hidden");
  });

  card.addEventListener("click", () => {
    if (cramSession.currentCard && !card.classList.contains("flipped")) {
      card.classList.add("flipped");
      showBtn.classList.add("hidden");
      document
        .getElementById("cram-answer-controls")
        .classList.remove("hidden");
    }
  });

  showBtn.addEventListener("click", () => {
    card.classList.add("flipped");
    showBtn.classList.add("hidden");
    document.getElementById("cram-answer-controls").classList.remove("hidden");
  });

  wrongBtn.addEventListener("click", () => handleCramAnswer(false));
  correctBtn.addEventListener("click", () => handleCramAnswer(true));
}

function startCramSession() {
  const cards = getFlashcards();
  if (cards.length === 0) {
    alert("Please create some flashcards first!");
    return;
  }

  cramSession.saveProgress = document.getElementById("cram-save").checked;
  cramSession.queue = shuffle(cards);
  cramSession.wrongQueue = [];
  cramSession.runthrough = 1;
  cramSession.currentCard = null;

  document.getElementById("cram-setup").classList.add("hidden");
  document.getElementById("cram-session").classList.remove("hidden");
  document.getElementById("cram-complete").classList.add("hidden");

  nextCramCard();
}

function nextCramCard() {
  if (cramSession.queue.length === 0) {
    // End of runthrough
    if (cramSession.wrongQueue.length > 0) {
      // Start new runthrough with wrong cards
      cramSession.queue = shuffle(cramSession.wrongQueue);
      cramSession.wrongQueue = [];
      cramSession.runthrough++;
      updateCramProgress();
      nextCramCard();
    } else {
      // Session complete
      completeCramSession();
    }
    return;
  }

  cramSession.currentCard = cramSession.queue.shift();
  renderCramCard();
}

function renderCramCard() {
  const card = document.getElementById("cram-card");
  card.classList.remove("flipped");

  document.getElementById("cram-front").textContent =
    cramSession.currentCard.front;
  document.getElementById("cram-back").textContent =
    cramSession.currentCard.back;

  document.getElementById("cram-show").classList.remove("hidden");
  document.getElementById("cram-answer-controls").classList.add("hidden");

  updateCramProgress();
}

function handleCramAnswer(isCorrect) {
  if (!cramSession.currentCard) return;

  if (!isCorrect) {
    cramSession.wrongQueue.push(cramSession.currentCard);
  }
  // If correct, card is removed from session

  cramSession.currentCard = null;
  nextCramCard();
}

function updateCramProgress() {
  document.getElementById("cram-runthrough").textContent =
    cramSession.runthrough;
  document.getElementById("cram-remaining").textContent =
    cramSession.queue.length + cramSession.wrongQueue.length;
}

function completeCramSession() {
  document.getElementById("cram-session").classList.add("hidden");
  document.getElementById("cram-complete").classList.remove("hidden");
}

// ============================================
// Learn Mode
// ============================================

let learnSession = {
  cards: [],
  progress: {}, // cardId -> state
  currentCard: null,
  currentCardState: null,
  saveProgress: false,
  cardFlipped: false,
};

function initLearn() {
  const startBtn = document.getElementById("learn-start");
  const restartBtn = document.getElementById("learn-restart");
  const card = document.getElementById("learn-card");
  const flipBtn = document.getElementById("learn-flip");
  const wrongBtn = document.getElementById("learn-wrong");
  const correctBtn = document.getElementById("learn-correct");
  const submitWrittenBtn = document.getElementById("learn-submit-written");
  const mcOptions = document.querySelectorAll(".mc-option");

  startBtn.addEventListener("click", startLearnSession);
  restartBtn.addEventListener("click", () => {
    document.getElementById("learn-complete").classList.add("hidden");
    document.getElementById("learn-setup").classList.remove("hidden");
  });

  card.addEventListener("click", () => {
    if (
      learnSession.currentCardState === CardState.FLIP &&
      !learnSession.cardFlipped
    ) {
      flipLearnCard();
    }
  });

  flipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    flipLearnCard();
  });

  wrongBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    handleLearnAnswer(false);
  });

  correctBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    handleLearnAnswer(true);
  });

  submitWrittenBtn.addEventListener("click", handleWrittenAnswer);
  document
    .getElementById("learn-written-answer")
    .addEventListener("keypress", (e) => {
      if (e.key === "Enter") handleWrittenAnswer();
    });

  mcOptions.forEach((btn, index) => {
    btn.addEventListener("click", () => {
      const options = learnSession.currentOptions;
      const selectedOption = options[index];
      const isCorrect = selectedOption === learnSession.currentCard.back;
      handleLearnAnswer(isCorrect);
    });
  });
}

function startLearnSession() {
  const cards = getFlashcards();
  if (cards.length === 0) {
    alert("Please create some flashcards first!");
    return;
  }

  if (cards.length < 4) {
    alert("Please create at least 4 flashcards for Learn mode.");
    return;
  }

  learnSession.saveProgress = document.getElementById("learn-save").checked;

  // Load or initialize progress
  if (learnSession.saveProgress) {
    learnSession.progress = getLearnProgress();
  } else {
    learnSession.progress = {};
  }

  // Initialize states for any new cards
  cards.forEach((card) => {
    if (!learnSession.progress[card.id]) {
      learnSession.progress[card.id] = CardState.MULTIPLE_CHOICE;
    }
  });

  learnSession.cards = cards;
  learnSession.cardFlipped = false;

  document.getElementById("learn-setup").classList.add("hidden");
  document.getElementById("learn-session").classList.remove("hidden");
  document.getElementById("learn-complete").classList.add("hidden");

  nextLearnCard();
}

function nextLearnCard() {
  // Get cards that aren't learned
  const activeCards = learnSession.cards.filter(
    (c) => learnSession.progress[c.id] !== CardState.LEARNED,
  );

  if (activeCards.length === 0) {
    completeLearnSession();
    return;
  }

  // Shuffle and pick a card
  const shuffled = shuffle(activeCards);
  learnSession.currentCard = shuffled[0];
  learnSession.currentCardState =
    learnSession.progress[learnSession.currentCard.id];
  learnSession.cardFlipped = false;

  renderLearnCard();
}

function renderLearnCard() {
  const card = document.getElementById("learn-card");
  card.classList.remove("flipped");
  learnSession.cardFlipped = false;

  document.getElementById("learn-front").textContent =
    learnSession.currentCard.front;
  document.getElementById("learn-back").textContent =
    learnSession.currentCard.back;

  // Hide all controls first
  document.getElementById("learn-mc-options").classList.add("hidden");
  document.getElementById("learn-flip-controls").classList.add("hidden");
  document.getElementById("learn-written-input").classList.add("hidden");

  // Show appropriate controls based on state
  switch (learnSession.currentCardState) {
    case CardState.MULTIPLE_CHOICE:
      setupMultipleChoice();
      break;
    case CardState.FLIP:
      document.getElementById("learn-flip-controls").classList.remove("hidden");
      document.getElementById("learn-flip-answer").classList.add("hidden");
      document.getElementById("learn-flip").classList.remove("hidden");
      break;
    case CardState.WRITTEN:
      document.getElementById("learn-written-input").classList.remove("hidden");
      document.getElementById("learn-written-answer").value = "";
      document.getElementById("learn-written-answer").focus();
      break;
  }

  updateLearnProgress();
}

function setupMultipleChoice() {
  const correctAnswer = learnSession.currentCard.back;
  const otherCards = learnSession.cards.filter(
    (c) => c.id !== learnSession.currentCard.id,
  );
  const wrongOptions = shuffle(otherCards)
    .slice(0, 3)
    .map((c) => c.back);

  const options = shuffle([correctAnswer, ...wrongOptions]);
  learnSession.currentOptions = options;

  const buttons = document.querySelectorAll(".mc-option");
  buttons.forEach((btn, i) => {
    btn.textContent = options[i];
  });

  document.getElementById("learn-mc-options").classList.remove("hidden");
}

function flipLearnCard() {
  const card = document.getElementById("learn-card");
  card.classList.add("flipped");
  learnSession.cardFlipped = true;

  document.getElementById("learn-flip").classList.add("hidden");
  document.getElementById("learn-flip-answer").classList.remove("hidden");
}

function handleWrittenAnswer() {
  const input = document.getElementById("learn-written-answer");
  const userAnswer = input.value;
  const isCorrect = checkAnswer(userAnswer, learnSession.currentCard.back);
  handleLearnAnswer(isCorrect);
}

function handleLearnAnswer(isCorrect) {
  const cardId = learnSession.currentCard.id;
  let newState = learnSession.progress[cardId];

  if (isCorrect) {
    // Progress to next state
    switch (newState) {
      case CardState.MULTIPLE_CHOICE:
        newState = CardState.FLIP;
        break;
      case CardState.FLIP:
        newState = CardState.WRITTEN;
        break;
      case CardState.WRITTEN:
        newState = CardState.LEARNED;
        break;
    }
  } else {
    // Go back to previous state
    switch (newState) {
      case CardState.FLIP:
        newState = CardState.MULTIPLE_CHOICE;
        break;
      case CardState.WRITTEN:
        newState = CardState.FLIP;
        break;
      case CardState.LEARNED:
        newState = CardState.WRITTEN;
        break;
    }
  }

  learnSession.progress[cardId] = newState;

  if (learnSession.saveProgress) {
    saveLearnProgress(learnSession.progress);
  }

  nextLearnCard();
}

function updateLearnProgress() {
  const counts = {
    [CardState.MULTIPLE_CHOICE]: 0,
    [CardState.FLIP]: 0,
    [CardState.WRITTEN]: 0,
    [CardState.LEARNED]: 0,
  };

  Object.values(learnSession.progress).forEach((state) => {
    counts[state]++;
  });

  document.getElementById("learn-mc-count").textContent =
    counts[CardState.MULTIPLE_CHOICE];
  document.getElementById("learn-flip-count").textContent =
    counts[CardState.FLIP];
  document.getElementById("learn-written-count").textContent =
    counts[CardState.WRITTEN];
  document.getElementById("learn-learned-count").textContent =
    counts[CardState.LEARNED];
}

function completeLearnSession() {
  document.getElementById("learn-session").classList.add("hidden");
  document.getElementById("learn-complete").classList.remove("hidden");
}

// ============================================
// Initialization
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  // Navigation
  document.querySelectorAll(".nav-btn, [data-view]").forEach((el) => {
    el.addEventListener("click", () => {
      const view = el.dataset.view;
      if (view) switchView(view);
    });
  });

  // Initialize features
  initCreate();
  initView();
  initCram();
  initLearn();

  // Initial view
  updateHomeCardCount();
});
