(() => {
  const pieces = window.pieces;
  const wordPattern = /[A-Za-z]+(?:[’'-][A-Za-z]+)*/g;
  const byId = id => document.getElementById(id);

  function node(tag, content, className) {
    const element = document.createElement(tag);
    element.textContent = content;
    if (className) element.className = className;
    return element;
  }

  function beijingDay(now = Date.now()) {
    return Math.floor((now + 8 * 60 * 60 * 1000) / 86400000);
  }

  function today(day = beijingDay()) {
    return pieces[((day % pieces.length) + pieces.length) % pieces.length];
  }

  function readLink(piece) {
    return 'read.html?piece=' + encodeURIComponent(piece.id);
  }

  function renderHome() {
    const day = beijingDay();
    const piece = today(day);
    const date = new Date(day * 86400000);
    const hero = byId('today');
    const heading = node('h1', piece.title);
    heading.lang = 'en';
    const start = node('a', '开始读', 'action');
    start.href = readLink(piece);
    const copy = node('div', '', 'hero-copy');
    copy.append(
      node('p', `今日短篇 · ${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`, 'meta'),
      heading,
      node('p', piece.intro, 'deck'),
      start,
      node('span', '约 5–10 分钟', 'duration')
    );
    const scene = node('div', '', 'scene ' + piece.id);
    scene.setAttribute('aria-hidden', 'true');
    scene.append(node('i', '', 'sun'), node('i', '', 'ridge'), node('i', '', 'shore'));
    hero.append(copy, scene);
    for (const other of pieces) {
      if (other === piece) continue;
      const card = node('a', '', 'card');
      const title = node('h3', other.title);
      title.lang = 'en';
      card.href = readLink(other);
      card.append(node('p', other.topic, 'meta'), title, node('p', other.intro, 'deck'));
      byId('library').append(card);
    }
  }

  function renderReader() {
    const id = new URLSearchParams(location.search).get('piece');
    const piece = pieces.find(item => item.id === id) || today();
    const wordCount = piece.text.match(wordPattern).length;
    const definitions = new Map(piece.words.split('\n').map(line => {
      const [word, zh, en] = line.split('|');
      return [word, [zh, en]];
    }));
    const storageKey = 'todays-one:' + piece.id;
    const gloss = byId('gloss');
    const speechStatus = byId('speech-status');
    let openWord;
    let currentSpeech;
    let statusTimer;

    function setSpeechStatus(message) {
      clearTimeout(statusTimer);
      speechStatus.textContent = message;
      if (message) statusTimer = setTimeout(() => setSpeechStatus(''), 4500);
    }

    function closeGloss(restoreFocus = false) {
      if (!openWord) return;
      openWord.setAttribute('aria-expanded', 'false');
      if (restoreFocus) openWord.focus();
      openWord = undefined;
      gloss.hidden = true;
    }

    function toggleGloss(button, definition) {
      const wasOpen = openWord === button;
      closeGloss();
      if (wasOpen) return;
      setSpeechStatus('');
      openWord = button;
      button.setAttribute('aria-expanded', 'true');
      byId('gloss-word').textContent = button.textContent;
      byId('gloss-zh').textContent = definition[0];
      byId('gloss-en').textContent = definition[1];
      gloss.hidden = false;
      const overlap = button.getBoundingClientRect().bottom - gloss.getBoundingClientRect().top;
      if (overlap > -12) window.scrollBy(0, overlap + 12);
    }

    function resetSpeech() {
      if (!currentSpeech) return;
      currentSpeech.stopWaiting?.();
      currentSpeech.button.setAttribute('aria-pressed', 'false');
      currentSpeech = undefined;
    }

    function playSentence(sentence, button) {
      closeGloss();
      setSpeechStatus('');
      const engine = window.speechSynthesis;
      const sameButton = currentSpeech?.button === button;
      if (currentSpeech) {
        const wasSpeaking = currentSpeech.utterance;
        resetSpeech();
        if (wasSpeaking) engine.cancel();
      }
      if (sameButton) return;
      const unavailable = '这里暂时没有可用的本机英语语音，可以继续读。';
      if (!engine || typeof window.SpeechSynthesisUtterance !== 'function') {
        setSpeechStatus(unavailable);
        return;
      }

      const request = {button};
      currentSpeech = request;
      button.setAttribute('aria-pressed', 'true');
      let voiceTimer;

      function tryVoice() {
        if (currentSpeech !== request) return;
        const voice = engine.getVoices().find(item => item.localService && /^en(?:[-_]|$)/i.test(item.lang));
        if (!voice) return;
        request.stopWaiting();
        request.stopWaiting = undefined;
        speakSentence(engine, sentence, voice, request);
      }

      request.stopWaiting = () => {
        engine.removeEventListener('voiceschanged', tryVoice);
        clearTimeout(voiceTimer);
      };
      engine.addEventListener('voiceschanged', tryVoice);
      voiceTimer = setTimeout(() => {
        tryVoice();
        if (currentSpeech !== request || request.utterance) return;
        resetSpeech();
        setSpeechStatus(unavailable);
      }, 3000);
      tryVoice();
    }

    function speakSentence(engine, sentence, voice, request) {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.9;
      utterance.onend = () => {
        if (currentSpeech?.utterance === utterance) resetSpeech();
      };
      utterance.onerror = () => {
        if (currentSpeech?.utterance !== utterance) return;
        resetSpeech();
        setSpeechStatus('这句暂时播不了，可以继续读。');
      };
      request.utterance = utterance;
      try {
        engine.speak(utterance);
      } catch {
        utterance.onerror();
      }
    }

    function appendWords(parent, sentence, overrides = {}) {
      let cursor = 0;
      for (const match of sentence.matchAll(wordPattern)) {
        const word = match[0];
        const key = word.toLowerCase().replaceAll("'", '’');
        const meaning = overrides[key] || definitions.get(key);
        parent.append(sentence.slice(cursor, match.index));
        cursor = match.index + word.length;
        if (meaning) {
          const button = node('button', word, 'word');
          button.type = 'button';
          button.setAttribute('aria-controls', 'gloss');
          button.setAttribute('aria-expanded', 'false');
          button.addEventListener('click', () => toggleGloss(button, meaning));
          const punctuation = sentence.slice(cursor).match(/^\p{P}+/u)?.[0];
          if (punctuation) {
            const group = node('span', '', 'word-with-punctuation');
            group.append(button, punctuation);
            parent.append(group);
            cursor += punctuation.length;
          } else {
            parent.append(button);
          }
        } else {
          parent.append(word);
        }
      }
      parent.append(sentence.slice(cursor));
    }

    function readSaved(suffix) {
      try {
        return localStorage.getItem(storageKey + suffix);
      } catch {
        return null;
      }
    }

    function save(suffix, value) {
      try {
        if (value) localStorage.setItem(storageKey + suffix, value);
        else localStorage.removeItem(storageKey + suffix);
        return true;
      } catch {
        return false;
      }
    }

    document.title = piece.title + ' · 今天这一则';
    byId('story-topic').textContent = piece.topic + ' · ' + wordCount + ' 词';
    appendWords(byId('story-title'), piece.title);
    let sentenceNumber = 0;
    for (const block of piece.text.split('\n\n')) {
      const paragraph = node('p', '');
      for (const sentence of block.split('\n')) {
        appendWords(paragraph, sentence, piece.overrides?.[sentence]);
        const play = node('button', '▶', 'play');
        play.type = 'button';
        play.lang = 'zh-CN';
        play.setAttribute('aria-label', '播放或停止第 ' + (++sentenceNumber) + ' 句');
        play.setAttribute('aria-pressed', 'false');
        play.addEventListener('click', () => playSentence(sentence, play));
        paragraph.append(play, ' ');
      }
      byId('story').append(paragraph);
    }

    byId('gloss-close').addEventListener('click', () => closeGloss(true));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeGloss(true);
    });
    window.addEventListener('pagehide', () => {
      if (!currentSpeech) return;
      const wasSpeaking = currentSpeech.utterance;
      resetSpeech();
      if (wasSpeaking) window.speechSynthesis.cancel();
    });

    const done = byId('done');
    const thought = byId('thought');
    function showDone() {
      done.disabled = true;
      byId('done-status').textContent = '这一则读完了。';
    }

    if (readSaved(':done')) showDone();
    done.addEventListener('click', () => {
      showDone();
      if (!save(':done', '1')) byId('done-status').textContent += ' 本次状态未能保存在浏览器里。';
    });
    thought.value = readSaved(':response') || '';
    thought.addEventListener('input', () => { byId('response-status').textContent = ''; });
    byId('response').addEventListener('submit', event => {
      event.preventDefault();
      const value = thought.value.trim();
      byId('response-status').textContent = save(':response', value)
        ? (value ? '已保存在这个浏览器里。' : '已清除本机回应。')
        : '浏览器暂时无法保存，可以先复制这句话。';
    });
  }

  if (document.body.dataset.page === 'home') renderHome();
  if (document.body.dataset.page === 'read') renderReader();
})();
