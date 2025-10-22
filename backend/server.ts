import express from "express";
import type { Request, Response, NextFunction } from "express";
import { join } from "path";
import { fileURLToPath } from "url";
import { MinesweeperGame } from "./game.ts";
import type { GameState } from "./game.ts";

// __dirname workaround for ESM
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Game instance
const gameManager = new MinesweeperGame();
// Create a default game on startup
gameManager.createGame(20, 20, 15);

// Store connected SSE clients
const connectedClients: Set<Response> = new Set();

// Middleware
app.use(express.json());

// CORS middleware for development
app.use((req: Request, res: Response, next: NextFunction) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

// Helper function to render board as HTML
function renderBoard(visibleBoard: string[][]): string {
    return `<div class="board" role="application" aria-label="Minesweeper game board">
        ${visibleBoard.map((row, rowIdx) => `
            <div class="row">
                ${row.map((cell, colIdx) => {
        const cellEmoji = cell === '0' ? '⬜' :
            cell === 'f' ? '🚩' :
                cell === 'r' ? '⬛' :
                    cell === 'm' ? '💣' :
                        (cell >= '1' && cell <= '8') ? `${cell}️⃣` : '❓';
        const revealed = cell !== '0' && cell !== 'f';
        const flagged = cell === 'f';
        const mine = cell === 'm';
        return `<button
                        class="cell${revealed ? ' revealed' : ''}${flagged ? ' flagged' : ''}${mine ? ' mine' : ''}"
                        data-on-click="\$_row = ${rowIdx}; \$_col = ${colIdx}; @get('/api/game/action?action=reveal&row=${rowIdx}&col=${colIdx}')"
                        data-on-contextmenu="event.preventDefault(); \$_row = ${rowIdx}; \$_col = ${colIdx}; @get('/api/game/action?action=flag&row=${rowIdx}&col=${colIdx}')"
                        aria-label="Cell at row ${rowIdx + 1}, column ${colIdx + 1}"
                    >${cellEmoji}</button>`;
    }).join('')}
            </div>
        `).join('')}
    </div>`;
}

// Helper function to send Datastar SSE signal update
function sendDatastarSignalUpdate(res: Response, signals: Record<string, any>) {
    res.write(`event: datastar-patch-signals\n`);
    res.write(`data: signals ${JSON.stringify(signals)}\n\n`);
}

// Helper function to send Datastar SSE element patch
function sendDatastarElementPatch(res: Response, elements: string, options?: { selector?: string; mode?: string }) {
    res.write(`event: datastar-patch-elements\n`);
    if (options?.selector) res.write(`data: selector ${options.selector}\n`);
    if (options?.mode) res.write(`data: mode ${options.mode}\n`);
    res.write(`data: elements ${elements.replace(/\n/g, '\ndata: ')}\n\n`);
}

// Helper function to broadcast Datastar SSE update to all connected clients
function broadcastGameStateUpdate(gameState: GameState) {
    const message = `event: datastar-patch-signals\ndata: signals ${JSON.stringify({ visibleBoard: gameState.visibleBoard, gameStatus: gameState.gameStatus })}\n\n`;

    // Send update to all connected clients
    connectedClients.forEach((client) => {
        try {
            client.write(message);
        } catch (error) {
            // Client might have disconnected, remove it
            connectedClients.delete(client);
        }
    });
}

// API Routes - SSE Endpoints for Datastar

// GET /api/game - Connect to SSE stream and receive live updates
app.get("/api/game", (req: Request, res: Response) => {
    // Set up SSE headers
    res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
    });
    res.flushHeaders();

    // Send current game state immediately
    const gameState = gameManager.getGame();
    if (gameState) {
        // Send board HTML
        sendDatastarElementPatch(res, renderBoard(gameState.visibleBoard), {
            selector: '#game-board',
            mode: 'inner'
        });

        // Send signals
        sendDatastarSignalUpdate(res, {
            visibleBoard: gameState.visibleBoard,
            gameStatus: gameState.gameStatus,
            message: '🎮 Game loaded!'
        });
    }

    // Add this client to the connected clients set
    connectedClients.add(res);

    // Handle client disconnect
    req.on('close', () => {
        connectedClients.delete(res);
    });

    res.on('error', () => {
        connectedClients.delete(res);
    });
});

// GET /api/game/action - Handle game actions while keeping SSE stream open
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

    // Set up SSE headers - keep stream open
    res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
    });
    res.flushHeaders();

    // Send board HTML update
    sendDatastarElementPatch(res, renderBoard(gameState.visibleBoard), {
        selector: '#game-board',
        mode: 'inner'
    });

    // Determine message based on game status
    let message = '🎮 Playing...';
    if (action === 'new') message = 'New game started!';
    else if (action === 'reset') message = 'Game reset!';
    else if (gameState.gameStatus === 'lost') message = '💥 Game Over!';
    else if (gameState.gameStatus === 'won') message = '🎉 You won!';

    // Send signals update
    sendDatastarSignalUpdate(res, {
        visibleBoard: gameState.visibleBoard,
        gameStatus: gameState.gameStatus,
        message
    });

    // Keep connection open for this client
    connectedClients.add(res);

    req.on('close', () => {
        connectedClients.delete(res);
        res.end();
    });

    res.on('error', () => {
        connectedClients.delete(res);
    });
});

// Serve static files from the SvelteKit build directory
app.use(express.static(join(__dirname, "../frontend/build")));

// Fallback to index.html for SPA
app.use((req: Request, res: Response) => {
    res.sendFile(join(__dirname, "../frontend/build", "index.html"));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});