const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// Armazena as partidas ativas
// Estrutura: games[sala] = { board: Array(81), currentPlayer, quadrantState, forcedQuadrant, winner, players: { X: socketId, O: socketId } }
const games = {};

io.on('connection', (socket) => {
  console.log('Jogador conectado:', socket.id);

  // Jogador solicita entrar em uma sala
  socket.on('joinGame', (room) => {
    socket.join(room);

    // Se a sala ainda não existe, cria um novo jogo
    if (!games[room]) {
      games[room] = {
        board: Array(81).fill(null),
        currentPlayer: 'X',
        quadrantState: Array(9).fill(null),
        forcedQuadrant: null,
        winner: null,
        players: {}
      };
    }

    const game = games[room];

    // Atribui o jogador a X ou O (primeiro que entra é X)
    if (!game.players.X) {
      game.players.X = socket.id;
      socket.emit('playerRole', 'X');
      socket.emit('gameState', { board: game.board, currentPlayer: game.currentPlayer, quadrantState: game.quadrantState, forcedQuadrant: game.forcedQuadrant, winner: game.winner });
      socket.emit('waitingForOpponent', true);
      // Se já houver O, avisa que ambos estão prontos
      if (game.players.O) {
        io.to(room).emit('startGame', { currentPlayer: game.currentPlayer });
        io.to(room).emit('gameState', { board: game.board, currentPlayer: game.currentPlayer, quadrantState: game.quadrantState, forcedQuadrant: game.forcedQuadrant, winner: game.winner });
      }
    } else if (!game.players.O) {
      game.players.O = socket.id;
      socket.emit('playerRole', 'O');
      socket.emit('gameState', { board: game.board, currentPlayer: game.currentPlayer, quadrantState: game.quadrantState, forcedQuadrant: game.forcedQuadrant, winner: game.winner });
      // Avisa ambos que o jogo pode começar
      io.to(room).emit('startGame', { currentPlayer: game.currentPlayer });
      io.to(room).emit('gameState', { board: game.board, currentPlayer: game.currentPlayer, quadrantState: game.quadrantState, forcedQuadrant: game.forcedQuadrant, winner: game.winner });
    } else {
      // Sala cheia
      socket.emit('roomFull');
      socket.disconnect();
    }
  });

  // Recebe uma jogada
  socket.on('makeMove', ({ room, cellIndex }) => {
    const game = games[room];
    if (!game) return;
    if (game.winner) return;

    // Verifica se é o turno do jogador
    const playerRole = game.players.X === socket.id ? 'X' : (game.players.O === socket.id ? 'O' : null);
    if (playerRole !== game.currentPlayer) {
      socket.emit('invalidMove', 'Não é sua vez');
      return;
    }

    // Valida a jogada (mesma lógica do seu jogo)
    const { isValid, newGameState } = validateAndMakeMove(game, cellIndex);
    if (!isValid) {
      socket.emit('invalidMove', 'Jogada inválida');
      return;
    }

    // Atualiza o jogo
    games[room] = newGameState;

    // Envia o novo estado para ambos os jogadores
    io.to(room).emit('gameState', {
      board: newGameState.board,
      currentPlayer: newGameState.currentPlayer,
      quadrantState: newGameState.quadrantState,
      forcedQuadrant: newGameState.forcedQuadrant,
      winner: newGameState.winner
    });

    // Se houver vencedor, avisa
    if (newGameState.winner) {
      io.to(room).emit('gameOver', { winner: newGameState.winner });
    }
  });

  socket.on('disconnect', () => {
    console.log('Jogador desconectado:', socket.id);
    // Remove o jogador das partidas
    for (let room in games) {
      const game = games[room];
      if (game.players.X === socket.id || game.players.O === socket.id) {
        io.to(room).emit('opponentDisconnected');
        delete games[room];
        break;
      }
    }
  });
});

// Função que aplica as regras do jogo (copia a lógica do seu frontend)
function validateAndMakeMove(game, cellIndex) {
  // Esta função deve conter a mesma lógica de validação e movimento do seu jogo original
  // Para evitar duplicação, vamos implementar aqui as funções necessárias.
  // Como o código é extenso, vou resumir: você precisa copiar as funções do seu script.js
  // que lidam com cellToQuadrant, quadrantLocalToCell, checkQuadrantWin, isQuadrantFull,
  // localToTargetQuadrant, checkGlobalWin, isGlobalDraw, etc.
  // Vou fornecer o código completo adaptado no próximo bloco.
  // Por enquanto, farei um stub – mas o código real será fornecido a seguir.
  return { isValid: false, newGameState: game };
}

// Vou escrever a implementação completa da lógica do jogo no servidor.
// Para não poluir, crie um arquivo separado gameLogic.js e importe.
// Mas para simplificar, vamos colocar tudo junto.

// --- Implementação completa da lógica do jogo (igual ao frontend) ---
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

function localToTargetQuadrant(local) { return local; }

function checkQuadrantWin(board, quadrant) {
    for (let pattern of WIN_PATTERNS) {
        const cells = pattern.map(i => board[quadrantLocalToCell(quadrant, i)]);
        if (cells[0] && cells[0] === cells[1] && cells[1] === cells[2]) {
            return cells[0];
        }
    }
    return null;
}

function isQuadrantFull(board, quadrant) {
    for (let i = 0; i < 9; i++) {
        if (!board[quadrantLocalToCell(quadrant, i)]) return false;
    }
    return true;
}

function checkGlobalWin(quadrantState) {
    for (let pattern of WIN_PATTERNS) {
        const states = pattern.map(i => quadrantState[i]);
        if (states[0] && states[0] !== 'draw' && states[0] === states[1] && states[1] === states[2]) {
            return states[0];
        }
    }
    return null;
}

function isGlobalDraw(quadrantState) {
    return quadrantState.every(s => s !== null) && !checkGlobalWin(quadrantState);
}

function isValidMove(state, cellIndex) {
    if (state.winner) return false;
    if (state.board[cellIndex]) return false;
    const { quadrant } = cellToQuadrant(cellIndex);
    if (state.quadrantState[quadrant]) return false;
    if (state.forcedQuadrant !== null && quadrant !== state.forcedQuadrant) return false;
    return true;
}

function makeMove(state, cellIndex) {
    if (!isValidMove(state, cellIndex)) return state;

    const newBoard = [...state.board];
    newBoard[cellIndex] = state.currentPlayer;
    const { quadrant, local } = cellToQuadrant(cellIndex);
    const newQuadrantState = [...state.quadrantState];

    const quadWinner = checkQuadrantWin(newBoard, quadrant);
    if (quadWinner) {
        newQuadrantState[quadrant] = quadWinner;
    } else if (isQuadrantFull(newBoard, quadrant)) {
        newQuadrantState[quadrant] = 'draw';
    }

    const targetQuadrant = localToTargetQuadrant(local);
    let nextForced = targetQuadrant;
    if (newQuadrantState[targetQuadrant]) {
        nextForced = null;
    }

    const globalWinner = checkGlobalWin(newQuadrantState);
    const globalDraw = !globalWinner && isGlobalDraw(newQuadrantState);

    return {
        currentPlayer: state.currentPlayer === 'X' ? 'O' : 'X',
        board: newBoard,
        quadrantState: newQuadrantState,
        forcedQuadrant: globalWinner || globalDraw ? null : nextForced,
        winner: globalWinner || (globalDraw ? 'draw' : null),
    };
}

// Sobrescrevendo a função stub
function validateAndMakeMove(game, cellIndex) {
    const newGame = makeMove(game, cellIndex);
    if (newGame === game) return { isValid: false, newGameState: game };
    return { isValid: true, newGameState: newGame };
}

// Inicia o servidor
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});