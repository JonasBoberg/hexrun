// ================= MENU =================
function renderUnitPicker(){
  const grid=document.getElementById('unitGrid'); grid.innerHTML='';
  for(const t of UNIT_LIST){
    const d=UNIT_DEFS[t];
    const sprite=SPRITE_PATHS[t]?'<img class="unitArtwork" src="'+SPRITE_PATHS[t]+'" alt="">':'';
    const el=document.createElement('div'); el.className='unitCard'+(chosen.includes(t)?' sel':'');
    el.style.setProperty('--unit-color',d.color);
    el.tabIndex=0;
    el.setAttribute('role','button');
    el.setAttribute('aria-pressed',String(chosen.includes(t)));
    el.setAttribute('aria-label',t+'. '+d.desc);
    el.innerHTML=sprite
      +'<div class="badge">'+(chosen.includes(t)?'#'+(chosen.indexOf(t)+1):'')+'</div>'
      +'<div class="unitCardContent"><div class="name">'+t+'</div>'
      +'<div class="stats"><b>HP</b> '+d.hp+' · <b>SPD</b> '+d.speed+(d.attack?' · <b>ATK</b> '+d.attack:'')+(d.heal?' · <b>HEAL</b> '+d.heal:'')+(d.phaseRange?' · <b>PHASE</b> '+d.phaseRange:'')+'</div>'
      +'<div class="desc">'+d.desc+'</div></div>';
    el.onclick=()=>toggleChoose(t);
    el.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggleChoose(t); } };
    grid.appendChild(el);
  }
  document.getElementById('startBtn').disabled = chosen.length!==2;
  document.getElementById('pickHint').innerHTML = chosen.length===0
    ? 'Choose <b>two</b> units for the entire run.'
    : chosen.length===1 ? 'One more unit to go.' : 'Ready — click <b>Start Run</b>.';
}
let chosen=[];
function toggleChoose(t){
  const i=chosen.indexOf(t);
  if(i>=0) chosen.splice(i,1);
  else if(chosen.length<2) chosen.push(t);
  else chosen=[chosen[1],t];
  renderUnitPicker();
}
document.getElementById('startBtn').onclick=startRun;
document.getElementById('howBtn').onclick=openHelp;
document.getElementById('newRunBtn').onclick=()=>{ setScreen('menuScreen'); chosen=[]; renderUnitPicker(); };

function startRun(){
  if(chosen.length!==2) return;
  run=freshRun(chosen.slice());
  setScreen('gameScreen');
  startLevel(1);
}
