const issues={
 NotAllowedError:['Microphone access blocked','Allow microphone permission in your browser’s site settings, then try again.'],
 SecurityError:['Microphone access blocked','Allow microphone permission in your browser’s site settings, then try again.'],
 NotFoundError:['No microphone found','Connect a microphone or headset, then try again.'],
 NotReadableError:['Microphone is unavailable','Close other apps using your microphone, or reconnect your headset, then try again.'],
 AbortError:['Microphone didn’t start','Check your selected microphone and try again.'],
 unsupported:['This browser can’t place calls','Open this page in a current version of Safari, Chrome or Firefox.'],
 offline:['You’re offline','Reconnect to the internet, then try the call again.'],
 timeout:['Connection timed out','Check your internet connection and try again.'],
 invite:['Invite can’t be joined','It may have expired or already been used. Ask the host for a new invite.'],
 invalid:['Invalid invite','Ask the host to send the full invite link or scan a fresh QR code.'],
 interrupted:['Call interrupted','Check your internet connection. Start a new call or ask the host for a fresh invite.'],
 relay:['Couldn’t reach the call service','Check your connection and try again in a moment.'],
 micEnded:['Microphone disconnected','Reconnect your microphone or headset and start a new call.'],
 audio:['Audio couldn’t start','Try again, or open Voice Call in a different browser.']
};
export function explainCallIssue(code){
 const [title,hint]=Object.hasOwn(issues,code)?issues[code]:issues.audio;
 return {title,hint,tone:'error'};
}
export function setMicMuted(stream,muted){
 for(const track of stream.getAudioTracks())track.enabled=!muted;
 return muted;
}
const animals=[
 ['Fox','🦊','peach'],['Panda','🐼','lilac'],['Otter','🦦','mint'],['Koala','🐨','sky'],['Tiger','🐯','peach'],
 ['Frog','🐸','mint'],['Penguin','🐧','sky'],['Rabbit','🐰','lilac'],['Owl','🦉','peach'],['Turtle','🐢','mint'],
 ['Lion','🦁','peach'],['Bear','🐻','lilac'],['Wolf','🐺','sky'],['Hedgehog','🦔','mint'],['Monkey','🐵','peach'],['Mouse','🐭','lilac']
].map(([name,avatar,tone])=>Object.freeze({name,avatar,tone}));
export function profilesForRoom(room){
 const id=room.replaceAll('-','');
 const first=parseInt(id.slice(0,8),16)%animals.length;
 const next=(first+1+parseInt(id.slice(8,16),16)%(animals.length-1))%animals.length;
 return {host:animals[first],guest:animals[next]};
}
