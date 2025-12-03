const canvas = document.getElementById('tetris');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-piece');
const nextCtx = nextCanvas.getContext('2d');

const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 30;

const COLORS = [
    null,
    '#FF0D72',
    '#0DC2FF',
    '#0DFF72',
    '#F538FF',
    '#FF8E0D',
    '#FFE138',
    '#3877FF',
];

const SHAPES = [
    [],
    [[1, 1, 1, 1]],
    [[2, 2], [2, 2]],
    [[0, 3, 0], [3, 3, 3]],
    [[0, 4, 4], [4, 4, 0]],
    [[5, 5, 0], [0, 5, 5]],
    [[6, 0, 0], [6, 6, 6]],
    [[0, 0, 7], [7, 7, 7]]
];

let board = [];
let score = 0;
let lines = 0;
let level = 1;
let currentPiece = null;
let nextPiece = null;
let gameInterval = null;
let gameRunning = false;
let isPaused = false;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;

function initBoard() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function drawBlock(context, x, y, color) {
    context.fillStyle = color;
    context.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    context.strokeStyle = '#000';
    context.lineWidth = 2;
    context.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);

    context.fillStyle = 'rgba(255, 255, 255, 0.2)';
    context.fillRect(
        x * BLOCK_SIZE + 2,
        y * BLOCK_SIZE + 2,
        BLOCK_SIZE - 4,
        BLOCK_SIZE / 2
    );
}

function drawBoard() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            if (board[row][col]) {
                drawBlock(ctx, col, row, COLORS[board[row][col]]);
            }
        }
    }
}

function drawPiece(piece, context = ctx, offsetX = 0, offsetY = 0) {
    piece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) {
                drawBlock(
                    context,
                    piece.x + x + offsetX,
                    piece.y + y + offsetY,
                    COLORS[value]
                );
            }
        });
    });
}

function createPiece() {
    const type = Math.floor(Math.random() * (SHAPES.length - 1)) + 1;
    return {
        shape: SHAPES[type],
        x: Math.floor(COLS / 2) - Math.floor(SHAPES[type][0].length / 2),
        y: 0,
        color: type
    };
}

function drawNextPiece() {
    nextCtx.fillStyle = '#fff';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

    if (nextPiece) {
        const offsetX = (4 - nextPiece.shape[0].length) / 2;
        const offsetY = (4 - nextPiece.shape.length) / 2;

        nextPiece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    drawBlock(nextCtx, x + offsetX, y + offsetY, COLORS[value]);
                }
            });
        });
    }
}

function collide(piece = currentPiece) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x]) {
                const newX = piece.x + x;
                const newY = piece.y + y;

                if (newX < 0 || newX >= COLS || newY >= ROWS) {
                    return true;
                }

                if (newY >= 0 && board[newY][newX]) {
                    return true;
                }
            }
        }
    }
    return false;
}

function merge() {
    currentPiece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) {
                const boardY = currentPiece.y + y;
                const boardX = currentPiece.x + x;
                if (boardY >= 0) {
                    board[boardY][boardX] = value;
                }
            }
        });
    });
}

function rotate(piece) {
    const newShape = piece.shape[0].map((_, i) =>
        piece.shape.map(row => row[i]).reverse()
    );

    const previousShape = piece.shape;
    piece.shape = newShape;

    let offset = 0;
    while (collide(piece)) {
        piece.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > piece.shape[0].length) {
            piece.shape = previousShape;
            return;
        }
    }
}

function clearLines() {
    let linesCleared = 0;

    outer: for (let row = ROWS - 1; row >= 0; row--) {
        for (let col = 0; col < COLS; col++) {
            if (!board[row][col]) {
                continue outer;
            }
        }

        board.splice(row, 1);
        board.unshift(Array(COLS).fill(0));
        linesCleared++;
        row++;
    }

    if (linesCleared > 0) {
        lines += linesCleared;
        score += linesCleared * 100 * level;

        if (linesCleared === 4) {
            score += 200 * level;
        }

        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);

        updateScore();
    }
}

function updateScore() {
    document.getElementById('score').textContent = score;
    document.getElementById('lines').textContent = lines;
    document.getElementById('level').textContent = level;
}

function moveDown() {
    currentPiece.y++;
    if (collide()) {
        currentPiece.y--;
        merge();
        clearLines();

        currentPiece = nextPiece;
        nextPiece = createPiece();
        drawNextPiece();

        if (collide()) {
            gameOver();
        }
    }
    dropCounter = 0;
}

function moveLeft() {
    currentPiece.x--;
    if (collide()) {
        currentPiece.x++;
    }
}

function moveRight() {
    currentPiece.x++;
    if (collide()) {
        currentPiece.x--;
    }
}

function hardDrop() {
    while (!collide()) {
        currentPiece.y++;
    }
    currentPiece.y--;
    merge();
    clearLines();

    currentPiece = nextPiece;
    nextPiece = createPiece();
    drawNextPiece();

    if (collide()) {
        gameOver();
    }
}

function draw() {
    drawBoard();
    if (currentPiece) {
        drawPiece(currentPiece);
    }
}

function update(time = 0) {
    if (!gameRunning || isPaused) return;

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;

    if (dropCounter > dropInterval) {
        moveDown();
    }

    draw();
    requestAnimationFrame(update);
}

function startGame() {
    initBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 1000;
    dropCounter = 0;
    lastTime = 0;

    currentPiece = createPiece();
    nextPiece = createPiece();

    updateScore();
    drawNextPiece();

    gameRunning = true;
    isPaused = false;

    document.getElementById('game-over').classList.add('hidden');
    document.getElementById('start-btn').textContent = '게임 진행 중...';
    document.getElementById('start-btn').disabled = true;

    requestAnimationFrame(update);
}

function pauseGame() {
    isPaused = !isPaused;
    if (!isPaused) {
        lastTime = 0;
        dropCounter = 0;
        requestAnimationFrame(update);
    }
}

function gameOver() {
    gameRunning = false;
    document.getElementById('final-score').textContent = score;
    document.getElementById('game-over').classList.remove('hidden');
    document.getElementById('start-btn').textContent = '게임 시작';
    document.getElementById('start-btn').disabled = false;
}

function restartGame() {
    document.getElementById('game-over').classList.add('hidden');
    startGame();
}

document.addEventListener('keydown', (e) => {
    if (!gameRunning || isPaused) {
        if (e.key === 'p' || e.key === 'P') {
            pauseGame();
        }
        return;
    }

    switch(e.key) {
        case 'ArrowLeft':
            moveLeft();
            break;
        case 'ArrowRight':
            moveRight();
            break;
        case 'ArrowDown':
            moveDown();
            break;
        case 'ArrowUp':
            rotate(currentPiece);
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
        case 'p':
        case 'P':
            pauseGame();
            break;
    }
    draw();
});

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', restartGame);

initBoard();
drawBoard();
