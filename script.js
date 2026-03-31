// script.js - Versão Multiplayer

// --- Constantes e utilitários (mesmos de antes) ---
const COLUMNS = ['A','B','C','D','E','F','G','H','I'];
const WIN_PATTERNS = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
];

function cellToQuadrant(cellIndex) {
    const row = Math.floor(cellIndex / 9);
    const col = cellIndex % 9;
    const quadRow = Math.floor(row / 3);
    const quadCol = Math.floor(col / 3);
    const quadrant = quadRow * 3 + quadCol;
    const localRow = row % 3;
    const localCol = col % 3;
    const local = localRow * 3 + localCol;
    return { quadrant, local };
}

function quadrantLocalToCell(quadrant, local) {
    const quadRow = Math.floor(quadrant / 3);
    const quadCol = quadrant % 3;
    const localRow = Math.floor(local / 3);
    const localCol = local % 3;
    const row = quadRow * 3 + localRow;
    const col = quadCol * 3 + localCol;
    return row * 9 + col;
}

function getCellLabel(cellIndex) {
    const row = Math.floor(cellIndex / 9);
    const col = cellIndex % 9;
    return `${COLUMNS[col]}${row+1}`;
}

// --- Variáveis globais do multiplayer ---
let socket = null;
let currentRoom = '';
let myRole = null; // 'X' ou 'O'
let gameState = {
    board: Array(81).fill(null),
    currentPlayer: 'X',
    quadrantState: Array(9).fill(null),
    forcedQuadrant: null,
    winner: null
};
let showCoordinates = true;
let waitingForOpponent = false;

// --- Elementos DOM ---
const boardDiv = document.getElementById('board');
const turnDiv = document.getElementById('turn-indicator');
const forcedDiv = document.getElementById('forced-info');
const moveCounterSpan = document.getElementById('move-counter');
const historyList = document.getElementById('history-list');
const restartBtn = document.getElementById('restart-btn');

// --- Conectar ao servidor ---
function connectToServer(room) {
    currentRoom = room;
    // Substitua a URL pelo endereço do seu servidor quando estiver online
    // Para teste local: http://localhost:3000
    // Para servidor na nuvem: https://seudominio.onrender.com
    socket = io('http://localhost:3000');

    socket.emit('joinGame', room);

    socket.on('playerRole', (role) => {
        myRole = role;
        document.getElementById('status-panel').insertAdjacentHTML('beforeend', `<div id="role-info">Você é ${role}</div>`);
    });

    socket.on('waitingForOpponent', () => {
        waitingForOpponent = true;
        turnDiv.innerHTML = 'Aguardando adversário...';
    });

    socket.on('startGame', () => {
        waitingForOpponent = false;
        turnDiv.innerHTML = `Jogo iniciado!`;
        renderBoard(); // renderiza o estado inicial
    });

    socket.on('gameState', (state) => {
        gameState = state;
        renderBoard();
        updateStatus();
    });

    socket.on('invalidMove', (msg) => {
        alert(msg);
    });

    socket.on('gameOver', (data) => {
        gameState.winner = data.winner;
        renderBoard();
        updateStatus();
    });

    socket.on('opponentDisconnected', () => {
        alert('O oponente desconectou. A partida será encerrada.');
        resetUI();
    });

    socket.on('roomFull', () => {
        alert('Sala cheia. Tente outra sala.');
        resetUI();
    });
}

function resetUI() {
    // Limpa e volta ao estado inicial
    gameState = {
        board: Array(81).fill(null),
        currentPlayer: 'X',
        quadrantState: Array(9).fill(null),
        forcedQuadrant: null,
        winner: null
    };
    myRole = null;
    waitingForOpponent = false;
    renderBoard();
    updateStatus();
    // Re-exibir o formulário de entrada
    document.getElementById('join-area').style.display = 'block';
}

// --- Renderização do tabuleiro (adaptada para usar gameState do servidor) ---
function renderBoard() {
    if (!boardDiv) return;
    boardDiv.innerHTML = '';
    for (let q = 0; q < 9; q++) {
        const quadrantDiv = document.createElement('div');
        quadrantDiv.className = 'quadrant';
        const qState = gameState.quadrantState[q];
        const isActive = !gameState.winner && !qState && (gameState.forcedQuadrant === null || gameState.forcedQuadrant === q);
        if (gameState.forcedQuadrant === q && !gameState.winner && !qState) quadrantDiv.classList.add('quadrant-forced');
        if (!isActive && !qState) quadrantDiv.classList.add('quadrant-blocked');
        if (qState === 'X') quadrantDiv.classList.add('quadrant-won-X');
        if (qState === 'O') quadrantDiv.classList.add('quadrant-won-O');
        if (qState === 'draw') quadrantDiv.classList.add('quadrant-draw');

        for (let local = 0; local < 9; local++) {
            const cellIndex = quadrantLocalToCell(q, local);
            const value = gameState.board[cellIndex];
            // Verifica se o jogador pode jogar nesta célula
            const canPlay = (!gameState.winner && !waitingForOpponent && myRole === gameState.currentPlayer && !gameState.quadrantState[q] && (gameState.forcedQuadrant === null || gameState.forcedQuadrant === q));
            const isLast = false; // não temos lastMove no multiplayer, opcional
            const cellDiv = document.createElement('div');
            cellDiv.className = `cell ${canPlay ? 'playable' : 'disabled'}`;
            if (value) {
                const span = document.createElement('span');
                span.innerText = value;
                span.style.color = value === 'X' ? '#2de3a5' : '#ff7b4a';
                span.style.animation = 'popIn 0.2s cubic-bezier(0.34,1.56,0.64,1)';
                cellDiv.appendChild(span);
            } else if (canPlay && showCoordinates) {
                const coordSpan = document.createElement('span');
                coordSpan.className = 'coord';
                coordSpan.innerText = getCellLabel(cellIndex);
                cellDiv.appendChild(coordSpan);
            }
            if (canPlay) {
                cellDiv.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (!canPlay) return;
                    socket.emit('makeMove', { room: currentRoom, cellIndex });
                });
            }
            quadrantDiv.appendChild(cellDiv);
        }

        if (qState) {
            const overlay = document.createElement('div');
            overlay.className = 'quadrant-overlay';
            if (qState === 'draw') {
                overlay.innerText = '—';
                overlay.classList.add('draw');
            } else {
                overlay.innerText = qState;
                overlay.style.color = qState === 'X' ? '#2de3a5' : '#ff7b4a';
            }
            quadrantDiv.appendChild(overlay);
        }
        boardDiv.appendChild(quadrantDiv);
    }
}

function updateStatus() {
    if (gameState.winner === 'draw') {
        turnDiv.innerHTML = '🤝 EMPATE! 🤝';
        forcedDiv.innerHTML = '';
    } else if (gameState.winner) {
        turnDiv.innerHTML = `<span style="color:${gameState.winner === 'X' ? '#2de3a5' : '#ff7b4a'}">${gameState.winner} VENCEU! 🎉</span>`;
        forcedDiv.innerHTML = '';
    } else {
        turnDiv.innerHTML = `Vez do Jogador <span style="color:${gameState.currentPlayer === 'X' ? '#2de3a5' : '#ff7b4a'}">${gameState.currentPlayer}</span>`;
        forcedDiv.innerHTML = gameState.forcedQuadrant !== null 
            ? `➡️ Quadrante ${gameState.forcedQuadrant+1} obrigatório` 
            : '✨ Jogada livre – qualquer quadrante ✨';
    }
    // Histórico não é mantido no servidor por simplicidade; pode ser adicionado depois
    moveCounterSpan.innerText = `Jogadas: ${gameState.board.filter(c => c !== null).length}`;
    historyList.innerHTML = '';
}

// --- Inicialização: mostrar formulário para entrar na sala ---
function showJoinForm() {
    const container = document.getElementById('game-container');
    const formDiv = document.createElement('div');
    formDiv.id = 'join-area';
    formDiv.innerHTML = `
        <div style="background:#1e2436; padding:1rem; border-radius:1rem; margin-bottom:1rem;">
            <h3>Entrar em uma sala</h3>
            <input type="text" id="roomName" placeholder="Nome da sala" style="padding:8px; margin-right:8px;">
            <button id="joinBtn">Conectar</button>
        </div>
    `;
    container.insertBefore(formDiv, document.getElementById('status-panel'));
    document.getElementById('joinBtn').addEventListener('click', () => {
        const room = document.getElementById('roomName').value.trim();
        if (!room) return;
        formDiv.style.display = 'none';
        connectToServer(room);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    showJoinForm();
    restartBtn.style.display = 'none'; // reinício é gerenciado pelo servidor
});