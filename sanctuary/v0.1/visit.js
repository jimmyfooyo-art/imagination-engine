(() => {
  const byId = id => document.getElementById(id);
  const scene = document.querySelector('a-scene');
  const api = window.SanctuaryControls;
  const status = byId('status');
  const panel = byId('panel');
  const keys = ['wind','water','shelter','motion','navigation'];
  const names = {arrival:'Sheltered arrival',deck:'Observation deck',passage:'Passage to the sealed door'};
  function toggle(open) {
    panel.hidden = !open;
    byId('settings').setAttribute('aria-expanded',String(open));
    (open ? byId('close') : byId('settings')).focus();
  }
  function sync(state) {
    for (const key of keys) {
      const input = byId(key);
      if (input.type === 'range') input.value = state[key];
      else input.checked = state[key];
    }
    for (const button of document.querySelectorAll('[data-station]')) {
      button.disabled = !state.navigation && button.dataset.station !== 'arrival';
      button.setAttribute('aria-pressed',String(button.dataset.station === state.station));
    }
    byId('station-name').textContent = names[state.station];
    byId('stone').textContent = state.glowing ? 'Dim the stone' : 'Light the stone';
  }
  byId('settings').onclick = () => toggle(panel.hidden);
  byId('close').onclick = () => toggle(false);
  document.addEventListener('keydown',event => {if(event.key === 'Escape' && !panel.hidden) toggle(false);});
  for (const key of keys) {
    const input = byId(key);
    input.oninput = () => api.set(key,input.type === 'range' ? input.value : input.checked);
  }
  document.querySelectorAll('[data-station]').forEach(button => button.onclick = () => api.go(button.dataset.station));
  byId('stone').onclick = () => api.touchStone();
  byId('recall').onclick = () => api.resetStone();
  document.addEventListener('sanctuary-change',event => sync(event.detail));
  sync(api.state);
  async function ready() {
    status.textContent = 'Drag to look around. Open Visit controls to uncover the view.';
    try {
      if (await navigator.xr?.isSessionSupported('immersive-vr')) {
        byId('enter').hidden = false;
        status.textContent = 'Start seated or standing. The cliff screen opens when you choose.';
      }
    } catch {status.textContent = 'Desktop view ready. Immersive VR needs a secure headset browser.';}
  }
  byId('enter').onclick = async () => {
    try {await scene.enterVR();}
    catch {status.textContent = 'VR entry was declined or interrupted. You can try again.';}
  };
  scene.hasLoaded ? ready() : scene.addEventListener('loaded',ready,{once:true});
  scene.addEventListener('enter-vr',() => byId('interface').hidden = true);
  scene.addEventListener('exit-vr',() => byId('interface').hidden = false);
})();
