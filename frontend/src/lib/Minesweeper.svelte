<script lang="ts">
	let visibleBoard: string[][] = $state([]);
	let loading = $state(true);
	let error = $state(null);

	const API_BASE = 'http://localhost:3000/api';

	$effect(() => {
		fetchGameState();
	});

	async function apiCall(endpoint: string, method = 'GET', body: any = null) {
		try {
			const response = await fetch(`${API_BASE}${endpoint}`, {
				method,
				headers: { 'Content-Type': 'application/json' },
				body: body ? JSON.stringify(body) : null
			});
			if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
			return await response.json();
		} catch (err: any) {
			error = err.message;
			throw err;
		}
	}

	function updateVisibleBoard(response: string[][]) {
		visibleBoard = response;
	}

	async function fetchGameState() {
		loading = true;
		error = null;
		try {
			const response = await apiCall('/game', 'GET');
			updateVisibleBoard(response);
		} catch (err: any) {
			visibleBoard = [];
		} finally {
			loading = false;
		}
	}

	async function newGame() {
		loading = true;
		error = null;
		try {
			const response = await apiCall('/game/new', 'POST', {
				rows: 20,
				cols: 20,
				mines: 15
			});
			updateVisibleBoard(response);
		} catch (err) {
			console.error(err);
		} finally {
			loading = false;
		}
	}

	async function reveal(row: number, col: number) {
		if (!visibleBoard) return;
		try {
			const response = await apiCall('/game/reveal', 'POST', { row, col });
			updateVisibleBoard(response);
		} catch (err) {
			console.error(err);
		}
	}

	async function toggleFlag(row: number, col: number) {
		if (!visibleBoard) return;
		try {
			const response = await apiCall('/game/flag', 'POST', { row, col });
			updateVisibleBoard(response);
		} catch (err) {
			console.error(err);
		}
	}

	function getCellDisplay(row: number, col: number) {
		if (!visibleBoard || visibleBoard.length === 0) return '⬜';
		const cellValue = visibleBoard[row]![col];
		switch (cellValue) {
			case '0':
				return '⬜';
			case 'f':
				return '🚩';
			case 'r':
				return '⬛';
			case 'm':
				return '💣';
			case '1':
				return '1️⃣';
			case '2':
				return '2️⃣';
			case '3':
				return '3️⃣';
			case '4':
				return '4️⃣';
			case '5':
				return '5️⃣';
			case '6':
				return '6️⃣';
			case '7':
				return '7️⃣';
			case '8':
				return '8️⃣';
			default:
				return '❓';
		}
	}

	function handleCellClick(row: number, col: number) {
		reveal(row, col);
	}

	function handleRightClick(row: number, col: number, event: MouseEvent) {
		event.preventDefault();
		toggleFlag(row, col);
	}
</script>

<div class="minesweeper">
	<div class="header">
		<h1>💣 Minesweeper</h1>
		{#if error}
			<div class="error">
				❌ Error: {error}
				<button onclick={newGame} class="retry-btn">🔄 Retry</button>
			</div>
		{:else if loading}
			<div class="loading">🎮 Loading...</div>
		{:else if visibleBoard && visibleBoard.length > 0}
			<div class="game-info">
				<button onclick={newGame} class="new-game-btn"> 🆕 New Game </button>
			</div>
		{:else}
			<div class="no-game">
				<p>🎯 No game in progress</p>
				<button onclick={newGame} class="new-game-btn"> 🆕 Start New Game </button>
			</div>
		{/if}
	</div>
</div>

{#if visibleBoard && visibleBoard.length > 0 && !loading && !error}
	<div
		class="board"
		role="application"
		aria-label="Minesweeper game board"
		oncontextmenu={(e) => e.preventDefault()}
	>
		{#each visibleBoard as rowArr, row (row)}
			<div class="row">
				{#each rowArr as cell, col (`${row}-${col}`)}
					<button
						class="cell"
						class:revealed={visibleBoard[row]![col] !== '0' && visibleBoard[row]![col] !== 'f'}
						class:flagged={visibleBoard[row]![col] === 'f'}
						class:mine={visibleBoard[row]![col] === 'm'}
						aria-label="Cell at row {row + 1}, column {col + 1}"
						onclick={() => handleCellClick(row, col)}
						oncontextmenu={(e) => handleRightClick(row, col, e)}
					>
						{getCellDisplay(row, col)}
					</button>
				{/each}
			</div>
		{/each}
	</div>
	<div class="instructions">
		<p>🖱️ Left click to reveal • Right click to flag • 🎯 Find all mines!</p>
	</div>
{/if}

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

	.new-game-btn {
		background: #2196f3;
		color: white;
		border: none;
		padding: 10px 15px;
		border-radius: 5px;
		cursor: pointer;
		font-size: 1em;
		font-weight: bold;
		transition: background 0.3s;
	}

	.new-game-btn:hover {
		background: #1976d2;
	}

	.no-game {
		text-align: center;
		padding: 20px;
		background: #f5f5f5;
		border-radius: 10px;
		margin-bottom: 10px;
	}

	.no-game p {
		margin: 0 0 15px 0;
		font-size: 1.2em;
		color: #666;
	}

	.new-game-btn {
		background: #2196f3;
		color: white;
		border: none;
		padding: 10px 15px;
		border-radius: 5px;
		cursor: pointer;
		font-size: 1em;
		font-weight: bold;
		transition: background 0.3s;
	}

	.new-game-btn:hover {
		background: #1976d2;
	}

	.no-game {
		text-align: center;
		padding: 20px;
		background: #f5f5f5;
		border-radius: 10px;
		margin-bottom: 10px;
	}

	.no-game p {
		margin: 0 0 15px 0;
		font-size: 1.2em;
		color: #666;
	}

	.loading {
		font-size: 1.2em;
		color: #666;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 10px;
		border-radius: 5px;
		margin-bottom: 10px;
	}

	.retry-btn {
		margin-left: 10px;
		background: #f44336;
		color: white;
		border: none;
		padding: 5px 10px;
		border-radius: 3px;
		cursor: pointer;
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

	.cell.flagged {
		background: #ffeb3b;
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
