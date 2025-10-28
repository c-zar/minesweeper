export interface GameState {
    id: string;
    board: number[][]; // -1 = mine, 0-8 = adjacent mine count
    visibleBoard: string[][]; // '0'=hidden, 'f'=flagged, 'r'=revealed empty, '1'-'8'=revealed numbers, 'm'=revealed mine
    gameStatus: 'playing' | 'won' | 'lost';
    flaggedCells: Set<string>;
    firstClick: boolean;
    rows: number;
    cols: number;
    mines: number;
}

export class MinesweeperGame {
    private currentGame: GameState | null = null;

    createGame(rows: number = 20, cols: number = 20, mines: number = 15): GameState {
        const id = 'shared-game';
        const gameState: GameState = {
            id,
            board: this.createEmptyBoard(rows, cols),
            visibleBoard: this.createVisibleBoard(rows, cols),
            gameStatus: 'playing',
            flaggedCells: new Set(),
            firstClick: true,
            rows,
            cols,
            mines
        };

        this.currentGame = gameState;
        return gameState;
    }

    getGame(): GameState | null {
        return this.currentGame;
    }

    private createEmptyBoard(rows: number, cols: number): number[][] {
        return Array(rows)
            .fill(null)
            .map(() => Array(cols).fill(0));
    }

    private createVisibleBoard(rows: number, cols: number): string[][] {
        return Array(rows)
            .fill(null)
            .map(() => Array(cols).fill('0'));
    }

    private placeMines(gameState: GameState, excludeRow: number, excludeCol: number): void {
        const mines = new Set<string>();
        const { rows, cols, mines: mineCount } = gameState;

        while (mines.size < mineCount) {
            const row = Math.floor(Math.random() * rows);
            const col = Math.floor(Math.random() * cols);

            // Don't place mine on first clicked cell
            if (row === excludeRow && col === excludeCol) continue;

            mines.add(`${row},${col}`);
        }

        // Reset board
        gameState.board = this.createEmptyBoard(rows, cols);

        // Place mines
        mines.forEach((pos) => {
            const [row, col] = pos.split(',').map(Number);
            if (
                typeof row === 'number' && !isNaN(row) &&
                typeof col === 'number' && !isNaN(col) &&
                row >= 0 && row < rows &&
                col >= 0 && col < cols
            ) {
                gameState.board[row]![col] = -1;
            }
        });

        // Calculate numbers
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                if (gameState.board[row]![col] !== -1) {
                    gameState.board[row]![col] = this.countAdjacentMines(gameState, row, col);
                }
            }
        }
    }

    private countAdjacentMines(gameState: GameState, row: number, col: number): number {
        let count = 0;
        const { rows, cols, board } = gameState;

        for (let r = row - 1; r <= row + 1; r++) {
            for (let c = col - 1; c <= col + 1; c++) {
                if (r >= 0 && r < rows && c >= 0 && c < cols) {
                    if (board[r]![c] === -1) count++;
                }
            }
        }
        return count;
    }

    reveal(row: number, col: number): GameState | null {
        const gameState = this.currentGame;
        if (!gameState) return null;

        if (gameState.gameStatus !== 'playing') return gameState;
        if (row < 0 || row >= gameState.rows || col < 0 || col >= gameState.cols) return gameState;
        if (gameState.visibleBoard[row]![col] !== '0' && gameState.visibleBoard[row]![col] !== 'f') return gameState;
        if (gameState.flaggedCells.has(`${row},${col}`)) return gameState;

        // Handle first click
        if (gameState.firstClick) {
            this.placeMines(gameState, row, col);
            gameState.firstClick = false;
        }

        // Hit a mine
        if (gameState.board[row]![col] === -1) {
            gameState.gameStatus = 'lost';
            // Reveal all mines
            for (let r = 0; r < gameState.rows; r++) {
                for (let c = 0; c < gameState.cols; c++) {
                    if (gameState.board[r]![c] === -1) {
                        gameState.visibleBoard[r]![c] = 'm';
                    }
                }
            }
            return gameState;
        }

        // Reveal cell
        const cellValue = gameState.board[row]![col];
        if (cellValue === 0) {
            gameState.visibleBoard[row]![col] = 'r';
            this.revealAdjacent(gameState, row, col);
        } else if (cellValue) {
            gameState.visibleBoard[row]![col] = cellValue.toString();
        }

        // Check win condition
        this.checkWin(gameState);
        return gameState;
    }

    private revealAdjacent(gameState: GameState, row: number, col: number): void {
        const { rows, cols } = gameState;

        for (let r = row - 1; r <= row + 1; r++) {
            for (let c = col - 1; c <= col + 1; c++) {
                if (r >= 0 && r < rows && c >= 0 && c < cols) {
                    if (gameState.visibleBoard[r]![c] === '0' &&
                        !gameState.flaggedCells.has(`${r},${c}`)) {
                        this.reveal(r, c);
                    }
                }
            }
        }
    }

    toggleFlag(row: number, col: number): GameState | null {
        const gameState = this.currentGame;
        if (!gameState) return null;

        if (gameState.gameStatus !== 'playing') return gameState;
        if (row < 0 || row >= gameState.rows || col < 0 || col >= gameState.cols) return gameState;
        const currentCell = gameState.visibleBoard[row]?.[col];
        if (currentCell !== '0' && currentCell !== 'f') return gameState;

        const key = `${row},${col}`;
        if (gameState.flaggedCells.has(key)) {
            gameState.flaggedCells.delete(key);
            gameState.visibleBoard[row]![col] = '0';
        } else {
            gameState.flaggedCells.add(key);
            gameState.visibleBoard[row]![col] = 'f';
        }

        return gameState;
    }

    private checkWin(gameState: GameState): void {
        let hiddenCount = 0;
        const { rows, cols } = gameState;

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const cellValue = gameState.visibleBoard[row]?.[col];
                if (cellValue === '0' || cellValue === 'f') {
                    hiddenCount++;
                }
            }
        }

        if (hiddenCount === gameState.mines) {
            gameState.gameStatus = 'won';
        }
    }

    reset(rows?: number, cols?: number, mines?: number): GameState {
        const prevGame = this.currentGame;

        // Use previous settings if not provided
        const r = rows ?? prevGame?.rows ?? 20;
        const c = cols ?? prevGame?.cols ?? 20;
        const m = mines ?? prevGame?.mines ?? 15;

        const gameState: GameState = {
            id: 'shared-game',
            board: this.createEmptyBoard(r, c),
            visibleBoard: this.createVisibleBoard(r, c),
            gameStatus: 'playing',
            flaggedCells: new Set(),
            firstClick: true,
            rows: r,
            cols: c,
            mines: m
        };

        this.currentGame = gameState;
        return gameState;
    }
}