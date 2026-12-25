// ================= RENDERING =================
const canvas=document.getElementById('board');
const ctx=canvas.getContext('2d');
let origin={x:0,y:0};
const TERRAIN_SPRITE_PATHS={
  land:'terrain_sprites/land_hex.png',
  mountain:'terrain_sprites/mountain_hex.png',
  water:'terrain_sprites/water_hex.png',
};
const TERRAIN_SPRITES={};
for(const [terrain,path] of Object.entries(TERRAIN_SPRITE_PATHS)){
  const image=new Image();
  image.onload=()=>{TERRAIN_SPRITES[terrain]=image;};
  image.onerror=()=>console.error('Unable to load terrain sprite: '+path);
  image.src=path;
}

function fitCanvas(){
  let unitMinX=1e9,unitMinY=1e9,unitMaxX=-1e9,unitMaxY=-1e9;
  for(const h of MAP.values()){ const p=hexToPixel(h,1);
    unitMinX=Math.min(unitMinX,p.x); unitMaxX=Math.max(unitMaxX,p.x);
    unitMinY=Math.min(unitMinY,p.y); unitMaxY=Math.max(unitMaxY,p.y); }
  const boardWrap=canvas.parentElement;
  const availableWidth=Math.max(160,boardWrap.clientWidth-24);
  const availableHeight=Math.max(200,window.innerHeight-180);
  const padPerSize=0.9;
  const sizeByWidth=availableWidth/((unitMaxX-unitMinX)+padPerSize*2);
  const sizeByHeight=availableHeight/((unitMaxY-unitMinY)+padPerSize*2);
  HEX_SIZE=Math.min(36,sizeByWidth,sizeByHeight);

  let minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
  for(const h of MAP.values()){ const p=hexToPixel(h);
    minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x);
    minY=Math.min(minY,p.y); maxY=Math.max(maxY,p.y); }
  const pad=HEX_SIZE*0.9;
  origin={x:-minX+pad, y:-minY+pad};
  const w=(maxX-minX)+pad*2, hht=(maxY-minY)+pad*2;
  const dpr=Math.min(window.devicePixelRatio||1, 2);
  canvas.width=Math.round(w*dpr); canvas.height=Math.round(hht*dpr);
  canvas.style.width=w+"px"; canvas.style.height=hht+"px";
  canvas.style.aspectRatio=w+" / "+hht;
  canvas.style.background='';
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
function hexCenter(h){ const p=hexToPixel(h); return {x:p.x+origin.x, y:p.y+origin.y}; }

function hexPath(cx,cy,size){
  ctx.beginPath();
  for(let i=0;i<6;i++){ const a=Math.PI/180*(60*i-90);
    const x=cx+size*Math.cos(a), y=cy+size*Math.sin(a);
    if(i===0)ctx.moveTo(x,y); else ctx.lineTo(x,y); }
  ctx.closePath();
}

// ----- animation helpers -----
function hexAlpha(hex, a){
  let c=(''+hex).replace('#',''); if(c.length===3) c=c.split('').map(x=>x+x).join('');
  const r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);
  return 'rgba('+r+','+g+','+b+','+a+')';
}
function addFlash(q,r,color,dur=0.45){ if(game) game.flashes.push({q,r,t:0,dur,color}); }
function addFloater(q,r,text,color){ if(!game) return; const p=hexCenter({q,r}); game.floaters.push({x:p.x,y:p.y-HEX_SIZE*0.4,text,color,t:0,dur:0.95}); }
function startMoveAnim(unit, fromHex, toHex, durMs=ANIM_MOVE){ unit.anim={kind:'move', from:{...fromHex}, to:{...toHex}, t:0, dur:durMs/1000}; }
function startTeleportAnim(unit, fromHex, toHex, durMs=ANIM_MOVE){ unit.anim={kind:'teleport', from:{...fromHex}, to:{...toHex}, t:0, dur:durMs/1000}; }
function slideUnitTo(unit, toHex, durMs=ANIM_MOVE){ const from={...unit.hex}; unit.hex={...toHex}; unit.anim={kind:'move', from, to:{...toHex}, t:0, dur:durMs/1000}; }
function startLungeAnim(unit, towardHex, dist){
  const p0=hexCenter(unit.hex), p1=hexCenter(towardHex);
  const dx=p1.x-p0.x, dy=p1.y-p0.y; const len=Math.hypot(dx,dy)||1;
  unit.anim={kind:'lunge', dx:dx/len*dist, dy:dy/len*dist, t:0, dur:ANIM_LUNGE/1000};
}
function startPulseAnim(unit, durSec=0.3){ unit.anim={kind:'pulse', t:0, dur:durSec}; }
function unitPixel(u){
  if(u.anim){
    const a=u.anim, k=Math.min(1,a.t/a.dur);
    if(a.kind==='move'){ const e=easeInOut(k); const p0=hexCenter(a.from), p1=hexCenter(a.to); return {x:p0.x+(p1.x-p0.x)*e, y:p0.y+(p1.y-p0.y)*e}; }
    if(a.kind==='teleport') return hexCenter(k<0.5?a.from:a.to);
    if(a.kind==='lunge'){ const e=Math.sin(k*Math.PI); const b=hexCenter(u.hex); return {x:b.x+a.dx*e, y:b.y+a.dy*e}; }
  }
  return hexCenter(u.hex);
}
function unitScale(u){
  if(u.anim && u.anim.kind==='pulse'){ const k=Math.min(1,u.anim.t/u.anim.dur); return 1+Math.sin(k*Math.PI)*0.16; }
  if(u.anim && u.anim.kind==='teleport'){
    const k=Math.min(1,u.anim.t/u.anim.dur);
    return 0.2+0.8*(k<0.5?1-k*2:(k-0.5)*2);
  }
  return 1;
}
function unitOpacity(u){
  if(!u.anim||u.anim.kind!=='teleport') return 1;
  const k=Math.min(1,u.anim.t/u.anim.dur);
  return k<0.5?1-k*2:(k-0.5)*2;
}
function updateAnims(dt){
  if(!game) return;
  for(const u of allUnits()){ if(u.anim){ u.anim.t+=dt; if(u.anim.t>=u.anim.dur) u.anim=null; } }
  for(const f of game.flashes) f.t+=dt;
  game.flashes=game.flashes.filter(f=>f.t<f.dur);
  for(const f of game.floaters) f.t+=dt;
  game.floaters=game.floaters.filter(f=>f.t<f.dur);
}

function drawSprite(u, cx, cy, scale=1){
  const r=HEX_SIZE*0.62*scale;
  // shadow
  ctx.beginPath(); ctx.ellipse(cx,cy+r*0.95,r*0.85,r*0.3,0,0,Math.PI*2); ctx.fillStyle="rgba(0,0,0,.35)"; ctx.fill();
  const sprite=SPRITES[u.type];
  if(sprite&&sprite.complete&&sprite.naturalWidth>0){
    const color=u.owner==='player'?u.color:ENEMY_DEFS[u.type].color;
    const [sx,sy,ex,ey]=SPRITE_BOUNDS[SPRITE_PATHS[u.type]]||[0,0,sprite.naturalWidth,sprite.naturalHeight];
    const sw=ex-sx, sh=ey-sy;
    const fit=Math.min(r*2/sw,r*2/sh);
    const w=sw*fit, h=sh*fit;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx,cy,r*1.04,0,Math.PI*2);
    ctx.fillStyle=hexAlpha(color,.22); ctx.fill();
    ctx.lineWidth=2; ctx.strokeStyle=u.owner==='player'?'rgba(255,255,255,.82)':hexAlpha(color,.9); ctx.stroke();
    ctx.drawImage(sprite,sx,sy,sw,sh,cx-w/2,cy-h/2,w,h);
    const badgeR=r*.3, bx=cx+r*.62, by=cy+r*.62;
    ctx.beginPath(); ctx.arc(bx,by,badgeR,0,Math.PI*2);
    ctx.fillStyle='rgba(8,13,27,.94)'; ctx.fill();
    ctx.lineWidth=1.5; ctx.strokeStyle=hexAlpha(color,.95); ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font='bold '+Math.max(7,Math.round(r*.55))+'px ui-sans-serif,system-ui';
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(u.glyph,bx,by+0.5);
    ctx.restore();
  } else {
    // placeholder token
    const col = u.owner==='player' ? u.color : (ENEMY_DEFS[u.type]?.color || '#ff6b6b');
    const grd=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r);
    grd.addColorStop(0, col); grd.addColorStop(1, shade(col,-30));
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle=grd; ctx.fill();
    ctx.lineWidth=2.5; ctx.strokeStyle = u.owner==='player'?'rgba(255,255,255,.85)':'rgba(40,0,0,.8)'; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font="bold "+Math.round(r*1.1)+"px ui-sans-serif,system-ui";
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(u.glyph, cx, cy+1);
  }
}

function shade(hex, amt){
  let c=hex.replace('#',''); if(c.length===3) c=c.split('').map(x=>x+x).join('');
  let r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);
  r=Math.max(0,Math.min(255,r+amt)); g=Math.max(0,Math.min(255,g+amt)); b=Math.max(0,Math.min(255,b+amt));
  return '#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
}

function drawHealthBar(cx, top, u){
  const w=HEX_SIZE*1.1, h=5, x=cx-w/2, y=top;
  ctx.fillStyle="rgba(0,0,0,.55)"; ctx.fillRect(x-1,y-1,w+2,h+2);
  const frac=Math.max(0,u.hp/u.maxHp);
  ctx.fillStyle="rgba(255,255,255,.15)"; ctx.fillRect(x,y,w,h);
  const col = u.owner==='player' ? (frac>0.5?'#7ee787':frac>0.25?'#ffd166':'#ff6b6b') : '#ff6b6b';
  ctx.fillStyle=col; ctx.fillRect(x,y,w*frac,h);
}

function render(){
  if(!game) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // hexes
  for(const h of MAP.values()){
    const {x,y}=hexCenter(h);
    const terrain=TERRAIN_SPRITES[h.terrain];
    hexPath(x,y,HEX_SIZE*0.97);
    ctx.save(); ctx.clip();
    if(terrain&&terrain.complete&&terrain.naturalWidth>0){
      ctx.drawImage(terrain,x-HEX_SIZE,y-HEX_SIZE,HEX_SIZE*2,HEX_SIZE*2);
    } else {
      ctx.fillStyle=h.terrain==='mountain'?'#626b83':h.terrain==='water'?'#1673ae':'#4c8c42';
      ctx.fill();
    }
    ctx.restore();
    if(game.fireHexes.has(key(h))){
      ctx.save();
      hexPath(x,y,HEX_SIZE*0.94); ctx.clip();
      const fireGlow=ctx.createRadialGradient(x,y,HEX_SIZE*0.08,x,y,HEX_SIZE);
      fireGlow.addColorStop(0,'rgba(255,215,90,.72)');
      fireGlow.addColorStop(0.48,'rgba(255,100,35,.62)');
      fireGlow.addColorStop(1,'rgba(190,35,25,.5)');
      ctx.fillStyle=fireGlow; ctx.fillRect(x-HEX_SIZE,y-HEX_SIZE,HEX_SIZE*2,HEX_SIZE*2);
      ctx.restore();
    }
    hexPath(x,y,HEX_SIZE*0.97);
    ctx.lineWidth=1.4;
    ctx.strokeStyle="rgba(120,150,220,.3)";
    ctx.stroke();

    // spawn markers: blue dot = home spawn, green dot = enemy spawn
    if(h.type==='pspawn'){
      hexPath(x,y,HEX_SIZE*0.97); ctx.fillStyle="rgba(90,209,197,.14)"; ctx.fill();
      ctx.fillStyle="#5ad1c5"; ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.fill();
    } else if(h.type==='espawn'){
      hexPath(x,y,HEX_SIZE*0.97); ctx.fillStyle="rgba(126,231,135,.14)"; ctx.fill();
      ctx.fillStyle="#7ee787"; ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.fill();
    }
  }

  // coin drops and route doors
  if(game.coinDrops){
    for(const [k,amount] of game.coinDrops){
      const h=MAP.get(k); if(!h) continue;
      const {x,y}=hexCenter(h);
      ctx.save();
      ctx.beginPath(); ctx.arc(x,y-HEX_SIZE*.12,Math.max(7,HEX_SIZE*.23),0,Math.PI*2);
      ctx.fillStyle='#ffd166'; ctx.fill();
      ctx.lineWidth=2; ctx.strokeStyle='#fff1a6'; ctx.stroke();
      ctx.fillStyle='#5b4510'; ctx.font='bold '+Math.max(8,Math.round(HEX_SIZE*.24))+'px ui-sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(amount>1?'×'+amount:'¢',x,y-HEX_SIZE*.12);
      ctx.restore();
    }
  }
  for(const door of game.doors||[]){
    const h=door.hex; const {x,y}=hexCenter(h);
    const unlocked=door.kind==='back'||game.doorsUnlocked;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x-HEX_SIZE*.34,y-HEX_SIZE*.48,HEX_SIZE*.68,HEX_SIZE*.96);
    ctx.fillStyle=unlocked?'#60d394':'#6e7180'; ctx.fill();
    ctx.lineWidth=3; ctx.strokeStyle=unlocked?'#baffd8':'#353849'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x+HEX_SIZE*.18,y,2.2,0,Math.PI*2);
    ctx.fillStyle=unlocked?'#193d2b':'#20222d'; ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold '+Math.max(8,Math.round(HEX_SIZE*.18))+'px ui-sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(door.kind==='back'?'↓':door.direction==='left'?'←':door.direction==='right'?'→':door.direction==='exit'?'EXIT':'↑',x,y-HEX_SIZE*.66);
    ctx.restore();
  }

  // highlights
  const showFor = selectedUnit || hoveredUnit;
  if(showFor && showFor.owner==='player' && !showFor.dead && game.turn==='player' && !busy && (game.levelCleared||game.turnActionsUsed<2)){
    if(canUseAction(showFor,'walk')){
      const w = computeWalkable(showFor);
      for(const k of w){
        const h=MAP.get(k); if(!h)continue; const {x,y}=hexCenter(h);
        hexPath(x,y,HEX_SIZE*0.95); ctx.fillStyle="rgba(90,160,255,.20)"; ctx.fill();
        ctx.strokeStyle="rgba(90,160,255,.55)"; ctx.lineWidth=1.6; ctx.stroke();
      }
    }
    if(canUseAction(showFor,'ability')){
      const ab=computeAbility(showFor);
      for(const k of ab.affected){
        const h=MAP.get(k); if(!h)continue; const {x,y}=hexCenter(h);
        hexPath(x,y,HEX_SIZE*0.95); ctx.fillStyle="rgba(255,140,60,.28)"; ctx.fill();
      }
      for(const k of ab.targets){
        const h=MAP.get(k); if(!h)continue; const {x,y}=hexCenter(h);
        hexPath(x,y,HEX_SIZE*0.95);
        ctx.strokeStyle="rgba(255,80,80,.7)"; ctx.lineWidth=2; ctx.stroke();
      }
    }
  }

  // Preview the Riftling's Void Line when its teammate is hovered.
  const hoveredRiftling=hoveredUnit&&game.units.find(u=>u.type==='Riftling'&&u!==hoveredUnit&&!u.dead);
  if(hoveredRiftling&&!busy&&game.turn==='player'&&(!game.levelCleared&&game.turnActionsUsed<2)&&canUseAction(hoveredRiftling,'ability')){
    for(const k of computeAbility(hoveredRiftling).affected){
      const h=MAP.get(k); if(!h)continue; const {x,y}=hexCenter(h);
      hexPath(x,y,HEX_SIZE*0.95);
      ctx.strokeStyle="rgba(255,80,80,.9)"; ctx.lineWidth=2.5; ctx.stroke();
    }
  }

  // enemy threat range on hover (drawn under units)
  if(hoveredEnemy && !hoveredEnemy.dead && !busy && game.turn==='player'){
    for(const h of attackableHexesInRange(hoveredEnemy.hex, hoveredEnemy.range)){
      const {x,y}=hexCenter(h);
      hexPath(x,y,HEX_SIZE*0.93);
      ctx.strokeStyle="rgba(255,70,70,.6)"; ctx.lineWidth=1.4; ctx.stroke();
    }
  }

  // units
  const ordered=allUnits().filter(u=>!u.dead).sort((a,b)=>a.hex.r-b.hex.r);
  for(const u of ordered){
    const {x,y}=unitPixel(u);
    ctx.save(); ctx.globalAlpha=unitOpacity(u);
    drawSprite(u,x,y,unitScale(u));
    if(u===selectedUnit){
      const pr=HEX_SIZE*0.7+Math.sin(pulseT*4)*1.6;
      ctx.beginPath(); ctx.arc(x,y,pr,0,Math.PI*2); ctx.strokeStyle="rgba(90,209,197,.95)"; ctx.lineWidth=3; ctx.stroke();
    }
    if(u===hoveredEnemy){
      ctx.beginPath(); ctx.arc(x,y,HEX_SIZE*0.74,0,Math.PI*2); ctx.strokeStyle="rgba(255,150,80,.95)"; ctx.lineWidth=2.5; ctx.stroke();
    }
    if(u.shield>0){
      ctx.beginPath(); ctx.arc(x,y,HEX_SIZE*0.72,0,Math.PI*2); ctx.strokeStyle="rgba(122,234,135,.9)"; ctx.lineWidth=2; ctx.setLineDash([3,3]); ctx.stroke(); ctx.setLineDash([]);
    }
    drawHealthBar(x, y-HEX_SIZE*0.78, u);
    ctx.restore();
  }

  // hit / heal / ability flashes (on top of units)
  for(const f of game.flashes){
    const h=MAP.get(f.q+','+f.r); if(!h) continue;
    const {x,y}=hexCenter(h); const k=Math.min(1,f.t/f.dur);
    hexPath(x,y,HEX_SIZE*0.95); ctx.fillStyle=hexAlpha(f.color,(1-k)*0.5); ctx.fill();
    const rr=HEX_SIZE*0.4+k*HEX_SIZE*0.7;
    ctx.beginPath(); ctx.arc(x,y,rr,0,Math.PI*2); ctx.strokeStyle=hexAlpha(f.color,(1-k)*0.85); ctx.lineWidth=3*(1-k)+1; ctx.stroke();
  }

  // floating damage / heal numbers
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(const f of game.floaters){
    const k=Math.min(1,f.t/f.dur); const yy=f.y-k*HEX_SIZE*0.9;
    ctx.globalAlpha=Math.max(0,1-k);
    ctx.font="bold 15px ui-sans-serif,system-ui";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(0,0,0,.85)"; ctx.strokeText(f.text,f.x,yy);
    ctx.fillStyle=f.color; ctx.fillText(f.text,f.x,yy);
    ctx.globalAlpha=1;
  }
}

function loop(ts){
  if(!lastTs) lastTs=ts; const dt=(ts-lastTs)/1000; lastTs=ts; pulseT+=dt;
  updateAnims(dt);
  render();
  requestAnimationFrame(loop);
}
