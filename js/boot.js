// ================= INIT =================
buildMap(); // needed so first render of menu doesn't crash if loop runs
renderUnitPicker();
requestAnimationFrame(loop);
window.addEventListener('resize', ()=>{ if(game) fitCanvas(); });
