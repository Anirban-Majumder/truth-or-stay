import { startServer } from '../../server/app.ts';

/**
 * The real game server on a free port. It runs under Bun, beside the browser test, which runs under Node.
 *
 *   bun scripts/playtest/server.ts <speed> [save file] [start of its clock]
 *
 * Every rule of the server counts in seconds of its own clock. That clock runs `speed` times as fast here, and so does
 * the one in the pages, so walking speed, jams and rounds are judged exactly as in a real game.
 */
const [speed, saveTo, from] = process.argv.slice(2);
const real = Date.now;
const began = real();
const start = from ? Number(from) : began;
Date.now = () => start + (real() - began) * Number(speed);

const server = startServer(0, saveTo ? { saveTo } : {});
console.log(server.port);
process.stdin.on('end', () => process.exit(0)).resume();
