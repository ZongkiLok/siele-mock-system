(() => {
  const system = window.speechSynthesis;
  let voices = [], current, disabled = false;
  function refresh() {
    try {
      voices = !disabled && window.SpeechSynthesisUtterance && system
        ? system.getVoices().filter(v => v.localService && /^es([-_]|$)/i.test(v.lang)) : [];
    } catch { voices = []; }
    document.querySelectorAll('[data-voice-status]').forEach(el => {
      el.textContent = voices.length ? '系统西语 · ' + voices.length + ' 个声音' : '内置西语 · 离线';
    });
  }
  system?.addEventListener?.('voiceschanged', () => {disabled = false; refresh();});
  refresh();
  setTimeout(refresh, 1200);

  function stop() {
    const prev = current;
    current = null;
    if (!prev) return;
    clearTimeout(prev.watch);
    if (prev.audio) {
      prev.audio.pause();
      URL.revokeObjectURL(prev.url);
    } else system?.cancel();
  }
  function play(u, speaker = 0) {
    stop();
    refresh();
    const job = current = {u};
    function done(error) {
      if (current !== job) return;
      stop();
      if (error) u.onerror?.({error: '本机朗读失败，请重新点击播放'});
      else u.onend?.();
    }
    function fallback() {
      if (current !== job || job.audio) return;
      clearTimeout(job.watch);
      if (job.native) {
        disabled = true;
        job.native.onerror = job.native.onend = job.native.onstart = null;
        system.cancel();
        refresh();
      }
      try {
        const wav = window.meSpeak.speak(u.text, {
          voice:'es', speed:Math.round(157*u.rate), pitch:[54,40,49,45][speaker] || 48, rawdata:'arraybuffer'
        });
        if (!wav?.byteLength) throw Error('No speech');
        const a = job.audio = new Audio();
        job.url = URL.createObjectURL(new Blob([wav], {type:'audio/wav'}));
        a.src = job.url;
        a.onended = () => done(false);
        a.onerror = () => done(true);
        a.onplay = () => {if(current===job) u.onstart?.()};
        a.play().catch(() => done(true));
      } catch { done(true); }
    }
    if (!voices.length) return fallback();
    try {
      const n = job.native = new SpeechSynthesisUtterance(u.text);
      n.voice = voices[speaker % voices.length];
      n.lang = n.voice.lang;
      n.rate = u.rate;
      n.onstart = () => {clearTimeout(job.watch);if(current===job)u.onstart?.()};
      n.onend = () => done(false);
      n.onerror = fallback;
      n.onpause = u.onpause || null;
      n.onresume = u.onresume || null;
      job.watch = setTimeout(fallback, 3500);
      system.speak(n);
    } catch { fallback(); }
  }
  window.SpanishVoice = {
    refresh, play, stop,
    pause() {
      if (!current) return;
      if (!current.audio) return system?.pause();
      current.audio.pause();
      current.u.onpause?.();
    },
    resume() {
      if (!current) return;
      if (!current.audio) return system?.resume();
      const job = current;
      job.audio.play().catch(() => {if(job===current)job.u.onerror?.({error:'播放失败'})});
    }
  };
})();
