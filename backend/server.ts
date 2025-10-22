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

// Middleware
app.use(express.json());

// CORS middleware for development
app.use((req: Request, res: Response, next: NextFunction) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

// Helper function to create simplified API response with only visible board data
function createVisibleBoardResponse(gameState: GameState) {
    return gameState.visibleBoard;
}

// API Routes
app.post("/api/game/new", (req: Request, res: Response) => {
    const { rows = 20, cols = 20, mines = 15 } = req.body;
    const gameState = gameManager.createGame(rows, cols, mines);
    res.json(createVisibleBoardResponse(gameState));
});

app.get("/api/game", (req: Request, res: Response) => {
    let gameState = gameManager.getGame();
    if (!gameState) {
        // Create a default game if none exists
        gameState = gameManager.createGame(20, 20, 15);
    }
    res.json(createVisibleBoardResponse(gameState));
});

app.post("/api/game/reveal", (req: Request, res: Response) => {
    const { row, col } = req.body;
    const gameState = gameManager.reveal(row, col);
    if (!gameState) {
        return res.status(404).json({ error: "No game found. Create a new game first." });
    }
    res.json(createVisibleBoardResponse(gameState));
});

app.post("/api/game/flag", (req: Request, res: Response) => {
    const { row, col } = req.body;
    const gameState = gameManager.toggleFlag(row, col);
    if (!gameState) {
        return res.status(404).json({ error: "No game found. Create a new game first." });
    }
    res.json(createVisibleBoardResponse(gameState));
});

app.post("/api/game/reset", (req: Request, res: Response) => {
    const gameState = gameManager.resetGame();
    if (!gameState) {
        return res.status(404).json({ error: "No game found. Create a new game first." });
    }
    res.json(createVisibleBoardResponse(gameState));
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