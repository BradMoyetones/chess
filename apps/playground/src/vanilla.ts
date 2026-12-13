import { bind, createBoard } from '@chess-fw/board'
import { createAnalysis } from '@chess-fw/core'
import { BOARD_THEMES, PIECE_SETS } from './themes'
import './style.css'

const SAMPLE = '1. e4 e5 2. Nf3 Nc6 3. Bb5 { Ruy Lopez } a6 (3... Nf6 4. O-O) 4. Ba4 Nf6 5. O-O *'

const app = document.getElementById('app')!
app.innerHTML = `
  <nav><strong>chess-fw playground</strong><a href="/">React · jugar vs bot</a><a href="/vanilla.html">Vanilla · análisis</a></nav>
  <main>
    <div id="board"></div>
    <aside>
      <div class="row">
        <button data-go="first">⏮</button><button data-go="prev">◀</button><button data-go="next">▶</button><button data-go="last">⏭</button>
        <button id="flip">Girar</button>
      </div>
      <textarea id="pgn" rows="6" style="font:inherit;background:#262421;color:inherit;border-radius:6px;padding:6px"></textarea>
      <button id="load">Cargar PGN</button>
      <div class="status" id="fen"></div>
      <p class="small">Clic derecho y arrastrar dibuja flechas (Shift, Alt, Shift+Alt cambian el color). Las flechas del teclado navegan.</p>
    </aside>
  </main>`

const analysis = createAnalysis({ pgn: SAMPLE })
const board = createBoard(document.getElementById('board')!, { pieceSet: PIECE_SETS[1]!, theme: BOARD_THEMES[3]! })
bind(board, analysis)

const pgn = document.getElementById('pgn') as HTMLTextAreaElement
const fen = document.getElementById('fen')!
analysis.subscribe(s => {
  fen.textContent = s.viewed.fen
  if (document.activeElement !== pgn) pgn.value = analysis.pgn()
})

let orientation: 'white' | 'black' = 'white'
document.getElementById('flip')!.onclick = () => board.set({ orientation: (orientation = orientation === 'white' ? 'black' : 'white') })
document.getElementById('load')!.onclick = () => {
  try {
    analysis.load({ pgn: pgn.value })
  } catch (error) {
    fen.textContent = String(error)
  }
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.onclick = () => analysis.navigate(b.dataset.go as 'first')
document.addEventListener('keydown', e => {
  if (e.target instanceof HTMLTextAreaElement || board.element.contains(e.target as Node)) return
  const go = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'first', ArrowDown: 'last' }[e.key]
  if (go) analysis.navigate(go as 'prev')
})
