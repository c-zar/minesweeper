<script>
	// Game configuration
	const ROWS = 20;
	const COLS = 20;
	const MINES = 15;

	// Game state using 2D array of numbers
	// -1 = mine, 0-8 = number of adjacent mines
	let gameBoard = $state(createEmptyBoard());
	let visibleBoard = $state(createVisibleBoard());
	let gameStatus = $state('playing'); // 'playing', 'won', 'lost'
	let flaggedCells = $state(new Set());
	let firstClick = $state(true);

	function createEmptyBoard() {
		return Array(ROWS)
			.fill()
			.map(() => Array(COLS).fill(0));
	}

	function createVisibleBoard() {
		return Array(ROWS)
			.fill()
			.map(() => Array(COLS).fill('hidden'));
	}

	function placeMines(excludeRow, excludeCol) {
		const mines = new Set();

		while (mines.size < MINES) {
			const row = Math.floor(Math.random() * ROWS);
			const col = Math.floor(Math.random() * COLS);

			// Don't place mine on first clicked cell
			if (row === excludeRow && col === excludeCol) continue;

			mines.add(`${row},${col}`);
		}

		// Reset board
		gameBoard = createEmptyBoard();

		// Place mines
		mines.forEach((pos) => {
			const [row, col] = pos.split(',').map(Number);
			gameBoard[row][col] = -1;
		});

		// Calculate numbers
		for (let row = 0; row < ROWS; row++) {
			for (let col = 0; col < COLS; col++) {
				if (gameBoard[row][col] !== -1) {
					gameBoard[row][col] = countAdjacentMines(row, col);
				}
			}
		}
	}

	function countAdjacentMines(row, col) {
		let count = 0;
		for (let r = row - 1; r <= row + 1; r++) {
			for (let c = col - 1; c <= col + 1; c++) {
				if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
					if (gameBoard[r][c] === -1) count++;
				}
			}
		}
		return count;
	}

	function reveal(row, col) {
		if (gameStatus !== 'playing') return;
		if (visibleBoard[row][col] === 'revealed') return;
		if (flaggedCells.has(`${row},${col}`)) return;

		// Handle first click
		if (firstClick) {
			placeMines(row, col);
			firstClick = false;
		}

		// Hit a mine
		if (gameBoard[row][col] === -1) {
			gameStatus = 'lost';
			// Reveal all mines
			for (let r = 0; r < ROWS; r++) {
				for (let c = 0; c < COLS; c++) {
					if (gameBoard[r][c] === -1) {
						visibleBoard[r][c] = 'revealed';
					}
				}
			}
			return;
		}

		// Reveal cell
		visibleBoard[row][col] = 'revealed';

		// If it's a 0, reveal adjacent cells
		if (gameBoard[row][col] === 0) {
			for (let r = row - 1; r <= row + 1; r++) {
				for (let c = col - 1; c <= col + 1; c++) {
					if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
						if (visibleBoard[r][c] === 'hidden') {
							reveal(r, c);
						}
					}
				}
			}
		}

		// Check win condition
		checkWin();
	}

	function toggleFlag(row, col) {
		if (gameStatus !== 'playing') return;
		if (visibleBoard[row][col] === 'revealed') return;

		const key = `${row},${col}`;
		const newFlaggedCells = new Set(flaggedCells);
		if (newFlaggedCells.has(key)) {
			newFlaggedCells.delete(key);
		} else {
			newFlaggedCells.add(key);
		}
		flaggedCells = newFlaggedCells;
	}

	function checkWin() {
		let hiddenCount = 0;
		for (let row = 0; row < ROWS; row++) {
			for (let col = 0; col < COLS; col++) {
				if (visibleBoard[row][col] === 'hidden') {
					hiddenCount++;
				}
			}
		}
		if (hiddenCount === MINES) {
			gameStatus = 'won';
		}
	}

	function resetGame() {
		gameBoard = createEmptyBoard();
		visibleBoard = createVisibleBoard();
		gameStatus = 'playing';
		flaggedCells = new Set();
		firstClick = true;
	}

	function getCellEmoji(row, col) {
		const key = `${row},${col}`;

		if (flaggedCells.has(key)) {
			return '🚩';
		}

		if (visibleBoard[row][col] === 'hidden') {
			return '⬜';
		}

		if (gameBoard[row][col] === -1) {
			return '💣';
		}

		if (gameBoard[row][col] === 0) {
			return '⬛';
		}

		// Numbers 1-8
		const numberEmojis = ['⬛', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'];
		return numberEmojis[gameBoard[row][col]];
	}

	function handleCellClick(row, col, event) {
		// Left click to reveal
		reveal(row, col);
	}

	function handleRightClick(row, col, event) {
		event.preventDefault();
		toggleFlag(row, col);
	}
</script>

<div class="minesweeper">
	<div class="header">
		<h1>💣 Minesweeper</h1>
		<div class="game-info">
			<div class="status">
				{#if gameStatus === 'playing'}
					🎮 Playing
				{:else if gameStatus === 'won'}
					🎉 You Won!
				{:else}
					💥 Game Over
				{/if}
			</div>
			<div class="mines-count">
				💣 {MINES - flaggedCells.size} left
			</div>
			<button onclick={resetGame} class="reset-btn"> 🔄 New Game </button>
		</div>
	</div>

	<div
		class="board"
		role="application"
		aria-label="Minesweeper game board"
		oncontextmenu={(e) => e.preventDefault()}
	>
		{#each Array(ROWS) as _, row (row)}
			<div class="row">
				{#each Array(COLS) as _, col (col)}
					<button
						class="cell"
						class:revealed={visibleBoard[row][col] === 'revealed'}
						class:mine={visibleBoard[row][col] === 'revealed' && gameBoard[row][col] === -1}
						onclick={(e) => handleCellClick(row, col, e)}
						oncontextmenu={(e) => handleRightClick(row, col, e)}
					>
						{getCellEmoji(row, col)}
					</button>
				{/each}
			</div>
		{/each}
	</div>

	<div class="instructions">
		<p>🖱️ Left click to reveal • Right click to flag • 🎯 Find all mines!</p>
	</div>
</div>

<style>
	.minesweeper {
		max-width: 600px;
		margin: 0 auto;
		padding: 20px;
		font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
	}

	.header {
		text-align: center;
		margin-bottom: 20px;
	}

	.header h1 {
		margin: 0 0 10px 0;
		font-size: 2.5em;
	}

	.game-info {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 20px;
		flex-wrap: wrap;
		margin-bottom: 10px;
	}

	.status,
	.mines-count {
		font-size: 1.2em;
		font-weight: bold;
		padding: 5px 10px;
		background: #f0f0f0;
		border-radius: 5px;
	}

	.reset-btn {
		background: #4caf50;
		color: white;
		border: none;
		padding: 10px 15px;
		border-radius: 5px;
		cursor: pointer;
		font-size: 1em;
		font-weight: bold;
		transition: background 0.3s;
	}

	.reset-btn:hover {
		background: #45a049;
	}

	.board {
		display: inline-block;
		border: 3px solid #333;
		border-radius: 10px;
		background: #ddd;
		padding: 10px;
		margin: 0 auto;
	}

	.row {
		display: flex;
	}

	.cell {
		width: 40px;
		height: 40px;
		border: 2px outset #bbb;
		background: #ccc;
		cursor: pointer;
		font-size: 1.2em;
		display: flex;
		align-items: center;
		justify-content: center;
		user-select: none;
		transition: all 0.1s;
	}

	.cell:hover {
		background: #ddd;
	}

	.cell:active {
		border-style: inset;
	}

	.cell.revealed {
		border: 1px solid #999;
		background: #f0f0f0;
		cursor: default;
	}

	.cell.revealed:hover {
		background: #f0f0f0;
	}

	.cell.mine {
		background: #ff6b6b;
		animation: explode 0.3s ease-out;
	}

	@keyframes explode {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.2);
		}
		100% {
			transform: scale(1);
		}
	}

	.instructions {
		text-align: center;
		margin-top: 20px;
		font-size: 0.9em;
		color: #666;
	}

	@media (max-width: 480px) {
		.minesweeper {
			padding: 10px;
		}

		.cell {
			width: 30px;
			height: 30px;
			font-size: 1em;
		}

		.game-info {
			flex-direction: column;
			gap: 10px;
		}
	}
</style>
