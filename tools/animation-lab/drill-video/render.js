// Renders one drill ("Gate Drill", id putt-gate-3ft) as a short top-down video. Text is the app's own drill text.
// Usage: node render.js <lang en|hu> <out.mp4> <workdir>
// Distances are drawn to scale: golf ball 42.7 mm, hole 108 mm, gate "just wider than the ball" (55 mm drawn),
// gate 30 cm in front of the ball (from the drill text), hole 1 m then 2 m away (from the drill text).
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');

const [lang = 'en', out = 'out.mp4', work = '/tmp/dv'] = process.argv.slice(2);
const T = {
  en: {
    name: 'Gate Drill (1 m)', goal: 'Start the ball on line.', dose: 'Dose: 2 × 10 balls, about 10 min',
    setupH: 'Setup', setup: 'Putter, 10 balls, two tees for the gate.',
    s1H: 'Step 1', s1: 'Set two tees just wider than the ball, 30 cm in front of the ball.',
    s2H: 'Step 2', s2: 'Roll 10 putts through the gate.',
    s3H: 'Step 3', s3: 'Then repeat from 2 m.',
    ruleH: 'Success', rule: 'Putt rolls through the gate and holes out',
    hole: 'Hole', gate: 'Gate', start: 'Start', putter: 'Putter', c: '30 cm', one: '1 m', two: '2 m',
  },
  hu: {
    name: 'Kapu gyakorlat (1 m)', goal: 'Indítsd a labdát a vonalon.', dose: 'Adag: 2 × 10 labda, kb. 10 perc',
    setupH: 'Felszerelés', setup: 'Putter, 10 labda, két tee a kapuhoz.',
    s1H: '1. lépés', s1: 'Tegyél két tee-t a labdánál kicsit szélesebben, a labda előtt 30 cm távolságra.',
    s2H: '2. lépés', s2: 'Guríts 10 puttot a kapun át.',
    s3H: '3. lépés', s3: 'Majd ismételd meg 2 m távolságról.',
    ruleH: 'Siker', rule: 'A putt átgurul a kapun és bemegy',
    hole: 'Lyuk', gate: 'Kapu', start: 'Indulás', putter: 'Putter', c: '30 cm', one: '1 m', two: '2 m',
  },
}[lang];

const PAGE = `<!doctype html><body style="margin:0;background:#0F1724"><canvas id=c width=720 height=1280></canvas><script>
const L=${JSON.stringify(T)};
const cv=document.getElementById('c'),g=cv.getContext('2d');
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, outC=x=>1-Math.pow(1-x,3);
const seg=(t,a,b)=>clamp((t-a)/(b-a));
const LIME='#B7F34A',WHITE='#FFFFFF',MUTED='#9AA7BA';
const BX=360,BY=940,HOLE_Y=320; // ball (start) and hole on screen
function wrap(txt,w){const words=txt.split(' ');const lines=[];let cur='';for(const wd of words){const t=cur?cur+' '+wd:wd;if(g.measureText(t).width>w&&cur){lines.push(cur);cur=wd}else cur=t}lines.push(cur);return lines}
function pill(txt,x,y,al='left',alpha=1){g.save();g.globalAlpha=alpha;g.font='700 24px sans-serif';const w=g.measureText(txt).width+20;const x0=al==='left'?x:x-w;g.fillStyle='rgba(8,20,14,.8)';g.beginPath();g.roundRect(x0,y-18,w,36,8);g.fill();g.fillStyle=WHITE;g.textBaseline='middle';g.fillText(txt,x0+10,y+1);g.restore()}
function draw(t){
  g.clearRect(0,0,720,1280);g.fillStyle='#0F1724';g.fillRect(0,0,720,1280);
  // header
  g.textBaseline='alphabetic';g.fillStyle=LIME;g.font='800 26px sans-serif';g.fillText('GOLF DRILL',40,70);
  g.fillStyle=WHITE;g.font='800 46px sans-serif';g.fillText(L.name,40,128);
  g.fillStyle=MUTED;g.font='500 28px sans-serif';g.fillText(L.goal,40,172);
  // timeline
  const A={setup:3.5,s1:7,s2:11.5,s3:17,rule:24.5,end:28};
  // putter strokes: address, back 0.7 s, through 0.35 s (impact), follow-through 0.35 s. Stroke lengths are drawing choices.
  const ST1=A.s2+1.2, ST2=A.s3+2.0, IMP=1.05;
  const stroke=t0=>{const u=t-t0;if(u<0)return 0;if(u<.7)return .14*ease(u/.7);if(u<IMP){const v=(u-.7)/.35;return .14*(1-v*v)}if(u<1.4)return -.08*outC((u-IMP)/.35);return -.08};
  const i1=ST1+IMP, i2=ST2+IMP;
  // distance to hole (m): 1, moves to 2 during step 3
  const d=1+ease(seg(t,A.s3,A.s3+1.5));
  const S=620/d; // px per metre
  const px=m=>m*S;
  // panel
  g.fillStyle='#2D6A3E';g.beginPath();g.roundRect(40,250,640,760,24);g.fill();
  g.save();g.beginPath();g.roundRect(40,250,640,760,24);g.clip();
  for(let i=0;i<8;i++){g.fillStyle=i%2?'rgba(255,255,255,.03)':'rgba(0,0,0,.04)';g.fillRect(40+i*80,250,80,760)}
  const holeY=HOLE_Y, holeR=Math.max(.054*S,6);
  // dimension ball -> hole
  const showDist=t>=A.setup;
  if(showDist){const a=seg(t,A.setup,A.setup+.6);g.globalAlpha=a;g.strokeStyle='rgba(255,255,255,.55)';g.setLineDash([8,8]);g.lineWidth=2;g.beginPath();g.moveTo(BX+90,BY);g.lineTo(BX+90,holeY);g.stroke();g.setLineDash([]);
    pill(d<1.5?L.one:L.two,BX+104,(BY+holeY)/2,'left',a);g.globalAlpha=1}
  // hole
  const holeA=seg(t,A.setup-.3,A.setup+.2);
  g.globalAlpha=holeA;g.fillStyle='#0B120D';g.beginPath();g.arc(BX,holeY,holeR+3,0,7);g.fill();g.fillStyle='#000';g.beginPath();g.arc(BX,holeY,holeR,0,7);g.fill();g.globalAlpha=1;
  if(holeA>0)pill(L.hole,BX+holeR+22,holeY,'left',holeA);
  // gate (appears at step 1)
  const gateY=BY-px(.30), gap=.055*S;
  const gA=seg(t,A.s1+.3,A.s1+1.2);
  const gateDrop=(1-outC(gA))*-30;
  if(gA>0){
    g.globalAlpha=gA;
    for(const sx of[-1,1]){const x=BX+sx*gap/2+0,y=gateY+gateDrop;g.fillStyle='#E8C98A';g.beginPath();g.arc(x,y,Math.max(.012*S*1.6,4),0,7);g.fill();g.strokeStyle='#8B6B2E';g.lineWidth=2;g.stroke()}
    g.globalAlpha=1;
    if(t>=A.s1+1.2||t>=A.s2){pill(L.gate,BX+60,gateY,'left',gA)}
  }
  // 30 cm dimension (step 1 only, kept faint after)
  if(gA>0){const a=seg(t,A.s1+1.2,A.s1+1.8)*(t<A.s2?1:.0);g.globalAlpha=a;g.strokeStyle=LIME;g.lineWidth=3;g.beginPath();g.moveTo(BX-90,BY);g.lineTo(BX-90,gateY);g.stroke();
    for(const y of[BY,gateY]){g.beginPath();g.moveTo(BX-100,y);g.lineTo(BX-80,y);g.stroke()}
    pill(L.c,BX-104,(BY+gateY)/2,'right',a);g.globalAlpha=1}
  // ball + roll
  // putter head (top view): touches the back of the ball at address; shaft runs toward the player's side (player not drawn)
  const back=t>=i1+2.7&&t<A.s3?1-seg(t,i1+2.7,i1+3.4):1;
  const off=t<A.s3?stroke(ST1)*back:stroke(ST2);
  const pA=seg(t,A.setup-.3,A.setup+.3);
  if(pA>0){
    const hw=.11*S, hd=.04*S, hy=BY+.02135*S+hd/2+off*S, hx=BX;
    g.save();g.globalAlpha=pA;
    g.strokeStyle='#8C95A3';g.lineWidth=Math.max(.012*S,3);g.lineCap='round';g.beginPath();g.moveTo(hx-hw*.25,hy+hd*.3);g.lineTo(hx-hw*.25-.18*S,hy+.45*S);g.stroke();
    g.fillStyle='#C9CED6';g.strokeStyle='#5C6675';g.lineWidth=2;g.beginPath();g.roundRect(hx-hw/2,hy-hd/2,hw,hd,Math.min(6,hd/3));g.fill();g.stroke();
    g.fillStyle='#FFFFFF';g.fillRect(hx-hw/2+2,hy-hd/2,hw-4,Math.max(2,hd*.12));
    g.restore();
    if(off===0&&t<A.s3+1.4)pill(L.putter,hx-hw/2-14,hy,'right',pA);
  }
  const ballR=Math.max(.02135*S,7);
  let by=BY,bs=1,trail=0;
  const rollA=(a,b)=>{const p=seg(t,a,b);return p};
  let p=0; if(t>=i1&&t<A.s3) p=rollA(i1,i1+2.2); else if(t>=i2&&t<A.rule) p=rollA(i2,i2+2.8);
  const tr=clamp(p/.92); // reaches the hole at 92% of the time, then drops in
  by=BY-(BY-holeY)*outC(tr);
  bs=1-seg(p,.92,1);
  const holed=t>=i2+2.8+.1; // after the second roll the ball is in the hole
  const ballA=t>=i1+2.2&&t<A.s3?seg(t,i1+2.7,i1+3.4):seg(t,A.setup-.3,A.setup+.2);
  const ballVisible=t>=A.setup-.3&&!holed;
  if(ballVisible&&t<A.end){g.globalAlpha=(p>0&&p<1)?1:ballA;
    if(p>0){g.strokeStyle='rgba(255,255,255,.45)';g.setLineDash([2,10]);g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(BX,BY);g.lineTo(BX,by);g.stroke();g.setLineDash([])}
    if(bs>0){g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.arc(BX+2,by+3,ballR*bs,0,7);g.fill();g.fillStyle=WHITE;g.beginPath();g.arc(BX,by,ballR*bs,0,7);g.fill()}
    const sA=seg(t,A.setup-.3,A.setup+.2); if(p===0)pill(L.start,BX+ballR+24,BY+0,'left',Math.min(sA,ballA));
    g.globalAlpha=1;
  }
  g.restore();
  // caption
  let H='',X='';
  if(t<A.setup){H='';X=''}
  else if(t<A.s1){H=L.setupH;X=L.setup}
  else if(t<A.s2){H=L.s1H;X=L.s1}
  else if(t<A.s3){H=L.s2H;X=L.s2}
  else if(t<A.rule){H=L.s3H;X=L.s3}
  else{H=L.ruleH;X=L.rule}
  if(t<A.setup){ // title card text over the panel area
    const a=seg(t,.3,1);g.globalAlpha=a;g.fillStyle='rgba(15,23,36,.78)';g.fillRect(40,250,640,760);
    g.fillStyle=WHITE;g.font='800 52px sans-serif';g.textAlign='center';
    wrap(L.name,560).forEach((l,i)=>g.fillText(l,360,560+i*64));
    g.fillStyle=MUTED;g.font='500 32px sans-serif';g.fillText(L.goal,360,660);g.fillText(L.dose,360,710);g.textAlign='left';g.globalAlpha=1;
  } else {
    g.fillStyle=LIME;g.font='800 28px sans-serif';g.fillText((H||'').toUpperCase(),40,1070);
    g.fillStyle=WHITE;g.font='600 38px sans-serif';
    wrap(X,640).forEach((l,i)=>g.fillText(l,40,1124+i*50));
  }
  if(t>=A.rule){const a=seg(t,A.rule,A.rule+.6);g.globalAlpha=a;g.fillStyle=LIME;g.beginPath();g.arc(235,1060,22,0,7);g.fill();g.strokeStyle='#0F1724';g.lineWidth=6;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(224,1060);g.lineTo(232,1069);g.lineTo(248,1050);g.stroke();g.globalAlpha=1}
  // progress
  g.fillStyle='rgba(255,255,255,.12)';g.fillRect(0,1272,720,8);g.fillStyle=LIME;g.fillRect(0,1272,720*clamp(t/A.end),8);
}
window.draw=draw;draw(0);
</script>`;

(async () => {
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(work + '/p.html', PAGE);
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 720, height: 1280 } });
  await pg.goto('file://' + work + '/p.html');
  const FPS = 30, DUR = 28;
  for (let i = 0; i < FPS * DUR; i++) {
    await pg.evaluate((t) => window.draw(t), i / FPS);
    await pg.screenshot({ path: `${work}/f${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await b.close();
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${work}/f%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out]);
  console.log('wrote', out);
})();
