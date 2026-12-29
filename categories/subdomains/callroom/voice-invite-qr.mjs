import {create} from './vendor/qr-encoder.mjs';

export function renderInviteQr(canvas, url) {
 const context = canvas.getContext('2d');
 if (!context) return false;
 context.clearRect(0, 0, canvas.width, canvas.height);
 if (!url) return false;
 const {modules} = create(url, {errorCorrectionLevel: 'M'});
 const quiet = 4;
 const unit = 5;
 canvas.width = canvas.height = (modules.size + 2 * quiet) * unit;
 context.fillStyle = '#fff';
 context.fillRect(0, 0, canvas.width, canvas.height);
 context.fillStyle = '#111';
 for (let row = 0; row < modules.size; row++) {
  for (let col = 0; col < modules.size; col++) {
   if (modules.get(row, col)) context.fillRect((col + quiet) * unit, (row + quiet) * unit, unit, unit);
  }
 }
 return true;
}
