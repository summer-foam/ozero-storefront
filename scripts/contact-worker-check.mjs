/** Local browser-only worker check. No API calls, mail, uploads or persistent image files. */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const workerPath = new URL('../app/workers/contact-image.worker.js', import.meta.url)
const port = Number(process.env.CONTACT_WORKER_CHECK_PORT || 3081)
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Contact image worker verification</title>
<style>body{font:16px system-ui;max-width:900px;margin:48px auto;padding:20px}pre{white-space:pre-wrap;line-height:1.8}</style>
<h1>Contact image worker verification</h1><p>Generated local images only. No mail or API requests.</p><pre id="results">Running…</pre>
<script type="module">
const output = document.querySelector('#results'); const lines = []; let ticks = 0;
const clock = setInterval(() => ticks++, 5);
function log(text) { lines.push(text); output.textContent = lines.join('\\n'); }
function check(value, label) { if (!value) throw new Error(label); log('PASS ' + label); }
function run(file, unsupported = false) {
  return new Promise((resolve, reject) => {
    const worker = new Worker('/worker.js' + (unsupported ? '?unsupported=1' : ''), {type:'module'});
    const timer = setTimeout(() => { worker.terminate(); reject(new Error('Worker timeout')); }, 30000);
    worker.onmessage = ({data}) => { clearTimeout(timer); worker.terminate(); resolve(data); };
    worker.onerror = () => { clearTimeout(timer); worker.terminate(); reject(new Error('Worker error')); };
    worker.postMessage({id:1,file,maxBytes:2000000});
  });
}
try {
  const canvas = document.createElement('canvas'); canvas.width = 3200; canvas.height = 1600;
  const context = canvas.getContext('2d'); const pixels = context.createImageData(canvas.width,canvas.height);
  let seed = 12345;
  for(let i=0;i<pixels.data.length;i+=4) { seed=(seed*1664525+1013904223)>>>0; pixels.data[i]=seed&255; pixels.data[i+1]=(seed>>>8)&255; pixels.data[i+2]=(seed>>>16)&255; pixels.data[i+3]=255; }
  context.putImageData(pixels,0,0);
  const make = type => new Promise(resolve => canvas.toBlob(blob => resolve(new File([blob],'fixture.'+(type==='image/png'?'png':type==='image/webp'?'webp':'jpg'),{type:blob.type})),type,0.99));
  const start = ticks; let total=0;
  for(const [i,type] of ['image/png','image/jpeg','image/webp','image/png','image/jpeg'].entries()) {
    const source=await make(type); const result=await run(source);
    check(result.blob instanceof Blob && result.blob.size>0 && result.blob.size<=2000000,'image '+(i+1)+' '+type+' compressed within 2 MB ('+source.size+' → '+result.blob.size+' bytes)');
    const decoded=await createImageBitmap(result.blob);
    check(decoded.width===2048 && decoded.height===1024,'image '+(i+1)+' decodes with correct aspect ratio'); decoded.close(); total+=result.blob.size;
  }
  check(total<=10000000,'five compressed images total '+total+' bytes, within 10 MB');
  check(ticks>start,'main-thread timer continued while workers compressed images');
  const corrupt=await run(new File(['invalid image'],'broken.jpg',{type:'image/jpeg'}));
  check(corrupt.error==='compressionFailed','corrupt image returns a recoverable error');
  const unsupported=await run(await make('image/png'),true);
  check(unsupported.unsupported===true,'unsupported canvas reports original-file fallback');
  log('ALL CHECKS PASSED'); document.documentElement.dataset.result='pass';
} catch(error) { log('FAIL '+error.message); document.documentElement.dataset.result='fail'; }
finally { clearInterval(clock); }
</script></html>`

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.url?.startsWith('/worker.js')) {
    const prefix = req.url.includes('unsupported=1') ? 'self.OffscreenCanvas = undefined;\n' : ''
    res.setHeader('Content-Type', 'text/javascript')
    res.end(prefix + await readFile(workerPath, 'utf8'))
  } else if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(html)
  } else { res.statusCode = 404; res.end() }
}).listen(port, '127.0.0.1', () => console.log(`Contact worker check: http://127.0.0.1:${port}`))
