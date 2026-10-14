import fs from 'node:fs';
const root='C:/merchantwrhse/wrhseapi/';
function replace(file,from,to) { const path=root+file; const text=fs.readFileSync(path,'utf8'); if(!text.includes(from)) throw new Error('Pattern not found: '+file); fs.writeFileSync(path,text.replace(from,to)); }
replace('controllers/multichain.controller.ts', 'lineItems.map(item => [Number(item.productId), item.quantity])', 'lineItems.map(item => [Number(item.productId), item.quantity, ...(item.seatIds?.length ? [[...item.seatIds].sort()] : [])])');
replace('lib/cinemaReservations.ts', 'const conflict = () => new AppError', 'const conflict = (inventoryReleased = false) => new AppError');
replace('lib/cinemaReservations.ts', 'statusCode: 409, code: "CINEMA_ATTEMPT_CONFLICT" });', 'statusCode: 409, code: "CINEMA_ATTEMPT_CONFLICT", ...(inventoryReleased ? { details: { inventoryReleased: true } } : {}) });');
replace('lib/cinemaReservations.ts', 'previous.status === "RELEASED")) throw conflict();', 'previous.status === "RELEASED")) throw conflict(previous.status === "RELEASED");');
replace('lib/cinemaReservations.ts', 'previous.status === "RELEASED") throw conflict();', 'previous.status === "RELEASED") throw conflict(previous.status === "RELEASED");');
