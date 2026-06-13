(function () {
  async function fetchJson(path) {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return response.json();
  }

  async function load() {
    if (window.SIELE_DATA) {
      return window.SIELE_DATA;
    }
    const names = [
      "reading",
      "listening",
      "writing",
      "speaking",
      "exam_sets",
      "audio_sources",
      "writing_models",
      "writing_lessons",
      "writing_phrase_bank",
      "writing_templates",
      "writing_themes",
      "writing_sentence_analysis",
      "writing_practice",
      "speaking_study",
      "speaking_models",
      "speaking_sentence_analysis",
      "speaking_phrase_bank",
      "speaking_templates",
      "speaking_themes",
      "speaking_recordings_index",
      "speaking_pending_review",
      "unclassified",
      "unmatched_audio",
      "unmatched_items",
      "pending_review",
      "manifest",
    ];
    const entries = await Promise.all(names.map(async (name) => [name, await fetchJson(`data/${name}.json`)]));
    return Object.fromEntries(entries);
  }

  window.SieleDataLoader = { load };
})();
