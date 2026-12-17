document.addEventListener('DOMContentLoaded', () => {
  const openAnchor = () => { if (location.hash === '#envios') { const details = document.getElementById('envios'); if (details) details.open = true; } };
  openAnchor(); window.addEventListener('hashchange', openAnchor);
  document.querySelectorAll('.top .nav-group').forEach(group => {
    group.addEventListener('toggle', () => {
      if (group.open) group.parentElement.querySelectorAll('.nav-group').forEach(other => { if (other !== group) other.open = false; });
    });
  });
  document.addEventListener('click', event => {
    document.querySelectorAll('.top .nav-group[open]').forEach(group => { if (!group.contains(event.target)) group.open = false; });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const active = document.querySelector('.top .nav-group[open]');
    if (active) { active.open = false; active.querySelector('summary').focus(); }
  });
});
