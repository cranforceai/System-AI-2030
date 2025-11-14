// v5.2 – Add/Edit/Delete with confirm(), LocalStorage, roles
const $ = (s,d=document)=>d.querySelector(s);
const $$ = (s,d=document)=>Array.from(d.querySelectorAll(s));

const state = {
  user: null,
  data: {
    budowy: [
      { id:1, nazwa:"Budowa A", lokalizacja:"Warszawa", kierownik:"kierownik", status:"aktywny" },
      { id:2, nazwa:"Budowa B", lokalizacja:"Piaseczno", kierownik:"kierownik", status:"aktywny" }
    ],
    operatorzy: [
      { id:1, login:"operator1", imie:"Jan", nazwisko:"Kowalski", budowa:1, rola:"operator" },
      { id:2, login:"operator2", imie:"Adam", nazwisko:"Nowak", budowa:1, rola:"operator" },
      { id:3, login:"operator3", imie:"Piotr", nazwisko:"Wiśniewski", budowa:2, rola:"operator" }
    ],
    raporty: [],
    finanse: []
  }
};

let editCtx = { type:null, id:null };

const USERS = [
  { role:"admin", login:"admin", pass:"admin123", name:"Administrator" },
  { role:"kierownik", login:"kierownik", pass:"kier123", name:"Kierownik Budowy" },
  { role:"operator", login:"operator1", pass:"op123", name:"Operator 1", operatorId:1 },
  { role:"operator", login:"operator2", pass:"op123", name:"Operator 2", operatorId:2 },
  { role:"operator", login:"operator3", pass:"op123", name:"Operator 3", operatorId:3 },
  { role:"finanse", login:"finanse", pass:"money123", name:"Dział Finansów" },
];

const LS_KEY = "system2030_offline_v52";
const saved = localStorage.getItem(LS_KEY);
if(saved){ try{ Object.assign(state.data, JSON.parse(saved)); }catch(e){} }
function persist(){ localStorage.setItem(LS_KEY, JSON.stringify(state.data)); }

function tick(){ $("#clock").textContent = new Date().toLocaleString("pl-PL"); }
setInterval(tick, 1000); tick();

$("#prefill").addEventListener("click", ()=>{
  const role = $("#role").value;
  const map = { admin:["admin","admin123"], kierownik:["kierownik","kier123"], operator:["operator1","op123"], finanse:["finanse","money123"] };
  $("#login").value = map[role][0]; $("#password").value = map[role][1];
});

$("#loginForm").addEventListener("submit",(e)=>{
  e.preventDefault();
  const role = $("#role").value, login=$("#login").value.trim(), pass=$("#password").value.trim();
  const user = USERS.find(u=>u.role===role && u.login===login && u.pass===pass);
  if(!user) return alert("Błędny login/hasło");
  state.user = user;
  $("#loginView").classList.add("hidden");
  $(".content").classList.remove("hidden");
  $("#roleTag").textContent = `Zalogowany: ${user.name}`;
  renderView("dashboard"); applyRole();
});

$("#logout").addEventListener("click", ()=>{ state.user=null; $(".content").classList.add("hidden"); $("#loginView").classList.remove("hidden"); $("#roleTag").textContent="Gość"; $$(".nav-btn").forEach(b=>b.classList.remove("active")); });

function applyRole(){
  const role = state.user?.role;
  const map = { admin:["dashboard","budowy","operatorzy","raporty","finanse","ustawienia"], kierownik:["dashboard","budowy","operatorzy","raporty","ustawienia"], operator:["dashboard","raporty"], finanse:["dashboard","finanse"] };
  const allowed = new Set(map[role]||[]);
  $$("#nav .nav-btn").forEach(b=>{ const v=b.dataset.view; if(!v)return; b.style.display = allowed.has(v) ? "block":"none"; });
}

$("#nav").addEventListener("click",(e)=>{
  const btn = e.target.closest(".nav-btn"); if(!btn) return;
  const v = btn.dataset.view; if(!v) return;
  $$(".nav-btn").forEach(b=>b.classList.remove("active")); btn.classList.add("active");
  renderView(v);
});

function renderView(v){
  $("#crumbs").textContent = v.charAt(0).toUpperCase()+v.slice(1);
  const role = state.user?.role;
  const el = $("#content");

  if(v==="dashboard"){
    el.innerHTML = `
      <div class="card"><h2>Podsumowanie</h2>
        <div class="kpis">
          <div class="kpi"><div class="val">${state.data.budowy.length}</div><div class="lbl">Budowy</div></div>
          <div class="kpi"><div class="val">${state.data.operatorzy.length}</div><div class="lbl">Operatorzy</div></div>
          <div class="kpi"><div class="val">${state.data.raporty.length}</div><div class="lbl">Raporty</div></div>
          <div class="kpi"><div class="val">${state.data.finanse.length}</div><div class="lbl">Pozycje finansowe</div></div>
        </div>
      </div>`; return;
  }

  if(v==="budowy"){
    const canEdit = role==="admin";
    const rows = state.data.budowy
      .filter(b=> role==="kierownik" ? b.kierownik==="kierownik" : true)
      .map(b=>`<tr>
        <td>${b.id}</td><td>${b.nazwa}</td><td>${b.lokalizacja}</td><td>${b.status}</td>
        <td>${canEdit ? `<button class="btn" data-edytuj-b="${b.id}">✏️ Edytuj</button> <button class="btn danger" data-usun-b="${b.id}">🗑️ Usuń</button>` : "-"}</td>
      </tr>`).join("");
    el.innerHTML = `
      ${canEdit ? `
      <div class="card"><h2>${(editCtx.type==="budowy"?"Edytuj budowę":"Dodaj budowę")}</h2>
        <div class="row"><label>Nazwa</label><input id="b_n"/></div>
        <div class="row"><label>Lokalizacja</label><input id="b_l"/></div>
        <div class="actions"><button class="primary" id="b_save">${editCtx.type==="budowy"?"Zapisz zmiany":"Dodaj"}</button>
        ${editCtx.type==="budowy"?`<button class="ghost" id="b_cancel" type="button">Anuluj</button>`:""}</div>
      </div>` : ""}
      <div class="card"><h2>Lista budów</h2>
        <table class="table"><thead><tr><th>ID</th><th>Nazwa</th><th>Lokalizacja</th><th>Status</th><th>Akcje</th></tr></thead>
        <tbody>${rows || "<tr><td colspan=5>Brak danych</td></tr>"}</tbody></table>
      </div>`;
    if(canEdit){
      const bN=$("#b_n"), bL=$("#b_l");
      if(editCtx.type==="budowy"&&editCtx.id!=null){
        const rec=state.data.budowy.find(x=>x.id===editCtx.id); if(rec){ bN.value=rec.nazwa; bL.value=rec.lokalizacja; }
      }
      $("#b_save").addEventListener("click", ()=>{
        const nazwa=bN.value.trim(), lokalizacja=bL.value.trim();
        if(!nazwa) return alert("Podaj nazwę budowy");
        if(editCtx.type==="budowy" && editCtx.id!=null){
          const i=state.data.budowy.findIndex(x=>x.id===editCtx.id);
          if(i>-1){ state.data.budowy[i].nazwa=nazwa; state.data.budowy[i].lokalizacja=lokalizacja; }
          editCtx={type:null,id:null};
        } else {
          const id=state.data.budowy.length? Math.max(...state.data.budowy.map(x=>x.id))+1 : 1;
          state.data.budowy.push({ id, nazwa, lokalizacja, kierownik:"kierownik", status:"aktywny" });
        }
        persist(); renderView("budowy");
      });
      if($("#b_cancel")) $("#b_cancel").addEventListener("click", ()=>{ editCtx={type:null,id:null}; renderView("budowy"); });
      $("#content").addEventListener("click",(e)=>{
        const ed=e.target.closest("[data-edytuj-b]"); const rm=e.target.closest("[data-usun-b]");
        if(ed){ editCtx={type:"budowy", id:Number(ed.dataset.edytujB)}; renderView("budowy"); }
        if(rm){ const id=Number(rm.dataset.usunB); if(confirm("Na pewno usunąć tę budowę?")){ state.data.budowy = state.data.budowy.filter(x=>x.id!==id); persist(); if(editCtx.type==="budowy"&&editCtx.id===id) editCtx={type:null,id:null}; renderView("budowy"); } }
      }, { once:true });
    }
    return;
  }

  if(v==="operatorzy"){
    const canEdit = role==="admin" || role==="kierownik";
    const rows = state.data.operatorzy
      .filter(o=> role==="kierownik" ? state.data.budowy.find(b=>b.id===o.budowa)?.kierownik==="kierownik" : true)
      .map(o=>`<tr>
        <td>${o.id}</td><td>${o.login}</td><td>${o.imie} ${o.nazwisko||""}</td><td>Budowa ${o.budowa}</td><td>${o.rola}</td>
        <td>${canEdit ? `<button class="btn" data-edytuj-o="${o.id}">✏️ Edytuj</button> <button class="btn danger" data-usun-o="${o.id}">🗑️ Usuń</button>` : "-"}</td>
      </tr>`).join("");
    el.innerHTML = `
      ${canEdit ? `
      <div class="card"><h2>${(editCtx.type==="operatorzy"?"Edytuj operatora":"Dodaj operatora")}</h2>
        <div class="row"><label>Login</label><input id="o_login"/></div>
        <div class="row"><label>Imię</label><input id="o_imie"/></div>
        <div class="row"><label>Nazwisko</label><input id="o_naz"/></div>
        <div class="row"><label>Budowa (ID)</label><input id="o_budowa" type="number" min="1"/></div>
        <div class="actions"><button class="primary" id="o_save">${editCtx.type==="operatorzy"?"Zapisz zmiany":"Dodaj operatora"}</button>
        ${editCtx.type==="operatorzy"?`<button class="ghost" id="o_cancel" type="button">Anuluj</button>`:""}</div>
      </div>` : ""}
      <div class="card"><h2>Lista operatorów</h2>
        <table class="table"><thead><tr><th>ID</th><th>Login</th><th>Imię i nazwisko</th><th>Budowa</th><th>Rola</th><th>Akcje</th></tr></thead>
        <tbody>${rows || "<tr><td colspan=6>Brak danych</td></tr>"}</tbody></table>
      </div>`;
    if(canEdit){
      const oL=$("#o_login"), oI=$("#o_imie"), oN=$("#o_naz"), oB=$("#o_budowa");
      if(editCtx.type==="operatorzy"&&editCtx.id!=null){
        const rec=state.data.operatorzy.find(x=>x.id===editCtx.id);
        if(rec){ oL.value=rec.login; oI.value=rec.imie; oN.value=rec.nazwisko||""; oB.value=rec.budowa; }
      }
      $("#o_save").addEventListener("click", ()=>{
        const login=oL.value.trim(), imie=oI.value.trim(), nazw=oN.value.trim(), budowa=Number(oB.value||"0");
        if(!login || !imie || !budowa) return alert("Login, Imię, Budowa są wymagane");
        if(editCtx.type==="operatorzy"&&editCtx.id!=null){
          const i=state.data.operatorzy.findIndex(x=>x.id===editCtx.id);
          if(i>-1){ state.data.operatorzy[i].login=login; state.data.operatorzy[i].imie=imie; state.data.operatorzy[i].nazwisko=nazw; state.data.operatorzy[i].budowa=budowa; }
          editCtx={type:null,id:null};
        } else {
          const id=state.data.operatorzy.length? Math.max(...state.data.operatorzy.map(x=>x.id))+1 : 1;
          state.data.operatorzy.push({ id, login, imie, nazwisko:nazw, budowa, rola:"operator" });
        }
        persist(); renderView("operatorzy");
      });
      if($("#o_cancel")) $("#o_cancel").addEventListener("click", ()=>{ editCtx={type:null,id:null}; renderView("operatorzy"); });
      $("#content").addEventListener("click",(e)=>{
        const ed=e.target.closest("[data-edytuj-o]"); const rm=e.target.closest("[data-usun-o]");
        if(ed){ editCtx={type:"operatorzy", id:Number(ed.dataset.edytujO)}; renderView("operatorzy"); }
        if(rm){ const id=Number(rm.dataset.usunO); if(confirm("Na pewno usunąć operatora?")){ state.data.operatorzy = state.data.operatorzy.filter(x=>x.id!==id); persist(); if(editCtx.type==="operatorzy"&&editCtx.id===id) editCtx={type:null,id:null}; renderView("operatorzy"); } }
      }, { once:true });
    }
    return;
  }

  if(v==="raporty"){
    const role = state.user?.role;
    const myOpId = state.user?.operatorId;
    const canAdd = ["operator","kierownik","admin"].includes(role);
    const list = state.data.raporty
      .filter(r=>{
        if(role==="operator") return r.operatorId===myOpId;
        if(role==="kierownik"){
          const op = state.data.operatorzy.find(o=>o.id===r.operatorId);
          const b = op && state.data.budowy.find(x=>x.id===op.budowa);
          return b?.kierownik==="kierownik";
        }
        return true;
      })
      .map(r=>`<tr>
        <td>${r.id}</td><td>${r.operator}</td><td>${r.godziny}</td><td>${r.notatki||""}</td><td>${new Date(r.data).toLocaleString("pl-PL")}</td>
        <td>${canAdd ? `<button class="btn" data-edytuj-r="${r.id}">✏️ Edytuj</button> <button class="btn danger" data-usun-r="${r.id}">🗑️ Usuń</button>` : "-"}</td>
      </tr>`).join("");
    el.innerHTML = `
      ${canAdd ? `
      <div class="card"><h2>${(editCtx.type==="raporty"?"Edytuj raport":"Dodaj raport")}</h2>
        <div class="row"><label>Operator</label><input id="r_op" placeholder="login lub ID"/></div>
        <div class="row"><label>Godziny</label><input id="r_h" type="number" min="0" step="0.5"/></div>
        <div class="row"><label>Notatki</label><textarea id="r_n" rows="3"></textarea></div>
        <div class="actions"><button class="primary" id="r_save">${editCtx.type==="raporty"?"Zapisz zmiany":"Zapisz raport"}</button>
        ${editCtx.type==="raporty"?`<button class="ghost" id="r_cancel" type="button">Anuluj</button>`:""}</div>
      </div>` : ""}
      <div class="card"><h2>Raporty</h2>
        <table class="table"><thead><tr><th>ID</th><th>Operator</th><th>Godziny</th><th>Notatki</th><th>Data</th><th>Akcje</th></tr></thead>
        <tbody>${list || "<tr><td colspan=6>Brak raportów</td></tr>"}</tbody></table>
      </div>`;
    if(canAdd){
      const rOp=$("#r_op"), rH=$("#r_h"), rN=$("#r_n");
      if(role==="operator"){ const op = state.data.operatorzy.find(o=>o.id===myOpId); if(op) rOp.value = op.login; }
      if(editCtx.type==="raporty"&&editCtx.id!=null){
        const rec=state.data.raporty.find(x=>x.id===editCtx.id);
        if(rec){ rOp.value=rec.operator; rH.value=rec.godziny; rN.value=rec.notatki||""; }
      }
      $("#r_save").addEventListener("click", ()=>{
        const op=rOp.value.trim(), godz=parseFloat(rH.value||"0"), notatki=rN.value.trim();
        let opObj = state.data.operatorzy.find(o=>o.login===op) || state.data.operatorzy.find(o=>String(o.id)===op);
        if(!opObj && role==="operator") opObj = state.data.operatorzy.find(o=>o.id===myOpId);
        if(!opObj) return alert("Nie znaleziono operatora");
        if(editCtx.type==="raporty"&&editCtx.id!=null){
          const i=state.data.raporty.findIndex(x=>x.id===editCtx.id);
          if(i>-1){ state.data.raporty[i].operator=opObj.login; state.data.raporty[i].operatorId=opObj.id; state.data.raporty[i].godziny=godz; state.data.raporty[i].notatki=notatki; }
          editCtx={type:null,id:null};
        } else {
          const id=state.data.raporty.length? Math.max(...state.data.raporty.map(x=>x.id))+1 : 1;
          state.data.raporty.push({ id, operator:opObj.login, operatorId:opObj.id, godziny:godz, notatki, data:new Date().toISOString() });
        }
        persist(); renderView("raporty");
      });
      if($("#r_cancel")) $("#r_cancel").addEventListener("click", ()=>{ editCtx={type:null,id:null}; renderView("raporty"); });
      $("#content").addEventListener("click",(e)=>{
        const ed=e.target.closest("[data-edytuj-r]"); const rm=e.target.closest("[data-usun-r]");
        if(ed){ editCtx={type:"raporty", id:Number(ed.dataset.edytujR)}; renderView("raporty"); }
        if(rm){ const id=Number(rm.dataset.usunR); if(confirm("Na pewno usunąć raport?")){ state.data.raporty = state.data.raporty.filter(x=>x.id!==id); persist(); if(editCtx.type==="raporty"&&editCtx.id===id) editCtx={type:null,id:null}; renderView("raporty"); } }
      }, { once:true });
    }
    return;
  }

  if(v==="finanse"){
    const role = state.user?.role;
    if(!(role==="admin" || role==="finanse")){ $("#content").innerHTML = `<div class="card"><h2>Finanse</h2><p class="muted">Brak uprawnień.</p></div>`; return; }
    const rows = state.data.finanse.map(f=>`<tr>
      <td>${f.id}</td><td>${f.wykonawca}</td><td>${(+f.kwota).toFixed(2)}</td><td>${(+f.koszt).toFixed(2)}</td><td>${((+f.kwota)-(+f.koszt)).toFixed(2)}</td>
      <td><button class="btn" data-edytuj-f="${f.id}">✏️ Edytuj</button> <button class="btn danger" data-usun-f="${f.id}">🗑️ Usuń</button></td>
    </tr>`).join("");
    el.innerHTML = `
      <div class="card"><h2>${(editCtx.type==="finanse"?"Edytuj pozycję finansową":"Dodaj pozycję finansową")}</h2>
        <div class="row"><label>Wykonawca</label><input id="f_w"/></div>
        <div class="row"><label>Kwota [PLN]</label><input id="f_k" type="number" step="0.01"/></div>
        <div class="row"><label>Koszt [PLN]</label><input id="f_c" type="number" step="0.01"/></div>
        <div class="actions"><button class="primary" id="f_save">${editCtx.type==="finanse"?"Zapisz zmiany":"Zapisz"}</button>
        ${editCtx.type==="finanse"?`<button class="ghost" id="f_cancel" type="button">Anuluj</button>`:""}</div>
      </div>
      <div class="card"><h2>Pozycje finansowe</h2>
        <table class="table"><thead><tr><th>ID</th><th>Wykonawca</th><th>Kwota</th><th>Koszt</th><th>Zysk</th><th>Akcje</th></tr></thead>
        <tbody>${rows || "<tr><td colspan=6>Brak pozycji</td></tr>"}</tbody></table>
      </div>`;
    const fW=$("#f_w"), fK=$("#f_k"), fC=$("#f_c");
    if(editCtx.type==="finanse"&&editCtx.id!=null){
      const rec=state.data.finanse.find(x=>x.id===editCtx.id);
      if(rec){ fW.value=rec.wykonawca; fK.value=rec.kwota; fC.value=rec.koszt; }
    }
    $("#f_save").addEventListener("click", ()=>{
      const w=fW.value.trim(), k=parseFloat(fK.value||"0"), c=parseFloat(fC.value||"0");
      if(!w) return alert("Podaj wykonawcę");
      if(editCtx.type==="finanse"&&editCtx.id!=null){
        const i=state.data.finanse.findIndex(x=>x.id===editCtx.id);
        if(i>-1){ state.data.finanse[i].wykonawca=w; state.data.finanse[i].kwota=k; state.data.finanse[i].koszt=c; }
        editCtx={type:null,id:null};
      } else {
        const id=state.data.finanse.length? Math.max(...state.data.finanse.map(x=>x.id))+1 : 1;
        state.data.finanse.push({ id, wykonawca:w, kwota:k, koszt:c });
      }
      persist(); renderView("finanse");
    });
    if($("#f_cancel")) $("#f_cancel").addEventListener("click", ()=>{ editCtx={type:null,id:null}; renderView("finanse"); });
    $("#content").addEventListener("click",(e)=>{
      const ed=e.target.closest("[data-edytuj-f]"); const rm=e.target.closest("[data-usun-f]");
      if(ed){ editCtx={type:"finanse", id:Number(ed.dataset.edytujF)}; renderView("finanse"); }
      if(rm){ const id=Number(rm.dataset.usunF); if(confirm("Na pewno usunąć pozycję finansową?")){ state.data.finanse = state.data.finanse.filter(x=>x.id!==id); persist(); if(editCtx.type==="finanse"&&editCtx.id===id) editCtx={type:null,id:null}; renderView("finanse"); } }
    }, { once:true });
    return;
  }

  if(v==="ustawienia"){
    el.innerHTML = `
      <div class="card"><h2>Ustawienia</h2>
        <div class="actions">
          <button class="btn" id="exportBtn">Eksport danych (JSON)</button>
          <button class="btn danger" id="resetBtn">Reset danych (LocalStorage)</button>
        </div>
        <div class="row"><input type="file" id="importFile" accept="application/json"/></div>
        <p class="muted tiny">Dane są przechowywane lokalnie (LocalStorage). Eksport/Import pozwala przenieść je między komputerami.</p>
      </div>`;
    $("#exportBtn").addEventListener("click", ()=>{
      const blob = new Blob([JSON.stringify(state.data,null,2)], {type:"application/json"});
      const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href=url; a.download="system2030_offline_v52_export.json"; a.click();
      setTimeout(()=>URL.revokeObjectURL(url), 400);
    });
    $("#importFile").addEventListener("change",(e)=>{
      const f=e.target.files[0]; if(!f) return;
      const r=new FileReader(); r.onload=()=>{ try{ const obj=JSON.parse(r.result); state.data=obj; persist(); alert("Zaimportowano."); renderView("dashboard"); }catch(err){ alert("Błędny plik."); } }; r.readAsText(f);
    });
    $("#resetBtn").addEventListener("click", ()=>{ if(confirm("Wyczyścić lokalne dane?")){ localStorage.removeItem(LS_KEY); location.reload(); } });
    return;
  }
}

$(".content").classList.add("hidden");
try{ fetch("/api/test",{cache:"no-store"}).then(r=>r.ok&&console.log("Backend: OK")).catch(()=>console.log("Backend offline-only")); }catch(e){};
