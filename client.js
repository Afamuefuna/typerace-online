(() => {
  const qs = (sel) => document.querySelector(sel);
  const joinScreen = qs('#join-screen');
  const lobbyScreen = qs('#lobby-screen');
  const countdownScreen = qs('#countdown-screen');
  const raceScreen = qs('#race-screen');
  const finishScreen = qs('#finish-screen');

  const roomIdEl = qs('#room-id');
  const playersEl = qs('#players');
  const trackEl = qs('#track');
  const currentWordEl = qs('#current-word');
  const wordsLeftEl = qs('#words-left');
  const typeInput = qs('#type-input');
  const countdownEl = qs('#countdown');
  const winnerEl = qs('#winner');
  const scoreboardEl = qs('#scoreboard');

  const nameInput = qs('#name');
  const roomInput = qs('#room');
  const wsurlInput = qs('#wsurl');

  const joinBtn = qs('#join-btn');
  const readyBtn = qs('#ready-btn');

  const urlParams = new URLSearchParams(location.search);
  const wsOverride = urlParams.get('ws');
  if (wsOverride) wsurlInput.value = wsOverride;

  let ws;
  let me = { id: null, name: null };
  let room = null;
  let words = [];
  let myIndex = 0;

  function show(el) {
    [joinScreen, lobbyScreen, countdownScreen, raceScreen, finishScreen].forEach(s => s.classList.add('hidden'));
    el.classList.remove('hidden');
  }

  function connectAndJoin() {
    const name = nameInput.value.trim() || 'Player';
    const roomId = (roomInput.value.trim() || 'demo').toUpperCase();
    const wsurl = (wsurlInput.value.trim() || 'ws://localhost:8080').replace(/^http/, 'ws');

    ws = new WebSocket(wsurl);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join', roomId, name }));
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'joined') {
        me.name = name; me.id = msg.playerId;
        room = { id: msg.roomId, status: 'lobby' };
        roomIdEl.textContent = room.id;
        show(lobbyScreen);
      } else if (msg.type === 'room_state') {
        room = msg.room;
        renderLobby(room);
        renderTrack(room);
        if (room.status === 'finished') {
          renderResults(room);
        }
      } else if (msg.type === 'countdown') {
        show(countdownScreen);
        countdownEl.textContent = msg.seconds;
      } else if (msg.type === 'start') {
        words = msg.words;
        myIndex = 0;
        show(raceScreen);
        renderRaceUI();
        typeInput.focus();
      } else if (msg.type === 'error') {
        alert(msg.message);
      }
    };
    ws.onclose = () => {
      // If we disconnect, go back to join to keep it simple.
      show(joinScreen);
    };
  }

  function renderLobby(room) {
    if (room.status !== 'lobby' && room.status !== 'countdown') return;
    playersEl.innerHTML = '';
    room.players.forEach(p => {
      const li = document.createElement('li');
      li.textContent = `${p.name} ${p.ready ? '✅' : ''}`;
      playersEl.appendChild(li);
    });
  }

  function renderTrack(room) {
    if (room.status === 'race' || room.status === 'finished') {
      trackEl.innerHTML = '';
      room.players.forEach(p => {
        const row = document.createElement('div');
        row.className = 'avatar';
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = p.name + (p.id === me.id ? ' (you)' : '');
        const bar = document.createElement('div');
        bar.className = 'progress';
        const inner = document.createElement('div');
        inner.style.width = Math.round((p.progress || 0) * 100) + '%';
        bar.appendChild(inner);
        row.appendChild(badge);
        row.appendChild(bar);
        trackEl.appendChild(row);
      });
    }
  }

  function renderRaceUI() {
    const remaining = words.length - myIndex;
    wordsLeftEl.textContent = `${remaining} word${remaining!==1?'s':''} left`;
    currentWordEl.textContent = words[myIndex] || '—';
  }

  function renderResults(room) {
    show(finishScreen);
    if (room.winner) {
      winnerEl.textContent = `Winner: ${room.winner.name}`;
    } else {
      winnerEl.textContent = 'Race over';
    }
    scoreboardEl.innerHTML = '';
    const sorted = [...room.players].sort((a,b)=> {
      const fa = a.finishedAt ?? Infinity;
      const fb = b.finishedAt ?? Infinity;
      return fa - fb;
    });
    sorted.forEach((p, i) => {
      const li = document.createElement('li');
      const place = p.finishedAt ? `${i+1}.` : '—';
      const percent = Math.round((p.progress||0)*100);
      li.textContent = `${place} ${p.name} — ${percent}%`;
      scoreboardEl.appendChild(li);
    });
  }

  joinBtn.addEventListener('click', connectAndJoin);
  readyBtn.addEventListener('click', () => {
    ws?.send(JSON.stringify({ type: 'ready', value: true }));
    readyBtn.disabled = true;
  });

  typeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const word = typeInput.value.trim();
      if (word && words[myIndex] === word) {
        ws?.send(JSON.stringify({ type: 'word', index: myIndex, word }));
        myIndex += 1;
        typeInput.value = '';
        renderRaceUI();
      }
    }
  });

})();