// ================= HUD / UI =================
function setScreen(id){
  for(const s of document.querySelectorAll('.screen')) s.classList.remove('active');
  document.getElementById(id).classList.add('active');
}
function pushLog(who, msg){
  if(!game) return;
  game.log.push({who,msg});
  const el=document.getElementById('lastEvent'); if(!el) return;
  el.innerHTML='<b class="'+(who==='p'?'p':'e')+'">'+(who==='p'?'▸':'✕')+'</b> '+msg;
}
function renderHud(){
  document.getElementById('lvl').textContent=game.level;
  document.getElementById('worldName').textContent=game.world.name;
  document.getElementById('turnNumber').textContent=game.turnNumber;
  document.getElementById('depth').textContent=run.depth;
  document.getElementById('runTurns').textContent=run.turns;
  document.getElementById('runKills').textContent=run.kills;
  document.getElementById('runCoins').textContent=run.coins;
  const objective=document.querySelector('.objectivePill b');
  if(objective) objective.textContent=game.levelCleared?'Walk to a door':'Defeat every enemy';
  const tp=document.getElementById('turnPill');
  tp.textContent = game.turn==='player'?'Your turn':'Enemy turn…';
  tp.className = 'pill '+(game.turn==='player'?'turnPlayer':'turnEnemy');
  document.getElementById('actionsLeft').textContent=actionsRemaining();
  document.getElementById('endTurnBtn').disabled=busy||game.turn!=='player'||game.levelCleared;
}
const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
function unitCardHTML(u){
  const cls = (u.dead?'dead ':'')+(u===selectedUnit?'active':'');
  const typeClass=u.type==='Riftling'?' riftling':'';
  const frac=Math.max(0,u.hp/u.maxHp);
  const used=u.dead?[]:[...u.usedActions].filter(type=>!canUseAction(u,type)).map(cap1);
  const usedTxt = used.length? 'used '+used.join('/') : 'ready';
  const sprite=SPRITE_PATHS[u.type]?'<img src="'+SPRITE_PATHS[u.type]+'" alt="">':'';
  const stat=u.attack?'ATK '+u.attack:u.heal?'HEAL '+u.heal:'SPECIAL';
  return '<div class="uCard '+cls+typeClass+'">'
    +'<div class="ug" style="color:'+u.color+'">'+sprite+'<span class="unitGlyph">'+u.glyph+'</span></div>'
    +'<div class="ui"><div class="un">'+u.type+(u.dead?' (down)':'')+' <span class="muted" style="font-size:.68rem;font-weight:400">HP '+Math.max(0,u.hp)+'/'+u.maxHp+' · SPD '+effectiveSpeed(u)+' · '+stat+(u.shield?' · 🛡':'')+' · '+usedTxt+'</span></div>'
    +'<div class="hpbar" style="margin-top:3px"><i style="width:'+(frac*100)+'%"></i></div></div></div>';
}
function enemyCardHTML(e){
  const d=ENEMY_DEFS[e.type];
  const frac=Math.max(0,e.hp/e.maxHp);
  const cls=(e.dead?'dead ':'')+(e===hoveredEnemy?'active':'');
  return '<div class="uCard enemy '+cls+'">'
    +'<div class="ug" style="color:'+e.color+'"><img src="'+SPRITE_PATHS[e.type]+'" alt=""><span class="unitGlyph">'+e.glyph+'</span></div>'
    +'<div class="ui"><div class="un">'+d.name+(e.dead?' (down)':'')+' <span class="muted" style="font-size:.68rem;font-weight:400">HP '+Math.max(0,e.hp)+'/'+e.maxHp+' · ATK '+e.attack+' · RNG '+e.range+' · SPD '+effectiveSpeed(e)+(e.shield?' · 🛡':'')+'</span></div>'
    +'<div class="hpbar" style="margin-top:3px"><i style="width:'+(frac*100)+'%"></i></div></div></div>';
}
function renderEnemyCards(){
  const el=document.getElementById('enemyCards'); if(!el) return;
  el.innerHTML = game.enemies.length ? game.enemies.map(enemyCardHTML).join('') : '<div class="muted" style="font-size:.78rem">None left.</div>';
  el.querySelectorAll('.uCard.enemy').forEach((card,index)=>{
    card.addEventListener('mouseenter',()=>{
      const enemy=game.enemies[index];
      if(enemy.dead||busy||game.turn!=='player') return;
      hoveredEnemy=enemy; hoveredUnit=null; renderSelectedInfo();
    });
    card.addEventListener('mouseleave',()=>{
      if(hoveredEnemy===game.enemies[index]){
        hoveredEnemy=null;
        renderSelectedInfo();
      }
    });
  });
}
function renderUnitCards(){
  const unitList=document.getElementById('unitCards');
  unitList.innerHTML = game.units.map(unitCardHTML).join('');
  unitList.querySelectorAll('.uCard').forEach((card,index)=>{
    const unit=game.units[index];
    card.tabIndex=unit.dead?-1:0;
    card.setAttribute('role','button');
    card.setAttribute('aria-label','Select '+unit.type+(unit.dead?', down':''));
    card.setAttribute('aria-pressed',String(unit===selectedUnit));
    const select=()=>{
      if(unit.dead||busy||game.turn!=='player'||(!game.levelCleared&&game.turnActionsUsed>=2)) return;
      selectedUnit=unit; hoveredUnit=null; hoveredEnemy=null;
      renderUnitCards(); renderHud();
    };
    card.addEventListener('click',select);
    card.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){ e.preventDefault(); select(); }
    });
  });
  renderEnemyCards();
  renderSelectedInfo();
}
function renderSelectedInfo(){
  const si=document.getElementById('selInfo');
  const u=hoveredEnemy?null:(selectedUnit||hoveredUnit);
  if(u && u.owner==='player' && !u.dead){
    const avail=[];
    if(canUseAction(u,'walk')) avail.push('Walk');
    const riftlingAbilityLocked=u.type==='Riftling'&&!otherPlayer(u);
    if(canUseAction(u,'ability')&&!riftlingAbilityLocked) avail.push('Ability');
    if(canUseAction(u,'wait')) avail.push('Wait');
    if(canUseAction(u,'retreat')) avail.push('Retreat');
    const left = game.levelCleared?'Unlimited movement':(2-game.turnActionsUsed)+' action'+(2-game.turnActionsUsed===1?'':'s')+' left this turn';
    si.innerHTML='<b>'+u.type+'</b><br>'+UNIT_DEFS[u.type].desc
      +'<br><span class="muted">Blue=walk · Red=ability · Orange=hit. '+left+'. '
      +(game.levelCleared?'Walk to an unlocked door.':(2-game.turnActionsUsed<=0?'End turn to continue.':(avail.length?'Available: '+avail.join(', '):'')))+'</span>'
      +(riftlingAbilityLocked?'<br><span class="muted">Void Line is unavailable while your teammate is down.</span>':'');
  }
  else if(hoveredEnemy && !hoveredEnemy.dead){
    const e=hoveredEnemy, d=ENEMY_DEFS[e.type];
    si.innerHTML='<b style="color:'+e.color+'">'+d.name+'</b> <span class="muted">('+e.type+')</span><br>'
      +'<span class="muted">HP '+Math.max(0,e.hp)+'/'+e.maxHp+' · ATK '+e.attack+' · RNG '+e.range+' · SPD '+effectiveSpeed(e)+(e.shield?' · 🛡':'')+'</span><br>'
      +'<span class="muted">Red hexes = attack range. Moves toward the nearest player and strikes when in range.</span>';
  }
  else si.innerHTML='Click or hover one of your units. Hover an enemy to see its stats & threat range.';
  const canAct=!!u&&u.owner==='player'&&!u.dead&&game.turn==='player'&&!busy&&(game.levelCleared||game.turnActionsUsed<2);
  document.getElementById('waitBtn').disabled=!canAct||!canUseAction(u,'wait');
  document.getElementById('retreatBtn').disabled=!canAct||!canUseAction(u,'retreat');
}
