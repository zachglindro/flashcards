// ============================================
// Data Layer & LocalStorage Management
// ============================================

const STORAGE_KEYS = {
  FLASHCARDS: "cram_flashcards",
  LEARN_PROGRESS: "cram_learn_progress",
  CRAM_PROGRESS: "cram_cram_progress",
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

function updateFlashcard(id, front, back) {
  const cards = getFlashcards();
  const card = cards.find((c) => c.id === id);
  if (card) {
    card.front = front.trim();
    card.back = back.trim();
    card.updatedAt = new Date().toISOString();
    saveFlashcards(cards);
    return card;
  }
  return null;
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

function getCramProgress() {
  const data = localStorage.getItem(STORAGE_KEYS.CRAM_PROGRESS);
  return data ? JSON.parse(data) : [];
}

function saveCramProgress(completed) {
  localStorage.setItem(STORAGE_KEYS.CRAM_PROGRESS, JSON.stringify(completed));
}

function clearCramProgress() {
  localStorage.removeItem(STORAGE_KEYS.CRAM_PROGRESS);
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
  const csvInput = document.getElementById("csv-import-input");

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

  csvInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      showMessage(message, "Please select a valid CSV file.", "error");
      csvInput.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target.result;
      importFromCsv(result, message);
      csvInput.value = "";
    };
    reader.onerror = () => {
      showMessage(message, "Error reading file.", "error");
      csvInput.value = "";
    };
    reader.readAsText(file);
  });
}

function parseCsvLine(line) {
  const fields = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        fields.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
  }
  fields.push(current.trim());
  return fields;
}

function importFromCsv(content, messageElement) {
  const lines = content.split(/\r?\n/).filter((line) => line.trim() !== "");
  const validCards = [];
  const invalidRows = [];

  lines.forEach((line, index) => {
    const fields = parseCsvLine(line);
    const rowNumber = index + 1;

    if (fields.length < 2) {
      invalidRows.push({ row: rowNumber, reason: "less than 2 fields" });
    } else if (fields.length > 2) {
      invalidRows.push({ row: rowNumber, reason: "more than 2 fields" });
    } else if (!fields[0].trim() || !fields[1].trim()) {
      invalidRows.push({ row: rowNumber, reason: "empty field" });
    } else {
      validCards.push({ front: fields[0], back: fields[1] });
    }
  });

  let importedCount = 0;
  if (validCards.length > 0) {
    validCards.forEach((card) => {
      addFlashcard(card.front, card.back);
    });
    importedCount = validCards.length;
  }

  let warningMessage = "";
  if (invalidRows.length > 0) {
    const rowNumbers = invalidRows
      .map((item) => `Row ${item.row} (${item.reason})`)
      .join("; ");
    warningMessage = `Warning: ${invalidRows.length} row(s) had incorrect format: ${rowNumbers}`;
  }

  if (importedCount > 0 && warningMessage) {
    showMessage(
      messageElement,
      `Imported ${importedCount} flashcard(s). ${warningMessage}`,
      "warning",
    );
  } else if (importedCount > 0) {
    showMessage(
      messageElement,
      `Successfully imported ${importedCount} flashcard(s)!`,
      "success",
    );
  } else if (warningMessage) {
    showMessage(messageElement, warningMessage, "warning");
  } else {
    showMessage(messageElement, "No valid flashcards found in CSV.", "error");
  }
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
let deleteCardId = null;

function initView() {
  // Edit modal handlers
  const editModal = document.getElementById("edit-modal");
  const editForm = document.getElementById("edit-form");
  const editModalClose = document.getElementById("edit-modal-close");
  const editModalCancel = document.getElementById("edit-modal-cancel");
  const modalOverlay = editModal.querySelector(".modal-overlay");

  editModalClose.addEventListener("click", () => closeEditModal());
  editModalCancel.addEventListener("click", () => closeEditModal());
  modalOverlay.addEventListener("click", () => closeEditModal());

  editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    saveEditCard();
  });

  // Delete modal handlers
  const deleteModal = document.getElementById("delete-modal");
  const deleteModalClose = document.getElementById("delete-modal-close");
  const deleteModalCancel = document.getElementById("delete-modal-cancel");
  const deleteModalConfirm = document.getElementById("delete-modal-confirm");
  const deleteOverlay = deleteModal.querySelector(".modal-overlay");

  deleteModalClose.addEventListener("click", () => closeDeleteModal());
  deleteModalCancel.addEventListener("click", () => closeDeleteModal());
  deleteOverlay.addEventListener("click", () => closeDeleteModal());
  deleteModalConfirm.addEventListener("click", () => confirmDeleteCard());
}

function loadViewCards() {
  const container = document.getElementById("view-cards");
  const emptyState = document.getElementById("view-empty");
  const totalSpan = document.getElementById("view-total");

  let cards = getFlashcards();

  viewCards = cards;
  totalSpan.textContent = cards.length;

  if (cards.length === 0) {
    container.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  container.innerHTML = "";

  cards.forEach((card) => {
    const cardEl = document.createElement("div");
    cardEl.className = "card-item";
    cardEl.innerHTML = `
      <div class="front">${escapeHtml(card.front)}</div>
      <div class="back">${escapeHtml(card.back)}</div>
      <div class="card-item-actions">
        <button class="btn" onclick="openEditModal('${card.id}')">Edit</button>
        <button class="btn btn-wrong" onclick="openDeleteModal('${card.id}')">Delete</button>
      </div>
    `;
    container.appendChild(cardEl);
  });
}

function openEditModal(cardId) {
  const card = viewCards.find((c) => c.id === cardId);
  if (!card) return;

  document.getElementById("edit-card-id").value = card.id;
  document.getElementById("edit-front-input").value = card.front;
  document.getElementById("edit-back-input").value = card.back;

  const modal = document.getElementById("edit-modal");
  modal.classList.remove("hidden");
  document.getElementById("edit-front-input").focus();
}

function closeEditModal() {
  const modal = document.getElementById("edit-modal");
  modal.classList.add("hidden");
  document.getElementById("edit-form").reset();
}

function saveEditCard() {
  const id = document.getElementById("edit-card-id").value;
  const front = document.getElementById("edit-front-input").value;
  const back = document.getElementById("edit-back-input").value;

  if (!front.trim() || !back.trim()) {
    return;
  }

  updateFlashcard(id, front, back);
  closeEditModal();
  loadViewCards();
}

function openDeleteModal(cardId) {
  deleteCardId = cardId;
  const modal = document.getElementById("delete-modal");
  modal.classList.remove("hidden");
}

function closeDeleteModal() {
  const modal = document.getElementById("delete-modal");
  modal.classList.add("hidden");
  deleteCardId = null;
}

function confirmDeleteCard() {
  if (deleteCardId) {
    deleteFlashcard(deleteCardId);
    closeDeleteModal();
    loadViewCards();
    updateHomeCardCount();
  }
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
  completed: [],
  runthrough: 1,
  currentCard: null,
  saveProgress: false,
};

function initCram() {
  const startBtn = document.getElementById("cram-start");
  const restartBtn = document.getElementById("cram-restart");
  const clearProgressBtn = document.getElementById("cram-clear-progress");
  const showBtn = document.getElementById("cram-show");
  const wrongBtn = document.getElementById("cram-wrong");
  const correctBtn = document.getElementById("cram-correct");
  const card = document.getElementById("cram-card");

  // Clear progress modal handlers
  const cramClearModal = document.getElementById("cram-clear-modal");
  const cramClearModalClose = document.getElementById("cram-clear-modal-close");
  const cramClearModalCancel = document.getElementById(
    "cram-clear-modal-cancel",
  );
  const cramClearModalConfirm = document.getElementById(
    "cram-clear-modal-confirm",
  );
  const cramClearOverlay = cramClearModal.querySelector(".modal-overlay");

  cramClearModalClose.addEventListener("click", () => closeCramClearModal());
  cramClearModalCancel.addEventListener("click", () => closeCramClearModal());
  cramClearOverlay.addEventListener("click", () => closeCramClearModal());
  cramClearModalConfirm.addEventListener("click", () =>
    confirmClearCramProgress(),
  );

  clearProgressBtn.addEventListener("click", () => {
    openCramClearModal();
  });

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
    showMessageModal("No Flashcards", "Please create some flashcards first!");
    return;
  }

  cramSession.saveProgress = document.getElementById("cram-save").checked;
  cramSession.completed = cramSession.saveProgress ? getCramProgress() : [];

  // Filter out already completed cards
  const remainingCards = cards.filter(
    (card) => !cramSession.completed.includes(card.id),
  );

  if (remainingCards.length === 0) {
    showMessageModal(
      "All Completed",
      "All cards have been completed! Start a new session to reset.",
    );
    return;
  }

  cramSession.queue = shuffle(remainingCards);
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
  } else {
    // Card answered correctly - mark as completed
    cramSession.completed.push(cramSession.currentCard.id);
    if (cramSession.saveProgress) {
      saveCramProgress(cramSession.completed);
    }
  }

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

// Cram Clear Progress Modal
function openCramClearModal() {
  const modal = document.getElementById("cram-clear-modal");
  modal.classList.remove("hidden");
}

function closeCramClearModal() {
  const modal = document.getElementById("cram-clear-modal");
  modal.classList.add("hidden");
}

function confirmClearCramProgress() {
  clearCramProgress();
  closeCramClearModal();
  showMessageModal("Success", "Cram progress cleared!");
}

// ============================================
// Learn Mode
// ============================================

let learnSession = {
  cards: [],
  progress: {}, // cardId -> state
  queue: [],
  wrongQueue: [],
  runthrough: 1,
  currentCard: null,
  currentCardState: null,
  saveProgress: false,
  cardFlipped: false,
};

function initLearn() {
  const startBtn = document.getElementById("learn-start");
  const restartBtn = document.getElementById("learn-restart");
  const clearProgressBtn = document.getElementById("learn-clear-progress");
  const card = document.getElementById("learn-card");
  const flipBtn = document.getElementById("learn-flip");
  const wrongBtn = document.getElementById("learn-wrong");
  const correctBtn = document.getElementById("learn-correct");
  const submitWrittenBtn = document.getElementById("learn-submit-written");
  const mcOptions = document.querySelectorAll(".mc-option");

  // Clear progress modal handlers
  const learnClearModal = document.getElementById("learn-clear-modal");
  const learnClearModalClose = document.getElementById(
    "learn-clear-modal-close",
  );
  const learnClearModalCancel = document.getElementById(
    "learn-clear-modal-cancel",
  );
  const learnClearModalConfirm = document.getElementById(
    "learn-clear-modal-confirm",
  );
  const learnClearOverlay = learnClearModal.querySelector(".modal-overlay");

  learnClearModalClose.addEventListener("click", () => closeLearnClearModal());
  learnClearModalCancel.addEventListener("click", () => closeLearnClearModal());
  learnClearOverlay.addEventListener("click", () => closeLearnClearModal());
  learnClearModalConfirm.addEventListener("click", () =>
    confirmClearLearnProgress(),
  );

  clearProgressBtn.addEventListener("click", () => {
    openLearnClearModal();
  });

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
      showMultipleChoiceFeedback(isCorrect, index);
    });
  });
}

function startLearnSession() {
  const cards = getFlashcards();
  if (cards.length === 0) {
    showMessageModal("No Flashcards", "Please create some flashcards first!");
    return;
  }

  if (cards.length < 4) {
    showMessageModal(
      "Not Enough Flashcards",
      "Please create at least 4 flashcards for Learn mode.",
    );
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
  learnSession.wrongQueue = [];
  learnSession.runthrough = 1;
  learnSession.cardFlipped = false;

  // Initialize queue with all active cards (not yet learned)
  const activeCards = cards.filter(
    (c) => learnSession.progress[c.id] !== CardState.LEARNED,
  );
  learnSession.queue = shuffle(activeCards);

  document.getElementById("learn-setup").classList.add("hidden");
  document.getElementById("learn-session").classList.remove("hidden");
  document.getElementById("learn-complete").classList.add("hidden");

  nextLearnCard();
}

function nextLearnCard() {
  if (learnSession.queue.length === 0) {
    // End of runthrough
    if (learnSession.wrongQueue.length > 0) {
      // Start new runthrough with wrong cards
      learnSession.queue = shuffle(learnSession.wrongQueue);
      learnSession.wrongQueue = [];
      learnSession.runthrough++;
      nextLearnCard();
    } else {
      // Check if any cards remain unlearned
      const activeCards = learnSession.cards.filter(
        (c) => learnSession.progress[c.id] !== CardState.LEARNED,
      );
      if (activeCards.length === 0) {
        completeLearnSession();
        return;
      }
      // Start new runthrough with remaining active cards
      learnSession.queue = shuffle(activeCards);
      learnSession.runthrough++;
      nextLearnCard();
    }
    return;
  }

  learnSession.currentCard = learnSession.queue.shift();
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
    btn.classList.remove("correct", "incorrect", "disabled");
  });

  document.getElementById("learn-mc-options").classList.remove("hidden");
  document.getElementById("learn-mc-feedback").classList.add("hidden");
}

function showMultipleChoiceFeedback(isCorrect, selectedIndex) {
  const buttons = document.querySelectorAll(".mc-option");
  const correctAnswer = learnSession.currentCard.back;

  // Disable all buttons
  buttons.forEach((btn) => {
    btn.classList.add("disabled");
  });

  // Highlight selected and correct answers
  buttons.forEach((btn, i) => {
    const optionText = learnSession.currentOptions[i];
    if (optionText === correctAnswer) {
      btn.classList.add("correct");
    }
    if (i === selectedIndex && !isCorrect) {
      btn.classList.add("incorrect");
    }
  });

  // Delay before moving to next card
  setTimeout(() => {
    handleLearnAnswer(isCorrect);
  }, 1500);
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

    learnSession.wrongQueue.push(learnSession.currentCard);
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
  document.getElementById("learn-runthrough").textContent =
    learnSession.runthrough;
  document.getElementById("learn-remaining").textContent =
    learnSession.queue.length + learnSession.wrongQueue.length;
}

function completeLearnSession() {
  document.getElementById("learn-session").classList.add("hidden");
  document.getElementById("learn-complete").classList.remove("hidden");
}

// Learn Clear Progress Modal
function openLearnClearModal() {
  const modal = document.getElementById("learn-clear-modal");
  modal.classList.remove("hidden");
}

function closeLearnClearModal() {
  const modal = document.getElementById("learn-clear-modal");
  modal.classList.add("hidden");
}

function confirmClearLearnProgress() {
  clearLearnProgress();
  closeLearnClearModal();
}

// Message Modal
function showMessageModal(title, message) {
  document.getElementById("message-modal-title").textContent = title;
  document.getElementById("message-modal-body").textContent = message;
  const modal = document.getElementById("message-modal");
  modal.classList.remove("hidden");
}

function closeMessageModal() {
  const modal = document.getElementById("message-modal");
  modal.classList.add("hidden");
}

// ============================================
// Initialization
// ============================================

// ============================================
// Theme / Dark Mode
// ============================================

const THEME_STORAGE_KEY = "cram_theme";

function initTheme() {
  const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = storedTheme || (prefersDark ? "dark" : "light");
  setTheme(theme);

  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = themeToggle.querySelector(".theme-icon");
  themeToggle.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme");
    const newTheme = currentTheme === "dark" ? "light" : "dark";
    setTheme(newTheme);
  });
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  const themeIcon = document.querySelector(".theme-icon");
  if (themeIcon) {
    themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // Initialize theme
  initTheme();

  // Navigation
  document.querySelectorAll(".nav-btn, [data-view]").forEach((el) => {
    el.addEventListener("click", () => {
      const view = el.dataset.view;
      if (view) switchView(view);
    });
  });

  // Message modal handlers
  const messageModalClose = document.getElementById("message-modal-close");
  const messageModalOk = document.getElementById("message-modal-ok");
  const messageOverlay = document
    .getElementById("message-modal")
    .querySelector(".modal-overlay");

  messageModalClose.addEventListener("click", () => closeMessageModal());
  messageModalOk.addEventListener("click", () => closeMessageModal());
  messageOverlay.addEventListener("click", () => closeMessageModal());

  // Initialize features
  initCreate();
  initView();
  initCram();
  initLearn();

  // Initial view
  updateHomeCardCount();
});
