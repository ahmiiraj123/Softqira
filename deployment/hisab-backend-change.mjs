// Compare backend tree content, not its physical path. No Neon deploy on a
// byte-for-byte move or a docs-only push; unknown history is manual-review only.
import {execFileSync} from 'node:child_process';
const [before,after]=process.argv.slice(2);
const tree=(ref,folder)=>{if(!ref||(!/^[0-9a-f]{40}$/i.test(ref)&&ref!=='HEAD'))return null;try{return execFileSync('git',['rev-parse','--verify',ref+':'+folder],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return null}};
const backend=ref=>tree(ref,'categories/subdomains/hisab/backend')||tree(ref,'subdomains/hisab/backend')||tree(ref,'hisab/backend');
const current=backend(after);
const previous=backend(before);
console.log(String(Boolean(previous&&current&&previous!==current)));
