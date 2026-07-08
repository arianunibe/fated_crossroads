(function(){
  const depth = location.pathname.includes("/") && !location.pathname.endsWith("index.html") && document.querySelector('.content') ? "../" : "";
  // detect base path: if we're inside a category subfolder, search-index.json is one level up
  const inSubfolder = /\/(characters|npcs|factions|places|geography|deities|creatures|items|lore|calendar|quests|sources|timeline)\//.test(location.pathname);
  const base = inSubfolder ? "../" : "";

  let INDEX = null;
  fetch(base + "search-index.json").then(r => r.json()).then(data => { INDEX = data; }).catch(()=>{});

  function highlight(text, q){
    if(!q) return text;
    try{
      const re = new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ")", "ig");
      return text.replace(re, "<mark>$1</mark>");
    }catch(e){ return text; }
  }

  function render(results, box, q){
    if(!results.length){
      box.innerHTML = '<div class="search-empty">Keine Treffer.</div>';
      box.classList.add("show");
      return;
    }
    box.innerHTML = results.slice(0, 25).map(r => {
      const href = base + r.href;
      return `<a class="search-result" href="${href}">
        <span class="sr-title">${highlight(r.title, q)}</span><span class="sr-cat">${r.cat_label}</span>
        <span class="sr-snippet">${highlight(r.snippet, q)}</span>
      </a>`;
    }).join("");
    box.classList.add("show");
  }

  function wireSearch(input, box){
    if(!input) return;
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      if(!q || !INDEX){ box.classList.remove("show"); box.innerHTML=""; return; }
      const results = INDEX.filter(r => r.text.includes(q));
      render(results, box, q);
    });
    document.addEventListener("click", (e) => {
      if(!box.contains(e.target) && e.target !== input){ box.classList.remove("show"); }
    });
    input.addEventListener("focus", () => { if(input.value.trim()) box.classList.add("show"); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("#searchInput").forEach(input => {
      const box = input.parentElement.querySelector("#searchResults");
      wireSearch(input, box);
    });
    const toggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");
    if(toggle && sidebar){
      toggle.addEventListener("click", () => sidebar.classList.toggle("open"));
    }
  });
})();
