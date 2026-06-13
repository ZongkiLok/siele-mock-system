(function () {
  const PREFIX = "sieleMockB2:";

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.warn("Storage read failed", key, error);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (error) {
      console.warn("Storage write failed", key, error);
    }
  }

  function remove(key) {
    localStorage.removeItem(PREFIX + key);
  }

  const api = {
    getSession() {
      return read("session", null);
    },
    setSession(session) {
      write("session", session);
    },
    clearSession() {
      remove("session");
    },
    getAnswers() {
      return read("answers", {});
    },
    setAnswer(itemId, questionId, value) {
      const answers = api.getAnswers();
      if (!answers[itemId]) answers[itemId] = {};
      answers[itemId][questionId] = value;
      write("answers", answers);
    },
    getAnswer(itemId, questionId) {
      const answers = api.getAnswers();
      return answers[itemId] ? answers[itemId][questionId] : undefined;
    },
    setWriting(itemId, text) {
      const drafts = read("writing", {});
      drafts[itemId] = {
        text,
        updatedAt: new Date().toISOString(),
      };
      write("writing", drafts);
    },
    getWriting(itemId) {
      const drafts = read("writing", {});
      return drafts[itemId] ? drafts[itemId].text : "";
    },
    getAllWriting() {
      return read("writing", {});
    },
    toggleMark(itemId) {
      const marks = read("marks", {});
      marks[itemId] = !marks[itemId];
      write("marks", marks);
      return marks[itemId];
    },
    isMarked(itemId) {
      const marks = read("marks", {});
      return !!marks[itemId];
    },
    getMarks() {
      return read("marks", {});
    },
    getAudioPlays() {
      return read("audioPlays", {});
    },
    setAudioPlayCount(itemId, count) {
      const plays = api.getAudioPlays();
      plays[itemId] = count;
      write("audioPlays", plays);
    },
    getAudioPlayCount(itemId) {
      const plays = api.getAudioPlays();
      return Number(plays[itemId] || 0);
    },
    addRecording(recording) {
      const list = read("recordings", []);
      list.unshift(recording);
      write("recordings", list);
    },
    getRecordings() {
      return read("recordings", []);
    },
    getSettings() {
      return read("settings", {
        showTimer: true,
        listeningPlayLimit: 2,
        showAnswersInPractice: false,
        strictExamMode: true,
      });
    },
    setSettings(settings) {
      write("settings", settings);
    },
    getHistory() {
      return read("history", []);
    },
    addHistory(entry) {
      const history = api.getHistory();
      history.unshift(entry);
      write("history", history.slice(0, 50));
    },
    setLastResults(results) {
      write("results", results);
    },
    getLastResults() {
      return read("results", null);
    },
    getWritingStudyFavorites() {
      return read("writingStudyFavorites", {});
    },
    toggleWritingStudyFavorite(itemId) {
      const favorites = api.getWritingStudyFavorites();
      favorites[itemId] = !favorites[itemId];
      write("writingStudyFavorites", favorites);
      return favorites[itemId];
    },
    isWritingStudyFavorite(itemId) {
      return !!api.getWritingStudyFavorites()[itemId];
    },
    setWritingStudyDraft(itemId, text) {
      const drafts = read("writingStudyDrafts", {});
      drafts[itemId] = {
        text,
        updatedAt: new Date().toISOString(),
      };
      write("writingStudyDrafts", drafts);
    },
    getWritingStudyDraft(itemId) {
      const drafts = read("writingStudyDrafts", {});
      return drafts[itemId] ? drafts[itemId].text : "";
    },
    getWritingStudyDrafts() {
      return read("writingStudyDrafts", {});
    },
    addWritingStudySubmission(entry) {
      const submissions = read("writingStudySubmissions", []);
      submissions.unshift({
        ...entry,
        submittedAt: entry.submittedAt || new Date().toISOString(),
      });
      write("writingStudySubmissions", submissions.slice(0, 80));
    },
    getWritingStudySubmissions() {
      return read("writingStudySubmissions", []);
    },
    addSpeakingStudyRecording(recording) {
      const list = read("speakingStudyRecordings", []);
      const entry = {
        recordingId: recording.recordingId || `sp_rec_${Date.now()}`,
        createdAt: recording.createdAt || new Date().toISOString(),
        ...recording,
      };
      list.unshift(entry);
      write("speakingStudyRecordings", list.slice(0, 200));
      return entry;
    },
    getSpeakingStudyRecordings() {
      return read("speakingStudyRecordings", []);
    },
    deleteSpeakingStudyRecording(recordingId) {
      const list = api.getSpeakingStudyRecordings().filter((item) => item.recordingId !== recordingId);
      write("speakingStudyRecordings", list);
    },
    setSpeakingStudyRecordingNotes(recordingId, notes) {
      const list = api.getSpeakingStudyRecordings().map((item) => (
        item.recordingId === recordingId
          ? { ...item, notes, updatedAt: new Date().toISOString() }
          : item
      ));
      write("speakingStudyRecordings", list);
    },
    getMemoryPracticeRecords() {
      return read("memoryPracticeRecords", {});
    },
    getMemoryPracticeRecord(practiceId) {
      return api.getMemoryPracticeRecords()[practiceId] || null;
    },
    setMemoryPracticeRecord(record) {
      const records = api.getMemoryPracticeRecords();
      const previous = records[record.practiceId] || {};
      records[record.practiceId] = {
        ...previous,
        ...record,
        createdAt: previous.createdAt || record.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      write("memoryPracticeRecords", records);
      return records[record.practiceId];
    },
    clearMemoryPracticeRecord(practiceId) {
      const records = api.getMemoryPracticeRecords();
      delete records[practiceId];
      write("memoryPracticeRecords", records);
    },
    addMemoryPracticeHistory(record) {
      const history = read("memoryPracticeHistory", []);
      history.unshift({
        ...record,
        savedAt: new Date().toISOString(),
      });
      write("memoryPracticeHistory", history.slice(0, 300));
    },
    getMemoryPracticeHistory() {
      return read("memoryPracticeHistory", []);
    },
    getMemoryPracticeHistoryFor(module, sourceItemId) {
      return api.getMemoryPracticeHistory().filter((item) => item.module === module && item.sourceItemId === sourceItemId);
    },
    resetAll() {
      [
        "session",
        "answers",
        "writing",
        "marks",
        "audioPlays",
        "recordings",
        "results",
        "history",
        "writingStudyFavorites",
        "writingStudyDrafts",
        "writingStudySubmissions",
        "speakingStudyRecordings",
        "memoryPracticeRecords",
        "memoryPracticeHistory",
      ].forEach(remove);
    },
  };

  window.SieleStorage = api;
})();
