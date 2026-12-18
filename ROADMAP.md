# Roadmap: Chess Framework v4 + sitio de ajedrez propio

> Fecha: 2026-12-12. Reemplaza a `PLAN.md` (que asumía SvelteKit + better-auth propio en Express).
> Decisiones ya tomadas por Brad: **React se queda**, **se elimina `apps/chess-web`**, el sitio es **Next.js**, el login es **Crater ID** y la UI usa el registro shadcn **`@crater`**.

---

## 0. Resumen ejecutivo

1. **El problema de rendimiento no fue React, fue la forma en que el core entrega los datos.**
   - `getBoardSnapshot()` arma un árbol nuevo de objetos en cada llamada: 64 casillas nuevas y 4 pasadas de generación de jugadas de chess.js.
   - No existe `subscribe`/`getSnapshot` estable, y el reloj hace `setState` cada 100 ms en la raíz de la página.
   - Resultado: el tablero entero se re-renderiza 10 veces por segundo, y cada jugada dispara entre 3 y 5 snapshots completos.
   - Svelte no podía arreglar eso, porque el problema venía del framework y no de la librería de UI.
2. **El framework v4 se separa en capas**, como lo hace la industria (Lichess: `chessops` reglas, `chessground` tablero, controladores por pantalla):
   - `core`: reglas, estado y modos. Puro, corre en Node y en el navegador.
   - `board`: tablero vanilla imperativo en DOM/SVG.
   - `react`: un adaptador delgado.
   - `engine`: cliente UCI para Stockfish.
   Cualquier entorno que ejecute JS usa `core` + `board` directo; React solo agrega un adaptador de unas 100 líneas.
3. **Backend: no se hace una API REST aparte.**
   - Next.js cubre las páginas, el CRUD (route handlers + server actions) y el login con Crater ID, igual que Koma.
   - Un servicio aparte, `apps/realtime` (Node + `ws`), maneja solo las partidas en vivo: valida las jugadas en el servidor con el mismo `core`, lleva los relojes y la reconexión.
4. **Licencias: el framework es MIT, así que no puede depender de `chessops` ni de `chessground` (ambos GPL-3.0).**
   - Su código se usa como guía: comportamiento, algoritmos, casos borde y fórmulas.
   - La implementación es propia: otra estructura y otros nombres, nunca una traducción línea por línea.
   - Las piezas y sonidos actuales parecen ser de chess.com y se reemplazan (ver §2.8 y §8).

---

## 1. Diagnóstico del estado actual

### 1.1 `@chess-fw/core` (v3.0.0, publicado en npm)

- **Qué es:** un envoltorio mutable sobre `chess.js` 1.4. Tiene un `EventBus` tipado con unos 35 eventos, un árbol de jugadas (`GameTree`/`MoveNode`) y un `HeadlessBoard` que arma el snapshot. Solo soporta ajedrez estándar 8×8, fijo en el código.
- **Lo que vale la pena conservar (como concepto):**
  - el mapa tipado de eventos con `on()` que devuelve la función para desuscribirse;
  - el árbol con `children[0]` como línea principal;
  - la unión discriminada `MoveResult`;
  - los flags de `MoveData` (captura, enroque, jaque, promoción);
  - las reglas de premove;
  - el modelo de anotaciones;
  - el parseo UCI.
- **Bugs que el rediseño elimina** (detalle completo en el análisis de esta sesión):

| # | Bug | Causa raíz |
|---|-----|------------|
| 1 | Un listener que lanza un error hace que una jugada válida se reporte como ilegal | Los eventos se emiten dentro del `try` de `attemptMove` |
| 2 | La triple repetición falla tras undo o navegación | `chess.load(fen)` borra el historial de chess.js |
| 3 | `PROMOTION_REQUIRED` se dispara en jugadas ilegales (e7→a8) | No se valida la legalidad antes |
| 4 | `MOVE_UNDONE` envía la jugada equivocada | |
| 5 | Después de `resign`/`setResult` se siguen aceptando jugadas | |
| 5b | `undo` nunca limpia el resultado | |
| 6 | `loadPgn` se rompe con el header `[FEN]`, y `getPgn` no incluye headers, resultado ni variantes | |
| 7 | El material capturado sale mal con un FEN no inicial (puzzles, editor) | Se calcula contra el material inicial |
| 8 | `isMainLine()` solo mira al padre | |
| 8b | Los IDs de nodo se reusan tras `reset` | |
| 9 | Los premoves se ejecutan en *cualquier* `BOARD_UPDATED`, incluso undo o `loadFen` | |
| 10 | `PuzzleValidator`: cuenta mal las jugadas, admite una sola solución y no acepta UCI (el formato de Lichess) | |
| 11 | `StockfishAdapter`: dos `evaluate` a la vez se resuelven con el mismo `bestmove`; no hay cola ni timeout | |
| 11b | `StockfishAdapter`: importa `child_process` en el bundle del navegador | |
| 12 | `package.json` sin `exports`: `require` recibe ESM; `noImplicitAny: false` | |

- **Tests:** hay 100 tests, pero ningún perft, y nada cubre enroque, captura al paso, ahogado ni repetición.

### 1.2 `apps/chess-test` (React 19 + Vite, la app que funciona)

**Funciona hoy:**
- partida contra bot (10 personalidades, Stockfish local o en el servidor);
- online por código de sala;
- premoves y flechas con clic derecho (incluida la "L" del caballo);
- navegación del historial y material capturado;
- efectos de fin de partida y sonidos.

**Lógica que vive en la app y debería estar en el framework:**
- **relojes:** el del bot ignora el incremento y el timeout se detecta en el cliente;
- **material:** está calculado 3 veces;
- **fin de partida:** el cálculo de efectos (rey ganador y perdedor) está duplicado;
- **turno vivo vs turno visto:** se calcula con `fen.split(' ')[1]` en unos 4 lugares;
- **bucle del bot**;
- **takeback:** hace `children.splice` directo sobre el árbol;
- **sonidos:** se eligen comparando el SAN como texto;
- **controladores:** `BotBoardController` y `OnlineBoardController` son copias en un 95 %.

**Rendimiento** (orden de impacto):
1. Los relojes están en `useState` de la página (100 ms), así que cada tick re-renderiza `Board`, los dos `GameHistoryPanel`, `PGNNavigation`, los `PlayerInfoBar` y recalcula el material.
2. Un mirror en zustand (`syncFromController`) compara por longitud de arrays, así que un premove que reemplaza a otro queda viejo en pantalla.
3. Se usa `forceUpdate` en paneles, se muta el controlador durante el render y el hover del drag usa `setState`.

**Para portar (solo ideas de UI):**
- los IDs estables de piezas (`useChessPieces`), para que deslicen en vez de remontarse;
- el drag con refs sin re-render (`Board.tsx:106-201`);
- las flechas SVG en L;
- las capas de resaltado;
- el catálogo de bots (`data/bots.ts`);
- la UX de pistas en 2 pasos.

### 1.3 `apps/server` (Express 5 + Socket.IO + better-auth + SQLite)

- **Lo bueno:** valida las jugadas en el servidor con `core`, tiene un `ClockService` autoritativo, persistencia estilo Lichess (UCI + centisegundos), ELO, perfiles, amigos, lobby y matchmaking.
- **Huecos de seguridad que NO se portan:**
  - `game_over` confía en el `winner` que manda el cliente, así que cualquiera se declara ganador y la partida se guarda como rated;
  - se aceptan sockets sin sesión, y quien conozca `roomId` + `userId` toma el asiento ("reconexión");
  - el rating del matchmaking lo envía el cliente;
  - `accept_rematch` y `decline_rematch` no verifican quién responde;
  - todo el estado vive en memoria con `setTimeout` (una sola instancia), y el binario de Stockfish no existe en `apps/server/bin`.

### 1.4 Otros

- **`packages/contracts`:** solo interfaces TS, sin validación en runtime; depende de `db` (arrastra los tipos de drizzle al cliente).
- **`packages/db`:** el esquema Drizzle de SQLite está bien diseñado (game, user_profile, friendship) y se porta a Postgres.
- **`apps/cli-demo`:** TUI de consola sobre `core`, la prueba de que funciona en Node. `stockfish-demo.ts` está roto (importa `Container`, que no existe).
- **Tooling:**
  - CI instala pnpm 9, pero `packageManager` dice 11.17;
  - el script `generate-exports` apunta a un archivo que no existe;
  - `vercel.json` es una config SPA para chess-test.

---

## 2. Arquitectura objetivo

```
chess/
├── apps/
│   ├── web/          Next.js 16 (App Router) · Better Auth + Crater ID · @crater UI
│   │                 páginas, route handlers (REST), server actions, Postgres vía Drizzle
│   ├── realtime/     Node 24 + ws · partidas en vivo, autoritativo, usa @chess-fw/core
│   └── cli-demo/     ejemplo Node del framework (se actualiza a v4)
└── packages/
    ├── core/         @chess-fw/core    MIT · reglas, estado inmutable, árbol, PGN, reloj, modos
    ├── board/        @chess-fw/board   MIT · tablero vanilla DOM/SVG imperativo (sin framework)
    ├── react/        @chess-fw/react   MIT · useGame(selector), <Board/>, <Clock/>
    ├── engine/       @chess-fw/engine  MIT · cliente UCI con transportes worker / node
    ├── contracts/    privado · mensajes web↔realtime con zod (validados en runtime)
    └── db/           privado · esquema Drizzle (Postgres)
```

**Por qué esta separación:** es el patrón "core + adaptadores" de TanStack Table/Form y de Lichess.
- `core` no sabe que existe el DOM.
- `board` no sabe de reglas: recibe `dests` (destinos legales) y devuelve intenciones de jugada.
- `react` solo conecta ambos sin poner datos rápidos en el estado de React.
- Svelte, Preact o vanilla usan `core` + `board` directo. El contrato de store sirve tal cual en Svelte, porque `subscribe` llama al listener de inmediato.

### 2.1 `@chess-fw/core` v4: diseño

**Principio 1. Estado inmutable + contrato de store estándar.**

```ts
const game = createGame({ variant: 'standard', fen?, pgn?, clock?: { initial: 180_000, increment: 2_000 } })

game.subscribe(listener)   // → unsubscribe. El contrato de useSyncExternalStore y de Svelte.
game.getSnapshot()         // misma referencia mientras nada cambie (versionado)
game.on('move', e => …)    // efectos puntuales: sonido, animación, socket
game.play({ from: 'e2', to: 'e4', promotion? })  // → MoveResult (unión discriminada)
game.navigate(path)        // ver una jugada anterior SIN cambiar la posición viva
```

**Principio 2. Snapshot enriquecido con structural sharing.** Cada campo conserva su referencia si no cambió, así que React y `memo` re-renderizan solo lo que cambió:

```ts
interface GameSnapshot {
  version: number
  variant: Variant
  geometry: { files: number; ranks: number }        // 8×8 hoy, preparado para N×M
  live: PositionView      // posición de la partida
  viewed: PositionView    // posición que se está mirando (=== live si no se navega)
  path: string            // ruta del nodo visto (estilo Lichess: ids de 2 chars concatenados)
  tree: TreeNode          // árbol inmutable: variantes, comentarios, NAGs, [%clk], [%eval]
  status: { kind: 'idle' | 'playing' } | { kind: 'ended'; result: '1-0'|'0-1'|'1/2-1/2'; termination: Termination }
  clock: ClockState | null
}
interface PositionView {
  fen: string; turn: Color; pieces: ReadonlyMap<Square, Piece>
  dests: ReadonlyMap<Square, readonly Square[]>   // lo que el tablero necesita para mover
  check: Square | null                            // casilla del rey en jaque
  lastMove: { from: Square; to: Square } | null
  material: { white: number; black: number; captured: Record<Color, PieceRole[]> }  // contra la posición inicial real
  san: string | null; ply: number
}
```

**Principio 3. El reloj no hace ticks.** `ClockState = { white: ms, black: ms, running: Color | null, since: number }`.
- La UI calcula lo que muestra con `performance.now()` en un `requestAnimationFrame` y escribe `textContent` por ref.
- El store solo cambia cuando hay una jugada, una pausa o un timeout.
- El timeout lo resuelve `core` con un único temporizador interno; en `realtime` lo decide el servidor.

**Principio 4. Los eventos traen datos "listos para usar".**
```ts
game.on('move', ({ move, sound }) => …)
// sound: 'move' | 'capture' | 'castle' | 'check' | 'promote' | 'end' | 'illegal'
```
El framework decide *qué* sonido toca. La app decide *qué archivo* suena (Howler, `<audio>` o nada en Node). Así se resuelve el problema de la v1 sin perder la riqueza de datos.

**Principio 5. Los modos son controladores sobre el mismo `Game`**, no flags dentro del motor:

| Modo | API | Notas |
|------|-----|-------|
| Jugar (local / vs bot / online) | `createPlay(game, { white, black, premoves, takebacks })` | `white`/`black`: `'local' \| 'engine' \| 'remote'`. Premoves solo sobre la posición viva. El takeback es una operación, no un `splice` |
| Análisis | `createAnalysis(game)` | mover ambos colores, crear y promover variantes, comentarios, NAGs, flechas `[%cal]` |
| Puzzle | `createPuzzle({ fen, moves })` | formato Lichess (UCI; la 1.ª jugada es del rival); acepta cualquier mate como alternativa; no deja una jugada equivocada en el tablero |
| Editor | `createEditor({ fen })` | poner y quitar piezas, enroques, turno, validar FEN |
| Revisión | `createReview(game, evals)` | precisión con la fórmula de Lichess (win% desde centipawns), errores e imprecisiones |

**Principio 6. Las reglas quedan detrás de una interfaz interna.**
- En v4 se usa `chess.js` (BSD-2, compatible con MIT) solo como "FEN + jugada → FEN + legales", sin su historial. La repetición la calcula `core` con las claves de posición a lo largo del `path` (arregla el bug #2).
- Los tipos de chess.js **dejan de exportarse**.
- Si después se quieren 960 o variantes, se cambia el motor interno sin romper la API.
- Tests: **perft** (posiciones estándar de chessprogramming.org) como red de seguridad.

**Principio 7. Packaging.** `exports` por subpath (`@chess-fw/core`, `@chess-fw/core/pgn`), solo ESM, `strict: true`, `sideEffects: false` y cero APIs de navegador o de Node (verificado en CI con un test sin DOM).

### 2.2 `@chess-fw/board` (vanilla)

Sigue el diseño de chessground: imperativo, con diff de DOM propio, piezas reutilizadas, transforms de CSS y animación con rAF. El código es propio, porque chessground es GPL.

```ts
const board = createBoard(el, { geometry, orientation, pieceUrl: p => `/pieces/${p.color}${p.role}.svg`, onMove })
board.set({ pieces, dests, lastMove, check, shapes, premove, viewOnly })   // diff interno, sin re-render externo
board.destroy()
```

Trae de chess-test: los IDs estables de piezas, el drag por refs, las flechas en L y las capas de resaltado. Los temas de tablero, piezas y sonido no van fijos en el código: son datos (ver §2.8).

### 2.3 `@chess-fw/react`

```tsx
const game = useGame(() => createGame(…))                 // crea una vez, destroy al desmontar
const turn = useGameState(game, s => s.viewed.turn)       // useSyncExternalStoreWithSelector
<Board game={game} />    // monta createBoard en un ref; se suscribe por dentro y llama board.set()
<Clock game={game} color="white" />   // rAF + ref, cero renders por segundo
```

**Criterio de aceptación** (medido con React Profiler):
- **0 renders** de la página o el tablero por tick de reloj;
- **1 actualización de tablero por jugada**;
- la lista de jugadas solo agrega el nodo nuevo.

### 2.4 `@chess-fw/engine`

- Cliente UCI con cola de comandos, handshake `isready`, `stop`, timeout y rechazo si el motor muere. Arregla el bug #11.
- MultiPV sin efectos colaterales y eval normalizada a "positivo = blancas".
- Transportes inyectables por subpath:
  - `@chess-fw/engine/worker` para el navegador;
  - `@chess-fw/engine/node` (`child_process`), que nunca entra al bundle web.
- **No incluye Stockfish**: la app pasa la URL del worker.

### 2.5 Backend

| Pieza | Decisión | Motivo |
|-------|----------|--------|
| Páginas + CRUD | Next.js 16: route handlers + server actions | Es el patrón de Koma; un solo deploy; el login ya vive ahí. **No hay API REST aparte** |
| API pública (opcional) | `app/api/v1/*` en el mismo Next | Exportar PGN o perfiles si algún día se necesita |
| Partidas en vivo | `apps/realtime`: Node + `ws`, con un actor en memoria por partida | Next no acepta WebSocket nativo. `ws` es liviano; los mensajes se validan con zod (`contracts`) en la frontera |
| Auth del socket | Next emite un **ticket JWT de 60 s** (`sub` = id de usuario, firmado con `REALTIME_SECRET`) y el socket lo manda al conectar | No se comparten cookies entre dominios; el socket **rechaza** las conexiones sin ticket |
| Escalar | Una instancia. Redis pub/sub solo si algún día hay más de una | El VPS se paga: la opción económica primero |
| DB | Postgres en el servidor compartido `crater-id-postgres`, base `chess` con rol propio, Drizzle | Igual que Koma |
| Motor | Stockfish **en el navegador** (`stockfish` lite single-thread, ~1.7 MB, sin COOP/COEP) para el bot, las pistas, el análisis y la revisión | Cero CPU del VPS |
| Deploy | Coolify en el VPS: `web` + `realtime` en Docker (Node 24 alpine, standalone) | Igual que Koma |

**Protocolo realtime** (reemplaza los eventos actuales):
- **Cliente → servidor:** `move {uci, clientMoveTime}`, `resign`, `draw.offer` / `draw.accept` / `draw.decline`, `abort`, `rematch.offer` / `rematch.accept`, `ping`.
- **Servidor → cliente:** eventos **versionados** (`v`) para que al reconectar el cliente pida "desde v=N" y se reponga.
- **El resultado lo decide solo el servidor:** jaque mate, ahogado, repetición, 50 jugadas, material insuficiente, timeout, abandono, rendición, acuerdo, aborto.
- **Compensación de lag** con el modelo `LagTracker` de scalachess (MIT; se puede portar):
  - `comp = min(lag, quota)`;
  - `quotaGain = min(1 s, est·2/5 + 150 ms)`, cuota inicial = 3×gain, máximo = 7×gain.
- **Abort:** si alguien no hace su primera jugada en 30 s, la partida se aborta. Hoy el reloj arranca con la jugada de blancas y nunca aborta.

### 2.6 Usuarios (Crater ID)

Copiar el patrón de Koma tal cual:
- **Librería:** Better Auth 1.7 con `genericOAuth`, con `providerId: "crater-id"`, discovery, `openid email profile`, PKCE, `authentication: "basic"` y `overrideUserInfo`.
- **Archivos a copiar desde `koma/src`:** `features/auth/{auth,auth-client,session,safe-next,sign-out-button,auth-form}.ts(x)`, `app/api/auth/[...all]/route.ts`, `db/auth-schema.ts` y la revisión de cookie en `proxy.ts`.
- **Variables de entorno:** `AUTH_COOKIE_PREFIX=chess` (obligatoria en local), `CRATER_ID_ISSUER`, `CRATER_ID_CLIENT_ID`, `CRATER_ID_CLIENT_SECRET`, `BETTER_AUTH_SECRET`.
- **Registro del cliente:** en la consola de Crater ID (Clientes OAuth → Nuevo cliente), first-party (`skip_consent`), con redirect `<sitio>/api/auth/callback/crater-id`.
- **Handle de usuario:** Crater ID **no** da username, así que `user_profile.username` (ya existe en el esquema) es el handle del jugador y se elige en el primer ingreso.
- **Datos propios de la app:** se cuelgan de `user.id` (local), no del `sub`.

### 2.7 UI

- Next 16 + Tailwind 4 + shadcn `base-nova` con `"registries": { "@crater": "https://id.cratercore.com/r/{name}.json" }`.
- `pnpm dlx shadcn add @crater/style @crater/button …`, instalando **solo los componentes que se usen**.
- Mona Sans con `next/font/local`, como en `crater-id/packages/ui/src/lib/fonts.ts`.
- Gráficas (historial de rating) con evilcharts.
- El diseño es propio sobre `@crater`. **No se imita el look ni los assets de chess.com.**

### 2.8 Temas: tableros, piezas y sonidos

**Regla:** ningún asset vive dentro de los paquetes del framework.
- El framework define el **contrato** del tema (datos serializables en JSON).
- El sitio trae los **packs**: un `manifest.json` por pack con sus archivos en `public/themes/…`.
- Agregar un tema es agregar una carpeta y un manifest; no se toca código.
- La preferencia de cada jugador es un id que se guarda en la base de datos.

```ts
// @chess-fw/board: contrato de temas
type BoardTheme = {
  id: string; name: string; author?: string; license: string
  surface:
    | { kind: 'colors'; light: string; dark: string }          // pintado con CSS
    | { kind: 'image'; src: string; geometry: Geometry }       // tablero completo: svg | png | jpg | webp
    | { kind: 'tiles'; light: string; dark: string }           // textura por casilla: sirve para cualquier N×M
  overlays?: Partial<{ lastMove; selected; dest; check; premove; arrow; coordsLight; coordsDark }>  // colores CSS
}

type PieceSet = {
  id: string; name: string; author: string; license: string; attribution?: string
  url: string            // plantilla: '/themes/pieces/rhosgfx/{color}{role}.svg' (svg | png | webp)
  roles: string[]        // qué piezas cubre; los roles son strings, no una unión fija → sirve para variantes
  fallback?: string      // set a usar para los roles que no cubre
}

type SoundPack = {
  id: string; name: string; license: string
  files: Partial<Record<SoundHint, string>>   // SoundHint = lo que emite core en game.on('move')
}
```

**Cómo escala:**
- **Tablero:** `colors` y `tiles` sirven para cualquier geometría. `image` declara su geometría; si no coincide con la del juego, el tablero usa los colores de `overlays` o del tema por defecto, sin romperse.
- **Overlays y coordenadas:** siempre son variables CSS, así que se pueden cambiar sin re-render.
- **Piezas:** como la URL es una plantilla y los roles son strings, una variante con piezas nuevas (p. ej. un arzobispo) solo necesita un set que declare ese rol.
- **Resolución:** el tablero solo resuelve `{color}{role}`. Precargar y cachear las imágenes le corresponde a la app.
- **Accesibilidad:** el set de piezas y el tema del tablero no cambian los `aria-label` de las casillas.

**Packs iniciales** (Brad los eligió viendo la galería el 2026-12-12):
- **Rhos contorno** (`rhosgfx-outline`, CC0) como **set por defecto**, y **Rhos madera contorno** (`rhosgfx-wood-outline`, CC0). Los dos vienen del pack de RhosGFX en SVG.
- **Tableros:** los 3 de rhosgfx (azul, café, verde) como `image`, más temas de colores CSS propios.
- Los demás sets permisivos (§8) se descartaron por gusto. El contrato los admite si algún día se agregan.
- **Sonidos:** un pack CC0 (Kenney / Freesound CC0) o grabaciones propias.

---

## 3. Fases

Cada fase termina con todo verde (`pnpm build && pnpm test`) y un commit por paso. Se avanza a la siguiente fase solo cuando Brad la revisa.

### Fase 0: Limpieza (½ día)
1. Copiar los sprites de banderas (`chess-web/static/assets/images/utils/flags{16,32}.png` + CSS) si se quieren para `user_profile.country`.
2. Borrar `apps/chess-web`; luego `pnpm install` y commit del `pnpm-lock.yaml` (si no, CI falla por `--frozen-lockfile`).
3. Borrar `PLAN.md` (este documento lo reemplaza) y el script roto `generate-exports`.
4. Alinear pnpm en CI con `packageManager` (11.17) y Node 24.

### Fase 1: `@chess-fw/core` v4 (el corazón)
1. Store base: `subscribe`/`getSnapshot` versionado + `on()` para efectos, con errores de listeners aislados (bug #1).
2. Posición inmutable sobre la interfaz de reglas, con chess.js por dentro, más tests perft.
3. Árbol inmutable con paths, variantes, comentarios y NAGs; `navigate` separado de la posición viva.
4. PGN completo: headers, FEN, variantes, comentarios, `[%clk]`, `[%eval]`, `[%cal]/[%csl]`, ida y vuelta (round-trip) en los tests.
5. `Clock` sin ticks, con incremento, timeout y estado serializable.
6. Resultado y terminación en el core: repetición por claves de posición, 50 jugadas, material insuficiente, rendición, tablas, timeout, aborto.
7. Controladores: `createPlay` (premoves solo en la posición viva, takeback), `createAnalysis`, `createPuzzle`, `createEditor`.
8. Packaging: `exports`, ESM, `strict`, un test "sin DOM" en Node.
9. Actualizar `apps/cli-demo` a v4 (la prueba de Node).
10. Publicar `4.0.0-alpha` con un changeset (major: cambia toda la API).

**Gate:** perft ok, los 12 bugs de §1.1 con su test de regresión, y `getSnapshot()` devuelve la misma referencia mientras nada cambie.

### Fase 2: `@chess-fw/board` + `@chess-fw/react`
1. Tablero vanilla con piezas de ID estable, animación, drag, clic-clic, premoves, flechas y círculos (incluida la L), promoción, coordenadas, orientación, N×M en la geometría y el contrato de temas de §2.8 (`colors`, `image` y `tiles`, y piezas por plantilla).
2. Accesibilidad: navegación con teclado, `aria-label` por casilla y `prefers-reduced-motion`.
3. Adaptador React: `useGame`, `useGameState(selector)`, `<Board>`, `<Clock>`.
4. Una página de ejemplo vanilla (HTML) que demuestra el agnosticismo sin React.

**Gate:** el Profiler cumple los criterios de §2.3.

### Fase 3: `@chess-fw/engine` + sitio Next (modos locales)
1. Cliente UCI con transportes worker/node y tests con un motor falso.
2. Crear `apps/web` (Next 16), con Postgres local, Drizzle (el esquema SQLite de `packages/db` en `main` portado a Postgres, en un `packages/db` nuevo) y Better Auth + Crater ID según §2.6.
3. Elegir handle en el primer ingreso.
3b. Packs de temas de §2.8 en `public/themes` (los 2 sets de Rhos, los tableros y los sonidos), un selector en ajustes con vista previa y la preferencia guardada por usuario.
4. Páginas:
   - jugar contra el bot (catálogo de `chess-test/src/data/bots.ts`, niveles con `Skill Level`/`UCI_Elo`);
   - análisis con barra de eval y flechas de mejor jugada;
   - editor;
   - importar y exportar PGN/FEN.
5. Puzzles:
   - importar un **subconjunto** de la base de Lichess (CC0, más de 6 millones de filas): por ejemplo, los ~100k más populares, para cuidar el disco del VPS;
   - rating de puzzles del jugador.

### Fase 4: Partidas en vivo · **hecha (2026-12-13)**
Commits 4c6653e → 639b234. Probada con una partida real Brad vs Claude (mate en 80 jugadas, ratings guardados).

Decidido con Brad (2026-12-13): `ws` con protocolo propio; cada jugada se guarda mientras se juega (la partida sobrevive a un reinicio o despliegue de `realtime`); ritmos de la rejilla de chess.com (1+0, 3+0, 3+2, 5+0, 10+0, 15+10, 30+0) con o sin rating; en esta fase se juega **retando por enlace** («Jugar con un amigo»), el emparejamiento automático es de la Fase 5. Ticket de entrada firmado con `node:crypto` (sin dependencias). Glicko‑2 propio desde el paper. Sonidos que faltan (notificación y poco tiempo) por el mismo método que el pack de madera.

Orden: 4.1 contracts + ticket · 4.2 actor, jugadas, reloj y finales con tests de dos clientes simulados · 4.3 lag, aborto, reconexión por versión, espectadores · 4.4 tablas `game` y `rating`, Glicko‑2, guardado por jugada y al final · 4.5 web: reto por enlace, `/game/[id]`, sonidos · 4.6 prueba real: dos ventanas de prueba con dos cuentas, Brad en una y Claude en la otra, hasta un mate.

1. `contracts` reescrito con zod; quitar la dependencia de `db`.
2. `apps/realtime`: ticket JWT, actor por partida, validación de jugadas con `core`, reloj autoritativo con compensación de lag, rendición/tablas/aborto/revancha, reconexión con eventos versionados y espectadores.
3. Persistir al terminar, en una transacción: partida (UCI + relojes + ratings antes y después) y nuevos ratings.
4. Ratings con **Glicko-2** (paquete `glicko2` MIT o un port de scalachess; parámetros de Lichess: tau 0.75, RD de 45 a 500, provisional si RD ≥ 110), por categoría de tiempo (`base + 40·incremento`).
5. Página de partida online en Next con el mismo `<Board>` y un controlador `createPlay` con jugador `'remote'`.

**Gate:** ningún mensaje del cliente puede cambiar un resultado ni un rating; hay tests de integración de 2 clientes simulados.

### Fase 5: Social y lobby · **hecha (2026-12-13)**
Commits 1255634 (colas de emparejamiento: oleadas cada 1 s, ventana ±100 que se abre 50 cada 2 s hasta ±600 y cualquiera a los 20 s; rating de la base; nunca con bloqueados), 64f18e5 (`/u/[handle]` con ratings, récord e historial; `/leaderboard`; seguir y bloquear), 3d8802d (revisión con precisión estilo lichess, Stockfish en el navegador). `apps/chess-test` retirada. Quedan para más adelante: gráfica del historial de rating (evilcharts), quién está en línea, retar a un amigo desde su perfil y el aumento de la desviación por inactividad (Glicko).

1. Seeks y pools de emparejamiento rápido (oleadas periódicas; el rango de rating se amplía con la espera). El rating sale de la base de datos, nunca del cliente.
2. Perfil público, historial de partidas, leaderboard por categoría y amigos (incluido bloquear).
3. Revisión de partida: precisión por jugada y por partida (fórmula de Lichess, reimplementada desde la matemática porque lila es AGPL), calculada en el navegador.
4. Retirar `apps/chess-test` y `apps/server` cuando `web` + `realtime` los cubran.

### Fase 6: Publicar el framework · **hecha (2026-12-13)**
Decidido con Brad: se mantiene `@chess-fw/*` (`@chess` está ocupado en npm) y el sitio va en **chess.cratercore.com**. Commits 3e6879c (los cuatro paquetes fijos con changesets; READMEs al día), fdbf121 (docs en `/docs` con ejemplos vanilla, React, Svelte y Node), 004d824 (imágenes de `web` y `realtime`, `compose.prod.yaml` para Coolify con realtime en `/ws`, migraciones al arrancar, workflow de deploy con prueba de humo). PR #9 a #13 mergeados a `main`; no quedan ramas viejas.

1. Sitio de docs con ejemplos vanilla, React, Svelte y Node. **Hecho.**
2. `@chess-fw/core|board|react|engine` **4.0.1** en npm, publicados por el workflow Release con trusted publishing y provenance (SLSA). `core` 4.0.0 quedó colgado validando en npm, por eso los cuatro saltaron a 4.0.1 (mismo código). Cada versión nueva: changeset + entrada en `content/changelog/` → merge → PR «version packages» → merge → publica sola. **Hecho.**
3. Despliegue de `web` + `realtime` en Coolify (app Compose `chess`, realtime en `/ws`), base `chess` con su rol en crater-id-postgres, cliente OAuth «Chess» en id.cratercore.com, 97 118 puzzles cargados y deploy automático tras el CI de `main`. **Hecho.**

### Fase 7: Identidad, social y chat en vivo · **en curso (desde 2026-12-13)**
Propuesta maquetada aprobada por Brad (artifact «Propuesta Chess Fase 7»). Lo visto en chess.com y lichess: submenús de la barra lateral, perfil con tarjetas por ritmo, historial con miniaturas y filtros, chat a la izquierda con atajos. Absorbe los cuatro pendientes de la Fase 5.

Decidido con Brad (2026-12-13):
- **Nombre de usuario:** se puede cambiar completo, **hasta 3 veces**; las mayúsculas se cambian libres y no cuentan. Los nombres viejos quedan reservados para la misma persona y `/u/<viejo>` redirige al actual. Se compara siempre sin distinguir mayúsculas.
- **Nombre real** de Crater ID: visible por defecto en el perfil y las partidas (es la única forma de registrarse); se puede ocultar en Privacidad.
- **Chat:** por defecto escribe cualquiera; opciones: solo amigos o nadie. Sin chat de espectadores: la pestaña Espectadores solo lista quién mira.
- **Notificaciones** solo en la web, sin correo.
- **País** propuesto con `CF-IPCountry` al crear el perfil; se cambia o se oculta. Banderas con world-flags-sprite (MIT).
- **Invitados** (como chess.com): jugar en línea sin registrarse, con el plugin `anonymous` de Better Auth. Solo partidas sin rating, sin chat libre (solo las frases rápidas), sin seguir ni notificaciones; nombre `Invitado-XXXX`. Al crear la cuenta con Crater ID, sus partidas pasan a la cuenta nueva.

1. **7.1 Identidad:** handle con mayúsculas y cambios contados · `UserAvatar` en todas partes (foto propia → Crater ID → inicial) · nombre de Crater ID visible · subir foto con recorte (react-easy-crop), guardada en Postgres y no en S3 para no sumar RAM al VPS · país y bandera · bio · Ajustes en pestañas (`DetailTabs`) con Perfil, Tablero, Jugar, Análisis, Privacidad y la tarjeta de Crater ID.
2. **7.2 Navegación:** `navigation-menu` en la cabecera de vidrio (Jugar, Entrenar, Comunidad, Framework) · submenús en la barra lateral · acordeón en el celular · menú del avatar · lugar para la campana. **Hecha:** la barra lateral es el `Sidebar` de shadcn con `collapsible="icon"`, se contrae a íconos y lo recuerda con la cookie `sidebar_state` (Brad, 2026-12-13). Comunidad tiene solo Clasificación hasta la 7.4 y «Mis partidas» llega con la 7.3.
3. **7.3 Perfil e historial:** cabecera nueva · pestañas Resumen, Partidas, Estadísticas (gráfica del rating con evilcharts) y Amigos · historial con miniaturas, filtros y búsqueda por rival. **Hecha:** `puzzle_attempt.rating_after` (migración 0007) guarda la curva de puzzles desde ahora; los intentos anteriores no la tienen. «Mis partidas» (Jugar) pasa por `/me/games`. Sin «precisión» en la lista: no se guarda la de la revisión. Retar y el punto de conectado llegan con la 7.4.
4. **7.4 Social y notificaciones:** amigos = se siguen los dos · tabla `notification`, campana y `/notifications` · canal personal en `realtime` (presencia, avisos, retos entrantes) · quién está en línea · retar desde el perfil y desde Amigos · pestaña Amigos en Jugar. **Hecha:** migración 0008 (`notification`, `game.invited_id` con estado `declined`, `user_profile.last_seen_at`). El sitio crea el aviso y lo publica con `pg_notify('chess_inbox')`; `realtime` lo escucha con LISTEN (conexión propia) y lo reenvía al canal `inbox`, que vive en el layout raíz (navegar no lo corta). La presencia solo la ven los amigos, con 5 s de gracia para recargas. «Quién te puede retar» (Privacidad) y qué avisos se ven (pestaña Notificaciones) van en `preferences`. Comunidad: Amigos, Clasificación y Buscar personas (`/friends`). El arreglo de las casillas del tablero (`checkerboard`) ya salió en npm.
5. **7.5 Chat de partida:** mensaje `chat` en `contracts` y tabla `game_chat` · columna izquierda con el registro de eventos · Frimousse y frases rápidas · privacidad, silenciar y bloquear · versión móvil. **Hecha (en producción 2026-12-15):** migración 0009 (`game_chat` y `report`). El chat va solo entre los dos jugadores, se guarda por partida y admite 5 mensajes cada 10 s; se cierra si hay un bloqueo o si alguno lo limita en Privacidad («Quién te escribe en partida»). La columna izquierda aparece desde 1700 px; por debajo, el chat es una pestaña del panel. El registro (se unió, se desconectó con la cuenta atrás para volver, tablas, revancha y resultado) vive en el navegador: al recargar solo quedan el inicio y el final. Emojis con Frimousse y los datos de Emojibase en español, servidos desde `/emojibase`. Los reportes se guardan, pero aún no hay pantalla para revisarlos. `created_at` de la partida pasa a ser su inicio al aceptar un reto.
   **Móvil UI (hecha, en producción 2026-12-15):** barra fija bajo el tablero que cambia con el estado de la partida, piezas propias que se agarran fuera de turno (`grabColor`, `onIllegal`; `@chess-fw/*` 4.1.0 en npm).

Cierre de la fase, propuesto el 2026-12-15 (sección «Cierre» del artifact). Lo encontrado por Brad y por la revisión de producción va antes de Invitados:

6. **7.6 Arreglos y editor:**
   - **Coronación:** `drawPromotion()` (`packages/board/src/board.ts`) pone el fondo oscuro de la capa y nunca lo quita. Al elegir pieza o al cancelar sale antes, así que el tablero queda oscuro. Arreglo con test.
   - **401 en cada página sin sesión:** `InboxProvider` pide `/api/realtime/ticket` siempre (`inbox.tsx`). Sin sesión no se pide.
   - **Páginas de error:** `not-found.tsx`, `error.tsx` y `global-error.tsx` en español, con la cabecera y la barra lateral. Hoy sale la 404 de Next en inglés.
   - **Enlaces del pie:** 24 px de alto mínimo (hoy miden 19).
   - **Editor:** como Lichess. Arrastrar desde reservas encima y debajo del tablero; si la casilla tiene pieza, se reemplaza. Arrastrar en el tablero con cualquier herramienta y soltar fuera para quitar. Tocar una pieza de la reserva la deja elegida para ponerla casilla por casilla (tocar la misma pieza la quita). Clic derecho quita. Lista de al paso y enlace `/editor?fen=` con copiar.
   - **`@chess-fw/board` 4.2.0:** `onDropOff(from)` y `dragNew(piece, event)` con `onDrop({ piece, to })`, con tests. `createEditor` de `core` suma el al paso.
7. **7.7 Compartir y exportar:**
   - **Relojes:** migración 0010 con columna `clocks` (tiempo tras cada jugada) desde ahora; las partidas viejas salen sin `[%clk]`.
   - **PGN completo:** las cabeceras de Lichess (Event, Site, Date, UTCDate, UTCTime, White, Black, Result, WhiteElo, BlackElo, Rating Diff, TimeControl, Termination, Variant, GameId, ECO, Opening) y `[%clk]` por jugada. ECO y Opening salen de la lista CC0 de Lichess, que también da el nombre de la apertura en el análisis.
   - **Descarga:** `/game/[id]/pgn` (`application/x-chess-pgn`, `?clocks=0`).
   - **Botón Compartir** en partida terminada, análisis y bots, con pestañas Enlace, PGN, Imagen y FEN; en el teléfono abre la hoja de compartir del sistema. Las partidas contra bots arman su PGN en el navegador.
   - **Exportar desde el perfil:** todas las partidas con los filtros puestos (`/u/[handle]/games.pgn`, por partes). El GIF queda para después.
8. **7.8 Revisión de partida** (pedida por Brad el 2026-12-15): cada jugada con su categoría, como chess.com.
   - **Categorías:** Teoría, Forzada, Mejor, Excelente, Buena, Imprecisión, Error, Error grave, Genial, Brillante y Oportunidad perdida.
   - **Cortes:** los que publica chess.com sobre la pérdida de % de victoria frente a la mejor jugada: 2, 5, 10 y 20 puntos. Error grave pasa de 15 (Lichess) a 20.
   - **Genial:** fue la mejor y la segunda línea pierde 10 puntos o más. No cuenta si ya ganabas de sobra, si quedas perdiendo, si salías de un jaque o si tomas una pieza suelta.
   - **Brillante:** Mejor o Excelente que deja a merced una pieza que no es peón, sin quedar peor y sin ganar ya de sobra. Coronar no cuenta.
   - **Oportunidad perdida:** el rival falló, la mejor respuesta dejaba ganando (70 % o más) y la jugada lo devuelve (10 puntos o más).
   - **Teoría:** la posición está en la lista de aperturas de la 7.7.
   - **Motor:** MultiPV 2 a profundidad 14 (meta: menos de 40 s para 40 jugadas; si no, 12).
   - **core:** `attackers(fen, square, color)` sobre chess.js.
   - **Código:** clasificación propia en `features/review/classify.ts`, con tests de casos conocidos. WintrChess (GPL-3) y chess.com (cerrado) solo como referencia de reglas.
   - **Explicación:** por plantillas (mejor jugada, línea, amenaza), con íconos propios en la casilla y en la lista.
   - **Fuera:** «Tricky» y guardar la revisión en la base.
9. **7.9 Tus datos y tu cuenta:**
   - **Pestaña Cuenta en Ajustes** con dos descargas: `/me/export/games.pgn` y `/me/export/data.json` (perfil, nombres anteriores, foto, ajustes, ratings, puzzles, amigos, bloqueos, avisos, mensajes propios y reportes hechos).
   - **Zona de peligro:** eliminar la cuenta de Chess, no la de Crater ID. Se pide escribir el nombre; no se puede con una partida en curso, y los retos abiertos se cancelan.
   - **Qué pasa al eliminar:** el cascade de `user` borra todo; las partidas quedan con el jugador en `null`, que se muestra como «Cuenta eliminada».
10. **7.10 Logo y SEO** (arquitectura de Koma):
   - **Logo:** el tablero de cuatro, un 2×2 girado con dos casillas encendidas (la versión 3 de la propuesta, elegida por Brad; no la «C de casillas»). Un solo dibujo y `scripts/icons.ts` (`icon.svg` sensible al tema, apple-icon, 192/512, maskable, monocromo), más `manifest.ts`.
   - **Metadatos:** `features/seo/metadata.ts` arma título, descripción propia, `canonical`, `openGraph` completo y `twitter` en cada página. La partida se titula «Bradfield vs camila_r · 1-0».
   - **Imagen para compartir:** `features/seo/og.tsx` (molde 1200×630 con Mona Sans estática y tablero), con un `opengraph-image.tsx` por ruta. El perfil (foto, bandera y ratings) y la partida (posición final, jugadores y resultado) tienen la suya; la partida sigue en `noindex`.
   - **Posición suelta:** `app/og/position/route.tsx` dibuja `?fen` para el análisis y el editor. La pestaña Imagen de Compartir sigue con su canvas de la 7.7 (el tablero solo, con el tema de quien comparte).
   - **JSON-LD:** WebSite y Organization, ProfilePage con Person, documentación.
   - **Rastreo:** `robots.ts` y `sitemap.ts`. Hay que comprobar que el `robots.txt` gestionado de Cloudflare deje pasar el nuestro.
   - **Validación:** tests de metadatos, un script que recorre el sitemap y comprueba cada `og:image` (200, png, 1200×630), y en producción Rich Results, Sharing Debugger, Post Inspector y enlaces reales.
11. **7.11 Invitados:**
   - **Sesión:** plugin `anonymous` de Better Auth al tocar «Jugar como invitado», «Crear reto como invitado» o «Aceptar como invitado». `user.is_anonymous` (migración 0011), nombre `Invitado-XXXX`, sin perfil ni `/u/`. Los nombres que empiezan por «invitado» quedan reservados.
   - **Qué puede:** cola y retos por enlace sin rating (el servidor fuerza `rated: false`), revancha, compartir y PGN. **No:** rating, retar desde un perfil, seguir, avisos, Ajustes de perfil, intentos de puzzles.
   - **Chat:** con un invitado en la partida, solo frases rápidas para los dos (decidido por Brad); las frases viven en `contracts` y `realtime` rechaza el resto.
   - **Traspaso:** `onLinkAccount` → `moveGuest` mueve asientos, retos, chat y reportes en una transacción, salvo la partida contra la misma cuenta. Los invitados sin cuenta se quedan, sin limpieza (decidido por Brad).
   - **Una partida a la vez** (para todos): la cola devuelve a la partida en juego, una sola búsqueda por persona, retos y revancha bloqueados con una en juego (dentro del mismo UPDATE al aceptar). «Partida en juego» en la barra lateral y una franja en el teléfono para volver.
   - **Sala:** `realtime` suelta de memoria la partida terminada cuando ya nadie la mira; la siguiente visita la carga de la base con los dueños al día.
12. **7.12 Cierre:**
   - **RD por inactividad (hecho):** `currentDeviation` en `@chess/contracts` suma σ² por cada periodo sin jugar (0,21436 por día, como lichess) al leer el rating: perfil, clasificación, imagen del perfil, carga de la partida y cálculo al terminar. Con RD 45–60 se vuelve provisional a los cinco o seis meses. Sin migración.
   - **Revisión a 360, 768 y 1440 en claro y oscuro (hecha):** público, Ajustes, Amigos, avisos, perfil, partida en juego y terminada (cuenta e invitado). Arreglado: el reloj de una terminada recargada seguía corriendo hasta 0, los botones de la portada no cabían a 360, la etiqueta «Invitado» se cortaba, el `Switch` se aplastaba y la franja «Partida en juego» se cortaba.
   - **Prueba real con dos cuentas y un invitado, y enlaces en WhatsApp, X y Discord:** las confirma Brad en producción.
   - **Changeset y novedades:** nada nuevo; la 7.12 no toca paquetes publicados y la 4.2.0 ya salió con su entrada.

Decidido con Brad (2026-12-15, sección «Decidido» del artifact): logo el tablero de cuatro (versión 3); la cuenta se elimina al momento (sin días de gracia); el nombre de una cuenta eliminada queda libre; aperturas con la lista CC0 de Lichess (eco.json se descartó: mezcla fuentes y nombres interpolados, licencia de origen poco clara); la revisión de partida entra como 7.8.

### Más adelante (fuera de este roadmap)
- **Benchmarks del framework** (Brad, 2026-12-12): medir cuánto aguanta, con jugadas/s, análisis de posiciones/s, PGN grandes (parse y write), árboles con miles de variantes, memoria de las cachés y renders por jugada en React. Después, reescribir la lógica donde haga falta. El candidato principal es `rules.ts`: hoy crea una instancia de chess.js por cada posición, así que la salida es un generador de jugadas propio, verificado con el mismo perft.
- Chess960 y otras variantes: se cambia el motor de reglas interno, la API no cambia.
- Tableros que no son 8×8 con reglas propias.
- Anti-trampas con Stockfish en el servidor.
- Torneos.

---

## 4. Qué pasa con cada pieza actual

| Pieza | Destino |
|-------|---------|
| `apps/chess-web`, `apps/chess-test`, `apps/server`, `apps/cli-demo` | Borradas en la Fase 0 (Brad: empezar desde cero). Siguen en `main`/GitHub para consultar las ideas de §1.2 y §1.3 |
| `packages/core` | Se reescribe (v4) conservando los conceptos de §1.1 |
| `packages/contracts` | Borrado en la Fase 0 (dependía de la API v3); se recrea con zod en la Fase 4 |
| `packages/db` | Borrado en la Fase 0 (SQLite). Su esquema en `main` es la base del esquema Postgres de la Fase 3 |
| `PLAN.md`, `react-doctor.md` | Se borran (los cubre este documento) |

---

## 5. Decisiones pendientes de Brad

1. ~~Nombre y dominio~~ **Decidido:** chess.cratercore.com.
2. ~~Nombre npm~~ **Decidido:** se mantiene `@chess-fw/*`.
3. ~~Transporte realtime~~ **Decidido (2026-12-13):** `ws` + protocolo propio versionado.
4. ~~Assets~~ **Decidido:** Rhos contorno (por defecto) y Rhos madera contorno, con temas como datos (§2.8). Falta elegir el pack de sonidos.

---

## 6. Riesgos

- **Reescribir `core` rompe a `apps/server` y `apps/chess-test`**, que dependen de `ChessApp`/`BoardSnapshot`. Por eso quedan congelados como referencia (siguen usando la v3 publicada) y no se migran.
- **Rendimiento de chess.js:** genera legales en cada posición nueva. Es suficiente para jugar; si el análisis profundo lo exige, se cachean los `dests` por FEN o se cambia el motor (la interfaz interna lo permite).
- **Crater ID** no tiene back-channel logout: cerrar sesión en Crater ID no cierra la sesión de chess (pasa lo mismo en Koma).
- **Stockfish es GPL-3.0:** se sirve como un archivo de worker aparte (programa independiente que habla UCI), con aviso y enlace al código fuente. No se mete dentro del bundle MIT.

---

## 7. Referencias

- **Lichess:**
  - chessops (GPL): https://github.com/niklasf/chessops
  - chessground (GPL): https://github.com/lichess-org/chessground
  - scalachess (MIT: reloj, lag, Glicko): https://github.com/lichess-org/scalachess
- **Datos:** base de puzzles de Lichess (CC0): https://database.lichess.org/
- **Motor:** Stockfish para navegador: https://github.com/nmrugg/stockfish.js (`stockfish` 19, GPL)
- **Patrones de estado:**
  - store agnóstico: `useSyncExternalStore`;
  - "core + adaptadores": TanStack Store/Table, Zag.js.
- **Crater ID:**
  - `crater-id/PLAN.md`, `crater-id/CONSOLE.md`;
  - patrón cliente: `koma/src/features/auth/*`;
  - registro UI: `crater-id/packages/ui/src/registry/build.ts`.

## 8. Licencias de assets

- **Problema:** las piezas, el tablero `200.png`, el sprite `captured-pieces.png` y los sonidos (`move-self.mp3`, `move-check.mp3`, `capture.mp3`, `castle.mp3`, `promote.mp3`) de `chess-test/public/assets` tienen exactamente los nombres de los assets de chess.com. Si salen de ahí, no se pueden usar en un sitio público.
- **Piezas que sí se pueden usar** (fuente: `lila/COPYING.md`, revisado el 2026-12-12):
  - rhosgfx: CC0 1.0 (https://rhosgfx.itch.io/vector-chess-pieces);
  - fantasy, celtic, spatial + fancy/skulls, eyes, prmi y freak: MIT (https://github.com/maurimo/chess-art);
  - chessnut: Apache 2.0;
  - kiwen-suwi, Firi, totoy y papercut: CC BY 4.0, con atribución.
- **Piezas a evitar:**
  - cburnett, mono, merida y mpchess (GPL);
  - letter, pixel y pirouetti (AGPL);
  - shapes (CC BY-SA);
  - california, maestro, horsey, cardinal, tatiana y el resto de los CC BY-NC-SA;
  - alpha, leipzig, companion, chess7 y shahi (freeware, no comercial o sin poder modificarlos);
  - reillycraig y riohacha (sin licencia).
- **Sonidos:** CC0 (Kenney, Freesound CC0) o grabados por uno mismo. Los de Lichess son AGPL o no tienen licencia declarada.
- **Tablero:** colores planos con CSS vars; las imágenes de Lichess son AGPL.
