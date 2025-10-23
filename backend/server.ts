import express from "express";
import type { Request, Response, NextFunction } from "express";
import { join } from "path";
import { fileURLToPath } from "url";
import { MinesweeperGame } from "./game.js";
import type { GameState } from "./game.js";
import { ServerSentEventGenerator } from "@starfederation/datastar-sdk/node";

// __dirname workaround for ESM
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Game instance
const gameManager = new MinesweeperGame();
// Create a default game on startup
gameManager.createGame(20, 20, 15);

// Store connected SSE stream handlers
const connectedStreams: Set<(signals: string, html?: string) => void> = new Set();

// Helper function to get emoji for a cell
function getCellEmoji(cell: string): string {
    switch (cell) {
        case '0':
            return '⬜';
        case 'f':
            return '🚩';
        case 'r':
            return '⬛';
        case 'm':
            return '💣';
        default:
            return (cell >= '1' && cell <= '8') ? cell + '️⃣' : '❓';
    }
}

// Helper function to render the board as HTML
function renderBoard(gameState: GameState): string {
    let html = '<div class="board" role="application" aria-label="Minesweeper game board">';

    for (let row = 0; row < gameState.visibleBoard.length; row++) {
        html += '<div class="row">';

        for (let col = 0; col < gameState.visibleBoard[row].length; col++) {
            const cell = gameState.visibleBoard[row][col];
            const isRevealed = cell !== '0' && cell !== 'f';
            const isFlagged = cell === 'f';
            const isMine = cell === 'm';

            const classes = [
                'cell',
                isRevealed ? 'revealed' : '',
                isFlagged ? 'flagged' : '',
                isMine ? 'mine' : ''
            ].filter(Boolean).join(' ');

            const emoji = getCellEmoji(cell);

            html += `<button class="${classes}" data-on:click="@get('/api/game/action?action=reveal&row=${row}&col=${col}')" data-on:contextmenu="evt.preventDefault(); @get('/api/game/action?action=flag&row=${row}&col=${col}')" aria-label="Cell" title="Cell"><span>${emoji}</span></button>`;
        }

        html += '</div>';
    }

    html += '</div>';
    return html;
}

// Broadcast game state update to all connected clients
function broadcastGameStateUpdate(gameState: GameState) {
    const boardHTML = renderBoard(gameState);
    const signals = JSON.stringify({
        visibleBoard: gameState.visibleBoard,
        gameStatus: gameState.gameStatus,
        gameMessage: '🎮 Updated!'
    });
    connectedStreams.forEach((streamHandler) => {
        try {
            streamHandler(signals, boardHTML);
        } catch (error) {
            console.error('Error broadcasting to stream:', error);
            connectedStreams.delete(streamHandler);
        }
    });
}

// Middleware
app.use(express.json());

// CORS middleware for development
app.use((req: Request, res: Response, next: NextFunction) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

// API Routes - SSE Endpoints for Datastar

// GET /test-sse - Test SSE endpoint to verify event format
app.get("/test-sse", (req: Request, res: Response) => {
    console.log('✅ Test SSE endpoint called');
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Send test signal patch manually formatted
    const event1 = 'event: datastar-patch-signals\ndata: {"testMessage": "Hello from SSE"}\n\n';
    res.write(event1);
    console.log('📤 Sent test SSE signal event:', event1);

    setTimeout(() => {
        const event2 = 'event: datastar-patch-signals\ndata: {"testMessage": "Second message"}\n\n';
        res.write(event2);
        console.log('📤 Sent second SSE event:', event2);
        res.end();
    }, 2000);
});

// GET /api/game - Get current game state (JSON response)
app.get("/api/game", (req: Request, res: Response) => {
    const gameState = gameManager.getGame();
    if (gameState) {
        res.json({
            visibleBoard: gameState.visibleBoard,
            gameStatus: gameState.gameStatus,
            message: '🎮 Game loaded!',
            rows: gameState.rows,
            cols: gameState.cols,
            mines: gameState.mines
        });
    } else {
        res.status(404).json({ error: "No game found" });
    }
});

// GET /api/game/stream - SSE stream for live updates
app.get("/api/game/stream", (req: Request, res: Response) => {
    console.log('\n✅ SSE /api/game/stream connection opened');
    console.log('   Headers:', Object.keys(req.headers));

    ServerSentEventGenerator.stream(req, res, (stream) => {
        console.log('📡 ServerSentEventGenerator stream callback activated');
        console.log('   Response headers set:', res.getHeaders());

        const gameState = gameManager.getGame();
        if (gameState) {
            console.log('📦 Sending initial game state...');
            console.log('   visibleBoard size:', gameState.visibleBoard.length, 'x', gameState.visibleBoard[0]?.length);

            // Send initial signal patches
            console.log('📤 Calling stream.patchSignals()...');
            stream.patchSignals(JSON.stringify({
                visibleBoard: gameState.visibleBoard,
                gameStatus: gameState.gameStatus,
                gameMessage: '🎮 Game loaded!',
                rows: gameState.rows,
                cols: gameState.cols,
                mines: gameState.mines
            }));
            console.log('✅ patchSignals completed');

            // Send initial board HTML
            const boardHTML = renderBoard(gameState);
            console.log('📤 Calling stream.patchElements()...');
            console.log('   Board HTML length:', boardHTML.length);
            stream.patchElements(boardHTML, {
                selector: '#board-container',
                mode: 'inner'
            });
            console.log('✅ patchElements completed');
        }

        // Create a stream handler for this client
        const streamHandler = (signals: string, html?: string) => {
            console.log('📡 Broadcasting to stream:', { signalsLength: signals.length, hasHtml: !!html });
            stream.patchSignals(signals);
            if (html) {
                stream.patchElements(html, {
                    selector: '#board-container',
                    mode: 'inner'
                });
            }
        };

        // Add to connected streams
        connectedStreams.add(streamHandler);
        console.log(`\n👥 Connected streams: ${connectedStreams.size}\n`);

        // Handle client disconnect
        req.on('close', () => {
            console.log('❌ SSE stream connection closed');
            connectedStreams.delete(streamHandler);
        });

        res.on('error', () => {
            console.log('⚠️ SSE stream error');
            connectedStreams.delete(streamHandler);
        });
    }, { keepalive: true });
});

// GET /api/game/action - Handle game actions
app.get("/api/game/action", (req: Request, res: Response) => {
    const { action, row, col } = req.query;
    const rowNum = parseInt(row as string);
    const colNum = parseInt(col as string);

    let gameState: GameState | null = null;

    if (action === 'reveal') {
        gameState = gameManager.reveal(rowNum, colNum);
    } else if (action === 'flag') {
        gameState = gameManager.toggleFlag(rowNum, colNum);
    } else if (action === 'new') {
        const { rows = 20, cols = 20, mines = 15 } = req.query as any;
        gameState = gameManager.createGame(parseInt(rows), parseInt(cols), parseInt(mines));
    } else if (action === 'reset') {
        gameState = gameManager.resetGame();
    }

    if (!gameState) {
        res.status(404).json({ error: "No game found" });
        return;
    }

    // Determine message based on game status
    let gameMessage = '🎮 Playing...';
    if (action === 'new') gameMessage = 'New game started!';
    else if (action === 'reset') gameMessage = 'Game reset!';
    else if (gameState.gameStatus === 'lost') gameMessage = '💥 Game Over!';
    else if (gameState.gameStatus === 'won') gameMessage = '🎉 You won!';

    // Return JSON response for the client
    res.json({
        visibleBoard: gameState.visibleBoard,
        gameStatus: gameState.gameStatus,
        gameMessage
    });

    // Broadcast to all connected SSE clients
    broadcastGameStateUpdate(gameState);
});

// Serve static files from the SvelteKit build directory
app.use(express.static(join(__dirname, "../frontend/build")));

// Fallback to index.html for SPA
app.use((req: Request, res: Response) => {
    res.sendFile(join(__dirname, "index.html"));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});