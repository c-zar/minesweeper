<script lang="ts">
	import { onMount } from 'svelte';

	console.log('🎮 Minesweeper component loaded!');

	// Svelte reactive state
	let visibleBoard = $state<string[][]>([]);
	let gameStatus = $state<'playing' | 'won' | 'lost'>('playing');
	let message = $state('🎮 Loading game...');

	// Reference to the main container for DataStar integration
	let containerEl: HTMLDivElement;

	// Sync Svelte state with DataStar signals
	function syncSignalsWithState() {
		if (!containerEl) return;

		// Update Svelte state from DataStar signals
		const observer = new MutationObserver(() => {
			// DataStar updates the DOM, we read the signals back
			const event = new CustomEvent('svelte-sync', {
				detail: { visibleBoard, gameStatus, message }
			});
			containerEl?.dispatchEvent(event);
		});

		// Listen for signal patches from DataStar
		containerEl.addEventListener('data-on-signal-patch', (evt: any) => {
			if (evt.detail?.signals) {
				const signals = evt.detail.signals;
				if (signals.visibleBoard !== undefined) {
					visibleBoard = signals.visibleBoard;
					console.log('Updated visibleBoard:', visibleBoard);
				}
				if (signals.gameStatus !== undefined) {
					gameStatus = signals.gameStatus;
				}
				if (signals.message !== undefined) {
					message = signals.message;
				}
			}
		});
	}

	// Initialize game on mount
	onMount(() => {
		syncSignalsWithState();

		// Fetch initial game state
		fetch('http://localhost:3000/api/game')
			.then((response) => {
				if (!response.body) return;

				const reader = response.body.getReader();
				const decoder = new TextDecoder();
				let buffer = '';

				const processStream = async () => {
					const { done, value } = await reader.read();
					if (done) return;

					buffer += decoder.decode(value, { stream: true });
					const lines = buffer.split('\n');

					// Keep the last incomplete line in the buffer
					buffer = lines.pop() || '';

					for (const line of lines) {
						if (line.startsWith('data: ')) {
							const data = line.substring(6).trim();
							try {
								// Parse DataStar signal format: "signals {...}"
								if (data.startsWith('signals ')) {
									const jsonStr = data.substring(8).trim();
									const signals = JSON.parse(jsonStr);
									console.log('Parsed signals:', signals);
									if (signals.visibleBoard) visibleBoard = signals.visibleBoard;
									if (signals.gameStatus) gameStatus = signals.gameStatus;
									if (signals.message) message = signals.message;
								}
							} catch (e) {
								console.error('Failed to parse signal:', data, e);
							}
						}
					}

					// Continue reading
					processStream();
				};

				processStream();
			})
			.catch((err) => console.error('Failed to fetch game:', err));
	});

	// Handle cell click
	function handleCellClick(row: number, col: number) {
		fetch(`http://localhost:3000/api/game/action?action=reveal&row=${row}&col=${col}`).catch(
			(err) => console.error('Action failed:', err)
		);
	}

	// Handle cell right-click (flag)
	function handleCellContextMenu(event: MouseEvent, row: number, col: number) {
		event.preventDefault();
		fetch(`http://localhost:3000/api/game/action?action=flag&row=${row}&col=${col}`).catch((err) =>
			console.error('Action failed:', err)
		);
	}

	// Handle new game
	function handleNewGame() {
		fetch('http://localhost:3000/api/game/action?action=new').catch((err) =>
			console.error('Action failed:', err)
		);
	}

	// Handle reset
	function handleReset() {
		fetch('http://localhost:3000/api/game/action?action=reset').catch((err) =>
			console.error('Action failed:', err)
		);
	}

	// Get emoji for cell display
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
				return cell >= '1' && cell <= '8' ? cell + '️⃣' : '❓';
		}
	}

	// Get status display text
	function getStatusDisplay(): string {
		switch (gameStatus) {
			case 'won':
				return '🎉 Won!';
			case 'lost':
				return '💥 Lost!';
			default:
				return '🎮 Playing';
		}
	}

	// Check if cell is revealed
	function isCellRevealed(cell: string): boolean {
		return cell !== '0' && cell !== 'f';
	}
</script>

<div class="minesweeper" bind:this={containerEl}>
	<div class="header">
		<h1>💣 Minesweeper</h1>

		<!-- Status area -->
		<div class="status-area">
			<div class="message">{message}</div>
			<div class="game-status">
				Status: <span>{getStatusDisplay()}</span>
			</div>
		</div>

		<!-- Controls -->
		<div class="controls">
			<button class="btn btn-primary" onclick={handleNewGame}> 🆕 New Game </button>
			<button class="btn btn-secondary" onclick={handleReset}> 🔄 Reset </button>
		</div>
	</div>

	<!-- Game Board - rendered from Svelte state -->
	<div class="board-container">
		{#if visibleBoard && visibleBoard.length > 0}
			<div class="board" role="application" aria-label="Minesweeper game board">
				{#each visibleBoard as rowArr, row}
					<div class="row">
						{#each rowArr as cell, col}
							<button
								class="cell"
								class:revealed={isCellRevealed(cell)}
								class:flagged={cell === 'f'}
								class:mine={cell === 'm'}
								onclick={() => handleCellClick(row, col)}
								oncontextmenu={(e) => handleCellContextMenu(e, row, col)}
								aria-label={`Cell at row ${row + 1}, column ${col + 1}`}
								title="Cell"
							>
								<span>{getCellEmoji(cell)}</span>
							</button>
						{/each}
					</div>
				{/each}
			</div>
		{:else}
			<div class="loading">🎮 Loading game board...</div>
		{/if}
	</div>

	<!-- Instructions -->
	<div class="instructions">
		<p>🖱️ Left click to reveal • Right click to flag • 🎯 Find all mines!</p>
	</div>
</div>

<style>
	.minesweeper {
		max-width: 800px;
		margin: 0 auto;
		padding: 20px;
		font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border-radius: 15px;
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
	}

	.header {
		text-align: center;
		margin-bottom: 30px;
	}

	.header h1 {
		margin: 0 0 15px 0;
		font-size: 2.8em;
		color: white;
		text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
	}

	.status-area {
		background: rgba(255, 255, 255, 0.95);
		padding: 15px;
		border-radius: 10px;
		margin-bottom: 15px;
		min-height: 50px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 8px;
	}

	.message {
		font-size: 1.3em;
		font-weight: bold;
		color: #333;
		min-height: 1.5em;
	}

	.game-status {
		font-size: 1em;
		color: #666;
	}

	.controls {
		display: flex;
		justify-content: center;
		gap: 15px;
		flex-wrap: wrap;
	}

	.btn {
		padding: 12px 20px;
		border: none;
		border-radius: 8px;
		cursor: pointer;
		font-size: 1em;
		font-weight: bold;
		transition: all 0.3s ease;
		box-shadow: 0 4px 6px rgba(0, 0, 0, 0.2);
	}

	.btn:hover:not(:disabled) {
		transform: translateY(-2px);
		box-shadow: 0 6px 12px rgba(0, 0, 0, 0.3);
	}

	.btn:active:not(:disabled) {
		transform: translateY(0);
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-primary {
		background: #4caf50;
		color: white;
	}

	.btn-primary:hover:not(:disabled) {
		background: #45a049;
	}

	.btn-secondary {
		background: #2196f3;
		color: white;
	}

	.btn-secondary:hover:not(:disabled) {
		background: #1976d2;
	}

	.board-container {
		display: flex;
		justify-content: center;
		margin: 20px 0;
	}

	.loading {
		font-size: 1.2em;
		color: rgba(255, 255, 255, 0.9);
		text-align: center;
		padding: 40px 20px;
	}

	.board {
		display: inline-block;
		border: 4px solid #333;
		border-radius: 10px;
		background: #555;
		padding: 8px;
		box-shadow: 0 8px 16px rgba(0, 0, 0, 0.4);
	}

	.row {
		display: flex;
	}

	.cell {
		width: 45px;
		height: 45px;
		border: 2px outset #bbb;
		background: linear-gradient(145deg, #ddd, #ccc);
		cursor: pointer;
		font-size: 1.3em;
		display: flex;
		align-items: center;
		justify-content: center;
		user-select: none;
		transition: all 0.15s;
		padding: 0;
	}

	.cell:hover:not(.revealed) {
		background: linear-gradient(145deg, #eee, #ddd);
		transform: scale(1.05);
	}

	.cell:active {
		border-style: inset;
	}

	:global(.cell.revealed) {
		border: 1px solid #999;
		background: #f0f0f0;
		cursor: default;
		color: #333;
	}

	:global(.cell.revealed:hover) {
		background: #f0f0f0;
	}

	:global(.cell.flagged) {
		background: #ffeb3b;
		color: #ff6b6b;
	}

	:global(.cell.mine) {
		background: #ff6b6b;
		animation: explode 0.3s ease-out;
	}

	@keyframes explode {
		0% {
			transform: scale(1) rotate(0deg);
		}
		50% {
			transform: scale(1.2) rotate(5deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	.instructions {
		text-align: center;
		margin-top: 20px;
		font-size: 1em;
		color: rgba(255, 255, 255, 0.9);
		background: rgba(0, 0, 0, 0.2);
		padding: 12px;
		border-radius: 8px;
	}

	@media (max-width: 480px) {
		.minesweeper {
			padding: 15px;
		}

		.header h1 {
			font-size: 2em;
		}

		.cell {
			width: 35px;
			height: 35px;
			font-size: 1em;
		}

		.controls {
			flex-direction: column;
		}

		.btn {
			width: 100%;
		}
	}
</style>
