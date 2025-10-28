import express from "express";
import type { Request, Response, NextFunction } from "express";
import { join } from "path";
import { fileURLToPath } from "url";
import { MinesweeperGame } from "./game.js";
import type { GameState } from "./game.js";
import { ServerSentEventGenerator } from "@starfederation/datastar-sdk/node";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

const gameManager = new MinesweeperGame();
gameManager.reset(20, 20, 15);

const connectedStreams: Set<(signals: string, html?: string) => void> = new Set();
let countdownTimer: NodeJS.Timeout | null = null;
let countdownValue: number = 0;

const EMOJI_MAP: Record<string, string> = { "0": "⬛", "f": "🚩", "r": "⬜", "m": "💣" };

function getCellEmoji(cell: string): string {
    return EMOJI_MAP[cell] || (cell >= "1" && cell <= "8" ? cell + "️⃣" : "❓");
}

// Helper function to render the board as HTML
function renderBoard(gameState: GameState): string {
    let html = '<div class="board" role="application" aria-label="Minesweeper game board">';
    for (let row = 0; row < gameState.visibleBoard.length; row++) {
        html += '<div class="row">';
        for (let col = 0; col < gameState.visibleBoard[row].length; col++) {
            const cell = gameState.visibleBoard[row][col];
            const classes = ["cell", cell !== "0" && cell !== "f" ? "revealed" : "", cell === "f" ? "flagged" : "", cell === "m" ? "mine" : ""].filter(Boolean).join(" ");
            html += `<button class="${classes}" data-on:click="@get('/api/game/action?action=reveal&row=${row}&col=${col}')" data-on:contextmenu="evt.preventDefault(); @get('/api/game/action?action=flag&row=${row}&col=${col}')" aria-label="Cell"><span>${getCellEmoji(cell)}</span></button>`;
        }
        html += "</div>";
    }
    return html + "</div>";
}

function broadcastGameStateUpdate(gameState: GameState) {
    const signals = JSON.stringify({
        visibleBoard: gameState.visibleBoard,
        gameStatus: gameState.gameStatus,
        gameMessage: "🎮 Updated!",
        countdown: countdownValue,
    });
    connectedStreams.forEach((streamHandler) => {
        try {
            streamHandler(signals, renderBoard(gameState));
        } catch (error) {
            connectedStreams.delete(streamHandler);
        }
    });
}

function startCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownValue = 5;

    countdownTimer = setInterval(() => {
        countdownValue--;
        const gameState = gameManager.getGame();
        if (gameState) {
            broadcastGameStateUpdate(gameState);
        }

        if (countdownValue <= 0) {
            clearInterval(countdownTimer!);
            countdownTimer = null;
            countdownValue = 0;
            const newGame = gameManager.reset();
            broadcastGameStateUpdate(newGame);
        }
    }, 1000);
}

app.use(express.json());
app.use((req: Request, res: Response, next: NextFunction) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
    res.header("Access-Control-Allow-Headers", "Content-Type");
    next();
});

app.get("/api/game", (req: Request, res: Response) => {
    const gameState = gameManager.getGame();
    if (!gameState) return res.status(404).json({ error: "No game found" });
    res.json({
        visibleBoard: gameState.visibleBoard,
        gameStatus: gameState.gameStatus,
        rows: gameState.rows,
        cols: gameState.cols,
        mines: gameState.mines,
    });
});

app.get("/api/game/stream", (req: Request, res: Response) => {
    ServerSentEventGenerator.stream(req, res, (stream) => {
        const gameState = gameManager.getGame();
        if (gameState) {
            stream.patchSignals(JSON.stringify({
                visibleBoard: gameState.visibleBoard,
                gameStatus: gameState.gameStatus,
                gameMessage: "🎮 Game loaded!",
                rows: gameState.rows,
                cols: gameState.cols,
                mines: gameState.mines,
                countdown: countdownValue,
            }));
            stream.patchElements(renderBoard(gameState), { selector: "#board-container", mode: "inner" });
        }

        const streamHandler = (signals: string, html?: string) => {
            stream.patchSignals(signals);
            if (html) stream.patchElements(html, { selector: "#board-container", mode: "inner" });
        };

        connectedStreams.add(streamHandler);
        req.on("close", () => connectedStreams.delete(streamHandler));
        res.on("error", () => connectedStreams.delete(streamHandler));
    }, { keepalive: true });
});

app.get("/api/game/action", (req: Request, res: Response) => {
    const { action, row, col, rows = 20, cols = 20, mines = 15 } = req.query;
    let gameState: GameState | null = null;

    // Prevent any actions during countdown/reset
    if (countdownTimer) {
        return res.status(400).json({ error: "Game is resetting, please wait..." });
    }

    switch (action) {
        case "reveal":
            gameState = gameManager.reveal(parseInt(row as string), parseInt(col as string));
            if (gameState?.gameStatus === 'lost') {
                startCountdown();
            } else if (gameState?.gameStatus === 'won') {
                startCountdown();
            }
            break;
        case "flag":
            gameState = gameManager.toggleFlag(parseInt(row as string), parseInt(col as string));
            break;
        default:
            return res.status(400).json({ error: "Invalid action" });
    }

    if (!gameState) return res.status(404).json({ error: "No game found" });

    const messages: Record<string, string> = {
        reset: "Game reset!",
        lost: "💥 Game Over! Restarting...",
        won: "🎉 You won!",
    };

    res.json({
        visibleBoard: gameState.visibleBoard,
        gameStatus: gameState.gameStatus,
        gameMessage: messages[gameState.gameStatus] || "🎮 Playing...",
        countdown: countdownValue,
    });
    broadcastGameStateUpdate(gameState);
});

app.use(express.static(join(__dirname, "../frontend/build")));
app.use((req: Request, res: Response) => res.sendFile(join(__dirname, "index.html")));

app.listen(PORT, () => console.log(`🎮 Minesweeper running at http://localhost:${PORT}`));
