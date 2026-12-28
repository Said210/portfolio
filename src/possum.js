// The possum: a second species on the Game of Life board, with its own rules.
//  1. It walks one cell to the right every few steps.
//  2. It eats every live cell it touches.
//  3. If it runs into too many at once, it plays dead for a while.
//  4. It drops babies along the way. They are ordinary gliders, so Life takes it from there.
const STEPS_PER_MOVE = 3
const SCARY = 3 // live cells touched in one move
const FAINT_STEPS = 26
const BRAVE_MOVES = 12 // after getting up, before it can faint again
const BABY_EVERY = 11 // moves

const hat = ['.........OO..', '........OOOO.', '.............']
const body = ['O...OOO..OO..', 'O..OOOOOO.OO.', 'OO.OOOOOOOOOO', '.OOOOOOOOO...']
const cellsOf = (lines) => lines.flatMap((line, y) => [...line].flatMap((cell, x) => (cell === 'O' ? [[x, y]] : [])))

// On its back, paws up, with the hat still balanced on top.
const poses = {
  walk: [cellsOf([...hat, ...body, '...O.O..O.O..']), cellsOf([...hat, ...body, '..O...OO...O.'])],
  dead: cellsOf([...hat, '...O.O..O.O..', ...[...body].reverse()]),
}
export const WIDTH = 13
export const HEIGHT = 8

export const createPossum = (row) => ({ column: -WIDTH, row, moves: 0, steps: 0, faint: 0, brave: 0 })

export const poseOf = ({ faint, moves }) => (faint ? poses.dead : poses.walk[moves % 2])

const eat = (possum, { cells, columns, rows }) => {
  let eaten = 0
  for (const [x, y] of poseOf(possum)) {
    for (let row = possum.row + y - 1; row <= possum.row + y + 1; row++) {
      for (let column = possum.column + x - 1; column <= possum.column + x + 1; column++) {
        if (row < 0 || row >= rows || column < 0 || column >= columns) continue
        eaten += cells[row * columns + column]
        cells[row * columns + column] = 0
      }
    }
  }
  return eaten
}

// One step of the board. Returns false once the possum has left it.
export const advancePossum = (possum, board, dropBaby) => {
  const touched = eat(possum, board)
  if (possum.faint) {
    possum.faint--
    return true
  }
  if (touched >= SCARY && possum.brave <= 0 && possum.column > 0 && possum.column + WIDTH < board.columns) {
    possum.faint = FAINT_STEPS
    possum.brave = BRAVE_MOVES
    return true
  }
  if (++possum.steps % STEPS_PER_MOVE) return true
  possum.column++
  possum.moves++
  possum.brave--
  if (possum.moves % BABY_EVERY === 0 && possum.column > 5) dropBaby(possum.column - 5, possum.row + HEIGHT - 3)
  return possum.column < board.columns
}
