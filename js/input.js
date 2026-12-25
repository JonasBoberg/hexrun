// ================= INPUT =================
function canvasPos(e){
  const r=canvas.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const lx=(e.clientX-r.left)*(r.width? (canvas.width/dpr)/r.width : 1);
  const ly=(e.clientY-r.top)*(r.height? (canvas.height/dpr)/r.height : 1);
  return {x:lx, y:ly};
}
function hexFromEvent(e){
  const {x,y}=canvasPos(e);
  return pixelToHex(x-origin.x, y-origin.y);
}

const actionChoice=document.createElement('div');
actionChoice.className='actionChoice';
actionChoice.hidden=true;
actionChoice.setAttribute('role','group');
actionChoice.setAttribute('aria-labelledby','actionChoiceTitle');

const actionChoiceHeader=document.createElement('div');
actionChoiceHeader.className='actionChoiceHeader';
const actionChoiceTitle=document.createElement('span');
actionChoiceTitle.id='actionChoiceTitle';
actionChoiceTitle.textContent='Choose action';
const actionChoiceClose=document.createElement('button');
actionChoiceClose.className='actionChoiceClose';
actionChoiceClose.type='button';
actionChoiceClose.setAttribute('aria-label','Cancel action choice');
actionChoiceClose.textContent='×';
actionChoiceHeader.append(actionChoiceTitle,actionChoiceClose);

function createActionChoiceButton(action,label,description,shortcut,icon){
  const button=document.createElement('button');
  button.className='actionChoiceButton';
  button.type='button';
  button.dataset.action=action;
  button.setAttribute('aria-label',label+', '+description+'. Press '+shortcut+'.');
  const mark=document.createElement('span');
  mark.className='actionChoiceIcon';
  mark.setAttribute('aria-hidden','true');
  mark.textContent=icon;
  const copy=document.createElement('span');
  copy.className='actionChoiceCopy';
  const name=document.createElement('span');
  name.className='actionChoiceName';
  name.textContent=label;
  const detail=document.createElement('span');
  detail.className='actionChoiceDetail';
  detail.textContent=description;
  copy.append(name,detail);
  const keyHint=document.createElement('kbd');
  keyHint.textContent=shortcut;
  button.append(mark,copy,keyHint);
  button.addEventListener('click',()=>chooseActionChoice(action));
  return button;
}

const walkChoiceButton=createActionChoiceButton('walk','Walk','Move to hex','W','↗');
const abilityChoiceButton=createActionChoiceButton('ability','Ability','Use skill','A','✦');
actionChoice.append(actionChoiceHeader,walkChoiceButton,abilityChoiceButton);
const boardWrap=canvas.parentElement;
boardWrap.appendChild(actionChoice);
let pendingActionChoice=null;

function closeActionChoice(){
  pendingActionChoice=null;
  actionChoice.hidden=true;
}

function showActionChoice(unit,hex,event){
  pendingActionChoice={unit,hex:{...hex}};
  const speed=effectiveSpeed(unit);
  walkChoiceButton.querySelector('.actionChoiceDetail').textContent='Up to '+speed+' hexes';
  walkChoiceButton.setAttribute('aria-label','Walk, move up to '+speed+' hexes. Press W.');
  actionChoice.hidden=false;

  const bounds=boardWrap.getBoundingClientRect();
  const localX=event.clientX-bounds.left-boardWrap.clientLeft;
  const localY=event.clientY-bounds.top-boardWrap.clientTop;
  const width=actionChoice.offsetWidth;
  const height=actionChoice.offsetHeight;
  const minX=Math.min(width/2+8,boardWrap.clientWidth/2);
  const maxX=Math.max(minX,boardWrap.clientWidth-width/2-8);
  const x=Math.max(minX,Math.min(localX,maxX));
  const above=localY>height+16;

  actionChoice.style.left=x+'px';
  actionChoice.style.top=Math.max(8,localY+(above?-10:10))+'px';
  actionChoice.style.transform=above?'translate(-50%,-100%)':'translate(-50%,0)';
  walkChoiceButton.focus({preventScroll:true});
}

function chooseActionChoice(action){
  const pending=pendingActionChoice;
  closeActionChoice();
  if(!pending||!game||busy||game.turn!=='player'||(!game.levelCleared&&game.turnActionsUsed>=2)
    ||selectedUnit!==pending.unit||pending.unit.dead) return;

  const {unit,hex}=pending;
  if(action==='walk'&&canUseAction(unit,'walk')&&computeWalkable(unit).has(key(hex))){
    performMove(unit,hex);
  } else if(action==='ability'&&canUseAction(unit,'ability')&&computeAbility(unit).targets.has(key(hex))){
    performAbility(unit,hex);
  }
}

actionChoiceClose.addEventListener('click',closeActionChoice);
document.addEventListener('pointerdown',event=>{
  if(pendingActionChoice&&!actionChoice.contains(event.target)) closeActionChoice();
},true);

canvas.addEventListener('pointermove', e=>{
  if(!game||busy) return;
  const h=hexFromEvent(e);
  const u=unitAt(h.q,h.r);
  if(u && u.owner==='player' && !u.dead && (game.levelCleared||game.turnActionsUsed<2)){
    if(hoveredUnit!==u || hoveredEnemy){ hoveredUnit=u; hoveredEnemy=null; renderUnitCards(); }
  } else if(u && u.owner==='enemy' && !u.dead){
    if(hoveredEnemy!==u || hoveredUnit){ hoveredEnemy=u; hoveredUnit=null; renderUnitCards(); }
  } else if(hoveredUnit||hoveredEnemy){
    hoveredUnit=null; hoveredEnemy=null; renderUnitCards();
  }
});
canvas.addEventListener('pointerleave', ()=>{ if(hoveredUnit||hoveredEnemy){ hoveredUnit=null; hoveredEnemy=null; renderUnitCards(); } });

canvas.addEventListener('pointerdown', e=>{
  if(!game||busy) return; e.preventDefault();
  const h=hexFromEvent(e);
  const clicked=unitAt(h.q,h.r);
  const k=key(h);

  // Show a local choice when this hex is valid for both available actions.
  if(selectedUnit&&!selectedUnit.dead&&game.turn==='player'&&(game.levelCleared||game.turnActionsUsed<2)){
    const canWalk=canUseAction(selectedUnit,'walk')&&computeWalkable(selectedUnit).has(k);
    const canUseAbility=canUseAction(selectedUnit,'ability')&&computeAbility(selectedUnit).targets.has(k);
    if(canWalk&&canUseAbility){ showActionChoice(selectedUnit,h,e); return; }
    if(canWalk){ performMove(selectedUnit,{q:h.q,r:h.r}); return; }
    if(canUseAbility){ performAbility(selectedUnit,{q:h.q,r:h.r}); return; }
  }
  // Click your own (alive) unit to select it.
  if(clicked && clicked.owner==='player' && !clicked.dead && (game.levelCleared||game.turnActionsUsed<2)){
    selectedUnit=clicked; hoveredUnit=null; renderUnitCards(); return;
  }
  // Otherwise deselect.
  selectedUnit=null; renderUnitCards();
});

// buttons
document.getElementById('endTurnBtn').onclick=()=>{ if(!busy) endPlayerTurn(); };
document.getElementById('waitBtn').onclick=()=>{ if(selectedUnit&&!selectedUnit.dead&&canUseAction(selectedUnit,'wait')&&(!game.levelCleared&&game.turnActionsUsed<2)&&!busy) performWait(selectedUnit); };
document.getElementById('retreatBtn').onclick=()=>{ if(selectedUnit&&!selectedUnit.dead&&canUseAction(selectedUnit,'retreat')&&(!game.levelCleared&&game.turnActionsUsed<2)&&!busy) performRetreat(selectedUnit); };
document.getElementById('restartBtn').onclick=()=>{ if(confirm('Abandon this run and return to menu?')){ setScreen('menuScreen'); } };
document.getElementById('shopBtn').onclick=openShop;
document.getElementById('shopClose').onclick=closeShop;
document.getElementById('shopModal').addEventListener('click',e=>{ if(e.target.id==='shopModal') closeShop(); });
document.getElementById('mapBtn').onclick=openRouteMap;
document.getElementById('routeMapClose').onclick=closeRouteMap;
document.getElementById('routeMapModal').addEventListener('click',e=>{ if(e.target.id==='routeMapModal') closeRouteMap(); });
function openHelp(){
  helpOpener=document.activeElement;
  document.getElementById('howModal').classList.add('active');
  document.getElementById('howClose').focus();
}
function closeHelp(){
  document.getElementById('howModal').classList.remove('active');
  if(helpOpener&&helpOpener.focus) helpOpener.focus();
  helpOpener=null;
}
document.getElementById('helpBtn').onclick=openHelp;
document.getElementById('howClose').onclick=closeHelp;
document.getElementById('howModal').addEventListener('click',e=>{ if(e.target.id==='howModal') closeHelp(); });
let helpOpener=null;
document.addEventListener('keydown',e=>{
  if(pendingActionChoice){
    if(e.key==='Escape'){ e.preventDefault(); closeActionChoice(); }
    else if(e.key.toLowerCase()==='w'){ e.preventDefault(); chooseActionChoice('walk'); }
    else if(e.key.toLowerCase()==='a'){ e.preventDefault(); chooseActionChoice('ability'); }
    return;
  }
  if(e.key==='Escape'){
    const modal=document.getElementById('howModal');
    if(modal.classList.contains('active')) closeHelp();
    else if(document.getElementById('shopModal').classList.contains('active')) closeShop();
    else if(document.getElementById('routeMapModal').classList.contains('active')) closeRouteMap();
    else if(game){ selectedUnit=null; renderUnitCards(); }
    return;
  }
  if(e.target instanceof Element&&e.target.closest('button,[role="button"]')) return;
  const keyName=e.key.toLowerCase();
  if(keyName==='h'){ openHelp(); return; }
  if(!game||busy||game.turn!=='player') return;
  if(keyName==='1'||keyName==='2'){
    const unit=game.units[Number(keyName)-1];
    if(unit&&!unit.dead&&(game.levelCleared||game.turnActionsUsed<2)){
      selectedUnit=unit; hoveredUnit=null; hoveredEnemy=null;
      renderUnitCards(); renderHud();
    }
  } else if(e.code==='Space'){
    e.preventDefault(); endPlayerTurn();
  } else if(keyName==='w'){
    e.preventDefault(); document.getElementById('waitBtn').click();
  } else if(keyName==='r'){
    e.preventDefault(); document.getElementById('retreatBtn').click();
  }
});
