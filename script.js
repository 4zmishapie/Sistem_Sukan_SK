const API_URL="https://script.google.com/macros/s/AKfycbxrsLzt0sqiO7_jx9xZxQiaX89RWH8Io0paJr19V1uQe91y-51lvQ6cDp2pELJcoZc/exec";
const KATEGORI_LIST=["B10","B11","B12","L10","P10","L11","P11","L12","P12","Terbuka"],CACHE="sukan_cache_v3",SESSION="sukan_session_v3";
let state={rumahSukan:[],peserta:[],acara:[],penyertaanAcara:[],keputusan:[],tetapanMarkah:{pertama:5,kedua:3,ketiga:2,keempat:1},csvValidData:[],mode:null};
const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));

async function apiRequest(action,payload={}){
  if(API_URL.includes("PASTE_GOOGLE"))throw new Error("API_URL belum dimasukkan.");
  let r=await fetch(API_URL,{method:"POST",redirect:"follow",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,...payload})}),t=await r.text(),j;
  try{j=JSON.parse(t)}catch(e){throw new Error("Respons bukan JSON. Semak Web App URL.\n"+t.slice(0,200))}
  if(!j.success)throw new Error(j.message||"Ralat API");
  return j.data
}

function showLoading(t){$("loadingOverlay").style.display="flex";$("loadingText").textContent=t||"Memuatkan"}
function hideLoading(){$("loadingOverlay").style.display="none"}
function showAlert(m,type="success"){let d=document.createElement("div");d.className="alert alert-"+type;d.innerHTML=`<span>${esc(m)}</span><button class="alert-close" onclick="this.parentElement.remove()">✕</button>`;$("alertContainer").appendChild(d);setTimeout(()=>d.remove(),5000)}
function openModal(id){$(id).classList.add("open")}
function closeModal(id){$(id).classList.remove("open")}
function setStatus(s){$("statusDot").className="status-dot "+s;$("statusText").textContent=s=="online"?"Dalam Talian":"Gagal Sambung"}
function getRumahById(id){return state.rumahSukan.find(x=>String(x.id)==String(id))}
function getPesertaById(id){return state.peserta.find(x=>String(x.id)==String(id))}
function getAcaraById(id){return state.acara.find(x=>String(x.id)==String(id))}
function getRumahNama(id){return getRumahById(id)?.namaRumah||"-"}
function getPesertaNama(id){return getPesertaById(id)?.namaMurid||"-"}
function pesertaAcaraIds(pid){return state.penyertaanAcara.filter(x=>String(x.pesertaId)==String(pid)).map(x=>x.acaraId)}
function acaraPesertaCount(aid){return state.penyertaanAcara.filter(x=>String(x.acaraId)==String(aid)).length}
function acaraPesertaNama(pid){let ids=pesertaAcaraIds(pid);return ids.length?ids.map(id=>esc(getAcaraById(id)?.namaAcara||"-")).join("<br>"):"-"}
function badge(k){return({B10:"badge-blue",B11:"badge-green",B12:"badge-red",L10:"badge-blue",P10:"badge-purple",L11:"badge-green",P11:"badge-orange",L12:"badge-yellow",P12:"badge-red",Terbuka:"badge-gray"})[k]||"badge-gray"}
function jenisBadge(j){return({Balapan:"badge-blue",Padang:"badge-green",Sukaneka:"badge-yellow","Lain-lain":"badge-gray"})[j]||"badge-gray"}
function emptyRow(n,m){return`<tr><td colspan="${n}" style="text-align:center;padding:2rem;color:#64748b">${m||"Tiada data"}</td></tr>`}
function getSession(){try{return JSON.parse(sessionStorage.getItem(SESSION))}catch(e){return null}}
function setSession(x){sessionStorage.setItem(SESSION,JSON.stringify(x))}
function clearSession(){sessionStorage.removeItem(SESSION)}

async function doLogin(){
  let p=$("loginPassword").value;
  if(!p)return loginErr("Masukkan kata laluan");
  showLoading("Mengesahkan");
  try{let d=await apiRequest("verifyPassword",{password:p});if(d.valid){setSession({mode:"guru"});enterApp("guru")}else loginErr("Kata laluan salah")}
  catch(e){loginErr(e.message)}finally{hideLoading()}
}
function loginErr(m){$("loginError").textContent=m;$("loginError").style.display="block"}
function masukAwam(){setSession({mode:"awam"});enterApp("awam")}
function togglePassword(){let x=$("loginPassword");x.type=x.type=="password"?"text":"password"}
function doLogout(){clearSession();$("loginScreen").classList.remove("hidden")}

function enterApp(mode){
  state.mode=mode;
  $("loginScreen").classList.add("hidden");
  document.querySelectorAll(".guru-only").forEach(e=>e.classList.toggle("visible",mode=="guru"));
  $("sidebarMode").innerHTML=mode=="guru"?'<span class="mode-chip guru">Mod Guru</span>':'<span class="mode-chip awam">Orang Awam</span>';
  $("topModeBadge").textContent=mode=="guru"?"Guru":"Awam";
  navigateTo(mode=="guru"?"dashboard":"ranking");
  checkPing()
}

function navigateTo(p){
  if(state.mode=="awam"&&!["dashboard","ranking","keputusanAwam"].includes(p))return;
  document.querySelectorAll(".page").forEach(x=>x.classList.remove("active"));
  document.querySelectorAll(".menu-item").forEach(x=>x.classList.remove("active"));
  $("page-"+p)?.classList.add("active");
  document.querySelector(`[data-page="${p}"]`)?.classList.add("active");
  $("pageTitle").textContent=({dashboard:"Dashboard",rumahSukan:"Rumah Sukan",peserta:"Daftar Peserta",acara:"Acara",keputusan:"Keputusan",ranking:"Ranking",keputusanAwam:"Keputusan Acara",laporan:"Laporan",tetapan:"Tetapan"})[p]||p;
  closeSidebar()
}

function openSidebar(){$("sidebar").classList.add("open");$("sidebarOverlay").classList.add("open")}
function closeSidebar(){$("sidebar").classList.remove("open");$("sidebarOverlay").classList.remove("open")}

async function checkPing(){
  try{await apiRequest("ping");setStatus("online");await loadAllData()}
  catch(e){setStatus("error");loadCache();showAlert(e.message,"error")}
}

async function loadAllData(){
  showLoading("Memuatkan data");
  try{
    let d=await apiRequest("getAllData");
    Object.assign(state,{rumahSukan:d.rumahSukan||[],peserta:d.peserta||[],acara:d.acara||[],penyertaanAcara:d.penyertaanAcara||[],keputusan:d.keputusan||[]});
    state.tetapanMarkah={pertama:5,kedua:3,ketiga:2,keempat:1};
    (d.tetapanMarkah||[]).forEach(x=>state.tetapanMarkah[x.tempat]=parseFloat(x.markah)||0);
    localStorage.setItem(CACHE,JSON.stringify(state));
    setStatus("online");renderAll()
  }catch(e){setStatus("error");loadCache();showAlert(e.message,"error")}finally{hideLoading()}
}

function loadCache(){
  try{let c=JSON.parse(localStorage.getItem(CACHE)||"{}");if(c.rumahSukan){Object.assign(state,c);renderAll()}}catch(e){}
}

function renderAll(){
  populateSelects();renderDashboard();renderRumahTable();
  renderPesertaTable();renderAcaraTable();renderKeputusanTable();
  renderKeputusanAwamTable();renderRanking();populateMarkah()
}

function populateSelects(){
  // Kategori dropdowns
  let opts='<option value="">Pilih</option>'+KATEGORI_LIST.map(k=>`<option>${k}</option>`).join("");
  ["pesertaKategori","acaraKategori","keputusanKategori"].forEach(id=>{if($(id)){let v=$(id).value;$(id).innerHTML=opts;$(id).value=v}});
  let fopts='<option value="">Semua Kategori</option>'+KATEGORI_LIST.map(k=>`<option>${k}</option>`).join("");
  ["filterKategoriPeserta","filterKategoriAcara","filterKategoriKeputusan","filterKategoriAwam"].forEach(id=>{if($(id)){let v=$(id).value;$(id).innerHTML=fopts;$(id).value=v}});
  // Rumah
  let ro='<option value="">Semua Rumah</option>'+state.rumahSukan.map(r=>`<option value="${r.id}">${esc(r.namaRumah)}</option>`).join("");
  if($("filterRumahPeserta"))$("filterRumahPeserta").innerHTML=ro;
  if($("pesertaRumah"))$("pesertaRumah").innerHTML='<option value="">Pilih Rumah</option>'+state.rumahSukan.map(r=>`<option value="${r.id}">${esc(r.namaRumah)}</option>`).join("");
  // Kelas
  let ko='<option value="">Semua Kelas</option>'+[...new Set(state.peserta.map(p=>p.kelas).filter(Boolean))].sort().map(k=>`<option>${esc(k)}</option>`).join("");
  if($("filterKelasPeserta"))$("filterKelasPeserta").innerHTML=ko;
  // Acara filter
  let ao='<option value="">Semua Acara</option>'+state.acara.map(a=>`<option value="${a.id}">${esc(a.namaAcara)} [${esc(a.kategori)}]</option>`).join("");
  ["filterAcaraPeserta","filterAcaraAwam"].forEach(id=>{if($(id))$(id).innerHTML=ao});
  // Acara filter keputusan — papar nama + kategori supaya jelas
  let ako='<option value="">Semua Acara</option>'+state.acara.map(a=>`<option value="${a.id}">${esc(a.namaAcara)} [${esc(a.kategori)}]</option>`).join("");
  if($("filterAcaraKeputusan"))$("filterAcaraKeputusan").innerHTML=ako;
}

function computeRanking(){
  let m=state.tetapanMarkah,rows={};
  state.rumahSukan.forEach(r=>rows[r.id]={...r,markah:0,p1:0,p2:0,p3:0,p4:0});
  state.keputusan.forEach(k=>[[k.tempatPertamaPesertaId,1,m.pertama],[k.tempatKeduaPesertaId,2,m.kedua],[k.tempatKetigaPesertaId,3,m.ketiga],[k.tempatKeempatPesertaId,4,m.keempat]].forEach(([pid,pl,ma])=>{
    let p=getPesertaById(pid);if(p&&rows[p.rumahSukanId]){rows[p.rumahSukanId].markah+=parseFloat(ma)||0;rows[p.rumahSukanId]["p"+pl]++}
  }));
  return Object.values(rows).sort((a,b)=>b.markah-a.markah||b.p1-a.p1||b.p2-a.p2||a.namaRumah.localeCompare(b.namaRumah))
}

function renderDashboard(){
  let r=computeRanking();
  $("statRumah").textContent=state.rumahSukan.length;
  $("statPeserta").textContent=state.peserta.length;
  $("statAcara").textContent=state.acara.length;
  $("statKeputusan").textContent=state.keputusan.length;
  $("dashboardLeader").innerHTML=r[0]?`<div class="leader-crown">👑</div><div><div>Sedang mendahului</div><div class="leader-name">${esc(r[0].namaRumah)}</div><div>${r[0].markah} mata</div></div>`:"";
  document.querySelector("#dashboardRankingTable tbody").innerHTML=r.length?r.map((x,i)=>`<tr><td>${i+1}</td><td><span class="color-swatch" style="background:${x.warnaRumah}"></span>${esc(x.namaRumah)}</td><td><b>${x.markah}</b></td><td>${x.p1}</td><td>${x.p2}</td><td>${x.p3}</td><td>${x.p4}</td></tr>`).join(""):emptyRow(7);
  $("dashboardAcaraSummary").innerHTML=state.acara.map(a=>`<div class="summary-item"><div><b>${esc(a.namaAcara)}</b><br><small>${esc(a.kategori)}</small></div><span class="badge ${state.keputusan.some(k=>k.acaraId==a.id)?"badge-green":"badge-yellow"}">${state.keputusan.some(k=>k.acaraId==a.id)?"Selesai":acaraPesertaCount(a.id)+" peserta"}</span></div>`).join("")||"Tiada acara"
}

function renderRumahTable(){
  document.querySelector("#rumahTable tbody").innerHTML=state.rumahSukan.length?state.rumahSukan.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.namaRumah)}</b></td><td><span class="color-swatch" style="background:${r.warnaRumah}"></span>${esc(r.warnaRumah)}</td><td>${esc(r.guruRumah||"-")}</td><td><button class="btn btn-sm btn-outline" onclick="editRumah('${r.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="confirmDelete('Padam rumah?',()=>deleteRumah('${r.id}'))">Padam</button></td></tr>`).join(""):emptyRow(5)
}
function openAddRumah(){$("rumahId").value="";$("rumahNama").value="";$("rumahWarna").value="#EF4444";$("rumahWarnaHex").value="#EF4444";$("rumahGuru").value="";$("modalRumahTitle").textContent="Tambah Rumah";openModal("modalRumah")}
function editRumah(id){let r=getRumahById(id);$("rumahId").value=r.id;$("rumahNama").value=r.namaRumah;$("rumahWarna").value=r.warnaRumah||"#EF4444";$("rumahWarnaHex").value=r.warnaRumah||"#EF4444";$("rumahGuru").value=r.guruRumah||"";$("modalRumahTitle").textContent="Edit Rumah";openModal("modalRumah")}
async function saveRumah(){
  let id=$("rumahId").value,data={namaRumah:$("rumahNama").value.trim(),warnaRumah:$("rumahWarnaHex").value.trim()||$("rumahWarna").value,guruRumah:$("rumahGuru").value.trim()};
  if(!data.namaRumah)return showAlert("Nama rumah wajib","error");
  showLoading("Menyimpan");
  try{id?await apiRequest("updateHouse",{id,data}):await apiRequest("addHouse",{data});closeModal("modalRumah");await loadAllData();showAlert("Disimpan")}
  catch(e){showAlert(e.message,"error")}finally{hideLoading()}
}
async function deleteRumah(id){showLoading("Memadam");try{await apiRequest("deleteHouse",{id});await loadAllData()}catch(e){showAlert(e.message,"error")}finally{hideLoading()}}

// ============================================================
// PESERTA — checkbox acara disertakan terus dalam modal
// ============================================================

function renderAcaraCheckbox(selected=[]){
  // Susun acara ikut kategori untuk senang pilih
  let grouped={};
  state.acara.forEach(a=>{
    let k=a.kategori||"Lain-lain";
    if(!grouped[k])grouped[k]=[];
    grouped[k].push(a)
  });
  let html="";
  if(!state.acara.length){html="<p style='color:#64748b;font-size:13px'>Belum ada acara. Daftar acara dahulu.</p>";}
  else{
    Object.keys(grouped).sort().forEach(kat=>{
      html+=`<div style="font-size:11px;font-weight:800;color:#64748b;text-transform:uppercase;padding:8px 0 4px">${esc(kat)}</div>`;
      grouped[kat].forEach(a=>{
        let checked=selected.map(String).includes(String(a.id))?"checked":"";
        html+=`<label class="check-row"><input type="checkbox" class="peserta-acara-check" value="${a.id}" ${checked}><span><b>${esc(a.namaAcara)}</b><small>${esc(a.jenisAcara)} · ${esc(a.kategori)}</small></span></label>`
      })
    })
  }
  $("pesertaAcaraList").innerHTML=html
}

function selectedAcara(){return[...document.querySelectorAll(".peserta-acara-check:checked")].map(x=>x.value)}

function renderPesertaTable(list){
  let d=list||state.peserta;
  document.querySelector("#pesertaTable tbody").innerHTML=d.length?d.map((p,i)=>`<tr><td>${i+1}</td><td><b>${esc(p.namaMurid)}</b></td><td>${esc(p.kelas)}</td><td>${esc(p.jantina)}</td><td>${esc(getRumahNama(p.rumahSukanId))}</td><td><span class="badge ${badge(p.kategoriUmur)}">${esc(p.kategoriUmur)}</span></td><td>${esc(p.nomborPeserta||"-")}</td><td class="small-cell">${acaraPesertaNama(p.id)}</td><td><button class="btn btn-sm btn-outline" onclick="editPeserta('${p.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="confirmDelete('Padam peserta?',()=>deletePeserta('${p.id}'))">Padam</button></td></tr>`).join(""):emptyRow(9)
}

function filterPeserta(){
  let c=$("cariPeserta").value.toLowerCase(),r=$("filterRumahPeserta").value,k=$("filterKelasPeserta").value,kat=$("filterKategoriPeserta").value,a=$("filterAcaraPeserta").value;
  renderPesertaTable(state.peserta.filter(p=>(!c||p.namaMurid.toLowerCase().includes(c))&&(!r||p.rumahSukanId==r)&&(!k||p.kelas==k)&&(!kat||p.kategoriUmur==kat)&&(!a||pesertaAcaraIds(p.id).includes(a))))
}

function openAddPeserta(){
  ["pesertaId","pesertaNama","pesertaKelas","pesertaNombor"].forEach(id=>$(id).value="");
  ["pesertaJantina","pesertaRumah","pesertaKategori"].forEach(id=>$(id).value="");
  $("modalPesertaTitle").textContent="Daftar Peserta";
  renderAcaraCheckbox([]);
  openModal("modalPeserta")
}

function editPeserta(id){
  let p=getPesertaById(id);
  $("pesertaId").value=p.id;$("pesertaNama").value=p.namaMurid;$("pesertaKelas").value=p.kelas;
  $("pesertaJantina").value=p.jantina;$("pesertaRumah").value=p.rumahSukanId;
  $("pesertaKategori").value=p.kategoriUmur;$("pesertaNombor").value=p.nomborPeserta||"";
  $("modalPesertaTitle").textContent="Edit Peserta";
  renderAcaraCheckbox(pesertaAcaraIds(id));
  openModal("modalPeserta")
}

async function savePeserta(){
  let id=$("pesertaId").value,
      data={namaMurid:$("pesertaNama").value.trim(),kelas:$("pesertaKelas").value.trim(),jantina:$("pesertaJantina").value,rumahSukanId:$("pesertaRumah").value,kategoriUmur:$("pesertaKategori").value,nomborPeserta:$("pesertaNombor").value.trim()};
  if(!data.namaMurid||!data.kelas||!data.jantina||!data.rumahSukanId||!data.kategoriUmur)return showAlert("Lengkapkan data peserta","error");
  showLoading("Menyimpan");
  try{
    let saved=id?await apiRequest("updateParticipant",{id,data}):await apiRequest("addParticipant",{data});
    await apiRequest("saveParticipantEvents",{pesertaId:id||saved.id,acaraIds:selectedAcara()});
    closeModal("modalPeserta");await loadAllData();showAlert("Peserta disimpan")
  }catch(e){showAlert(e.message,"error")}finally{hideLoading()}
}

async function deletePeserta(id){showLoading("Memadam");try{await apiRequest("deleteParticipant",{id});await loadAllData()}catch(e){showAlert(e.message,"error")}finally{hideLoading()}}

// ============================================================
// ACARA
// ============================================================

function renderAcaraTable(list){
  let d=list||state.acara;
  document.querySelector("#acaraTable tbody").innerHTML=d.length?d.map((a,i)=>`<tr><td>${i+1}</td><td><b>${esc(a.namaAcara)}</b></td><td><span class="badge ${jenisBadge(a.jenisAcara)}">${esc(a.jenisAcara)}</span></td><td><span class="badge ${badge(a.kategori)}">${esc(a.kategori)}</span></td><td><b>${acaraPesertaCount(a.id)}</b></td><td>${esc(a.catatan||"-")}</td><td><button class="btn btn-sm btn-outline" onclick="editAcara('${a.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="confirmDelete('Padam acara?',()=>deleteAcara('${a.id}'))">Padam</button></td></tr>`).join(""):emptyRow(7)
}

function filterAcara(){let j=$("filterJenisAcara").value,k=$("filterKategoriAcara").value;renderAcaraTable(state.acara.filter(a=>(!j||a.jenisAcara==j)&&(!k||a.kategori==k)))}
function detectJenis(n){n=n.toLowerCase();return n.includes("lompat")||n.includes("lontar")?"Padang":n.includes("meter")?"Balapan":n.includes("sukaneka")?"Sukaneka":"Lain-lain"}
function detectKat(n){let m=n.match(/\bB(10|11|12)\b/i);return m?"B"+m[1]:""}

function openAddAcara(){$("acaraId").value="";$("acaraNama").value="";$("acaraJenis").value="";$("acaraKategori").value="";$("acaraCatatan").value="";$("modalAcaraTitle").textContent="Tambah Acara";openModal("modalAcara")}
function editAcara(id){let a=getAcaraById(id);$("acaraId").value=a.id;$("acaraNama").value=a.namaAcara;$("acaraJenis").value=a.jenisAcara;$("acaraKategori").value=a.kategori;$("acaraCatatan").value=a.catatan||"";$("modalAcaraTitle").textContent="Edit Acara";openModal("modalAcara")}
async function saveAcara(){
  let id=$("acaraId").value,n=$("acaraNama").value.trim(),
      data={namaAcara:n,jenisAcara:$("acaraJenis").value||detectJenis(n),kategori:$("acaraKategori").value||detectKat(n)||"Terbuka",catatan:$("acaraCatatan").value.trim()};
  if(!n)return showAlert("Nama acara wajib","error");
  showLoading("Menyimpan");
  try{id?await apiRequest("updateEvent",{id,data}):await apiRequest("addEvent",{data});closeModal("modalAcara");await loadAllData()}
  catch(e){showAlert(e.message,"error")}finally{hideLoading()}
}
async function deleteAcara(id){showLoading("Memadam");try{await apiRequest("deleteEvent",{id});await loadAllData()}catch(e){showAlert(e.message,"error")}finally{hideLoading()}}

// ============================================================
// KEPUTUSAN — BETULKAN ISU KRITIKAL
// ============================================================

function resultCell(pid){
  let p=getPesertaById(pid);
  return p?`${esc(p.namaMurid)}<br><small>${esc(getRumahNama(p.rumahSukanId))}</small>`:"-"
}

function renderKeputusanTable(list){
  let d=list||state.keputusan;
  document.querySelector("#keputusanTable tbody").innerHTML=d.length?d.map((k,i)=>`<tr><td>${i+1}</td><td>${esc(getAcaraById(k.acaraId)?.namaAcara||"-")}<br><small class="badge ${badge(k.kategori)}" style="margin-top:4px">${esc(k.kategori)}</small></td><td>${esc(k.kategori)}</td><td>${resultCell(k.tempatPertamaPesertaId)}</td><td>${resultCell(k.tempatKeduaPesertaId)}</td><td>${resultCell(k.tempatKetigaPesertaId)}</td><td>${resultCell(k.tempatKeempatPesertaId)}</td><td><button class="btn btn-sm btn-outline" onclick="editKeputusan('${k.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="confirmDelete('Padam keputusan?',()=>deleteKeputusan('${k.id}'))">Padam</button></td></tr>`).join(""):emptyRow(8)
}

function renderKeputusanAwamTable(list){
  let d=list||state.keputusan;
  document.querySelector("#keputusanAwamTable tbody").innerHTML=d.length?d.map((k,i)=>`<tr><td>${i+1}</td><td>${esc(getAcaraById(k.acaraId)?.namaAcara||"-")}</td><td><span class="badge ${badge(k.kategori)}">${esc(k.kategori)}</span></td><td>${esc(getPesertaNama(k.tempatPertamaPesertaId))}</td><td>${esc(getPesertaNama(k.tempatKeduaPesertaId))}</td><td>${esc(getPesertaNama(k.tempatKetigaPesertaId))}</td><td>${esc(getPesertaNama(k.tempatKeempatPesertaId))}</td></tr>`).join(""):emptyRow(7)
}

function filterKeputusan(){let a=$("filterAcaraKeputusan").value,k=$("filterKategoriKeputusan").value;renderKeputusanTable(state.keputusan.filter(x=>(!a||x.acaraId==a)&&(!k||x.kategori==k)))}
function filterKeputusanAwam(){let a=$("filterAcaraAwam").value,k=$("filterKategoriAwam").value;renderKeputusanAwamTable(state.keputusan.filter(x=>(!a||x.acaraId==a)&&(!k||x.kategori==k)))}

// =============================================================
// FUNGSI UTAMA — Bina dropdown acara dengan LABEL JELAS
// Setiap acara papar: "Nama Acara [Kategori]" supaya guru
// nampak perbezaan antara 100 Meter [L12] vs 100 Meter [P12]
// =============================================================
function buildAcaraOptions(selectedId){
  return '<option value="">-- Pilih Acara --</option>'+
    state.acara.map(a=>`<option value="${a.id}" ${String(a.id)==String(selectedId)?"selected":""}>${esc(a.namaAcara)} [${esc(a.kategori)}]</option>`).join("")
}

function openAddKeputusan(){
  $("keputusanId").value="";
  $("keputusanAcara").innerHTML=buildAcaraOptions("");
  $("keputusanKategori").value="";
  ["kp1","kp2","kp3","kp4"].forEach(id=>$(id).innerHTML='<option value="">-- Tiada --</option>');
  ["kpr1","kpr2","kpr3","kpr4"].forEach(id=>{let e=$(id);if(e)e.textContent=""});
  $("modalKeputusanTitle").textContent="Masukkan Keputusan";
  openModal("modalKeputusan")
}

// Bila acara dipilih, auto-isi kategori dari data acara itu
function syncKeputusanKategori(){
  let a=getAcaraById($("keputusanAcara").value);
  if(a){$("keputusanKategori").value=a.kategori}
  filterPesertaKeputusan()
}

// =============================================================
// FUNGSI KRITIKAL — Filter peserta untuk dropdown keputusan
//
// LOGIK BARU:
// 1. Acara dipilih → ambil senarai peserta yang DAFTAR acara itu
//    (dari PenyertaanAcara)
// 2. Jika tiada pendaftaran langsung → fallback tunjuk semua
//    peserta dengan kategori yang sepadan (jaga kes data lama)
// 3. Kategori filter tambahan (optional — boleh override)
// 4. Tunjuk nama + rumah + nombor peserta untuk senang kenal pasti
// =============================================================
function filterPesertaKeputusan(){
  let aid=$("keputusanAcara").value;
  let katFilter=$("keputusanKategori").value;

  // Peserta yang daftar acara ini (dari PenyertaanAcara)
  let daftarPids=state.penyertaanAcara
    .filter(x=>String(x.acaraId)==String(aid))
    .map(x=>String(x.pesertaId));

  let acara=getAcaraById(aid);
  let acaraKat=acara?.kategori||"";

  let eligible;

  if(!aid){
    // Belum pilih acara — kosongkan
    eligible=[];
  } else if(daftarPids.length>0){
    // ADA pendaftaran — tunjuk peserta yang daftar sahaja
    eligible=state.peserta.filter(p=>{
      let inDaftar=daftarPids.includes(String(p.id));
      // Jika guru override kategori, filter tambahan
      let katOk=!katFilter||p.kategoriUmur==katFilter||acaraKat==katFilter;
      return inDaftar&&katOk;
    });
  } else {
    // TIADA pendaftaran langsung (data lama / tidak guna PenyertaanAcara)
    // Fallback: tunjuk semua peserta yang kategori sepadan dengan acara
    eligible=state.peserta.filter(p=>{
      let katOk=!acaraKat||p.kategoriUmur==acaraKat;
      let filterOk=!katFilter||p.kategoriUmur==katFilter;
      return katOk&&filterOk;
    });
  }

  // Jika masih tiada lepas filter ketat, longgarkan — tunjuk semua
  // (supaya guru tidak terperangkap dengan dropdown kosong)
  if(eligible.length===0&&aid){
    eligible=state.peserta.filter(p=>!katFilter||p.kategoriUmur==katFilter);
  }

  let opt='<option value="">-- Tiada --</option>'+
    eligible.map(p=>`<option value="${p.id}">${p.nomborPeserta?`[${esc(p.nomborPeserta)}] `:""}${esc(p.namaMurid)} · ${esc(getRumahNama(p.rumahSukanId))}</option>`).join("");

  ["kp1","kp2","kp3","kp4"].forEach(id=>{
    let v=$(id).value;
    $(id).innerHTML=opt;
    $(id).value=v; // kekalkan pilihan sedia ada
    updatePlaceRumah(id)
  })
}

// Tunjuk nama rumah di sebelah dropdown tempat
function updatePlaceRumah(selectId){
  let labelMap={kp1:"kpr1",kp2:"kpr2",kp3:"kpr3",kp4:"kpr4"};
  let lblId=labelMap[selectId];
  if(!lblId)return;
  let el=$(lblId);if(!el)return;
  let pid=$(selectId).value;
  if(!pid){el.innerHTML="";return}
  let p=getPesertaById(pid);
  if(p){
    let r=getRumahById(p.rumahSukanId);
    let warna=r?.warnaRumah||"#ccc";
    el.innerHTML=`<span class="color-swatch" style="background:${warna}"></span>${esc(getRumahNama(p.rumahSukanId))}`
  }
}

function editKeputusan(id){
  let k=state.keputusan.find(x=>x.id==id);
  if(!k)return;
  $("keputusanId").value=k.id;
  $("keputusanAcara").innerHTML=buildAcaraOptions(k.acaraId);
  $("keputusanKategori").value=k.kategori;
  $("modalKeputusanTitle").textContent="Edit Keputusan";
  filterPesertaKeputusan();
  // Set nilai selepas dropdown diisi
  setTimeout(()=>{
    $("kp1").value=k.tempatPertamaPesertaId||"";
    $("kp2").value=k.tempatKeduaPesertaId||"";
    $("kp3").value=k.tempatKetigaPesertaId||"";
    $("kp4").value=k.tempatKeempatPesertaId||"";
    ["kp1","kp2","kp3","kp4"].forEach(updatePlaceRumah)
  },80);
  openModal("modalKeputusan")
}

async function saveKeputusan(){
  let id=$("keputusanId").value,
      data={acaraId:$("keputusanAcara").value,kategori:$("keputusanKategori").value,
            tempatPertamaPesertaId:$("kp1").value,tempatKeduaPesertaId:$("kp2").value,
            tempatKetigaPesertaId:$("kp3").value,tempatKeempatPesertaId:$("kp4").value};
  if(!data.acaraId||!data.kategori)return showAlert("Pilih acara dan kategori","error");
  // Semak peserta sama
  let pids=[data.tempatPertamaPesertaId,data.tempatKeduaPesertaId,data.tempatKetigaPesertaId,data.tempatKeempatPesertaId].filter(Boolean);
  if(new Set(pids).size!==pids.length)return showAlert("Peserta sama tidak boleh dua tempat","error");
  showLoading("Menyimpan");
  try{
    id?await apiRequest("updateResult",{id,data}):await apiRequest("addResult",{data});
    closeModal("modalKeputusan");await loadAllData()
  }catch(e){showAlert(e.message,"error")}finally{hideLoading()}
}

async function deleteKeputusan(id){showLoading("Memadam");try{await apiRequest("deleteResult",{id});await loadAllData()}catch(e){showAlert(e.message,"error")}finally{hideLoading()}}

// ============================================================
// RANKING
// ============================================================

function renderRanking(){
  let r=computeRanking();
  $("rankingCards").innerHTML=r.map((x,i)=>`<div class="ranking-card" style="--house-color:${x.warnaRumah}"><div class="rank-medal">${["🥇","🥈","🥉"][i]||"🏅"}</div><div>Kedudukan ${i+1}</div><div class="rank-name">${esc(x.namaRumah)}</div><div class="rank-pts">${x.markah}</div><div class="rank-breakdown"><span>🥇${x.p1}</span><span>🥈${x.p2}</span><span>🥉${x.p3}</span><span>4:${x.p4}</span></div></div>`).join("")||"Tiada data";
  document.querySelector("#rankingTable tbody").innerHTML=r.length?r.map((x,i)=>`<tr><td>${i+1}</td><td><span class="color-swatch" style="background:${x.warnaRumah}"></span>${esc(x.namaRumah)}</td><td><b>${x.markah}</b></td><td>${x.p1}</td><td>${x.p2}</td><td>${x.p3}</td><td>${x.p4}</td></tr>`).join(""):emptyRow(7)
}

// ============================================================
// LAPORAN
// ============================================================

function showLaporan(t){
  $("printBtnWrap").style.display="block";
  $("laporanContent").innerHTML=`<div class="card"><div class="card-header"><h3>Laporan ${t}</h3></div><div class="table-wrap">${t=="peserta"?$("pesertaTable").outerHTML:t=="acara"?$("acaraTable").outerHTML:t=="keputusan"?$("keputusanTable").outerHTML:$("rankingTable").outerHTML}</div></div>`
}

// ============================================================
// TETAPAN
// ============================================================

function populateMarkah(){
  if(!$("markahPertama"))return;
  $("markahPertama").value=state.tetapanMarkah.pertama;
  $("markahKedua").value=state.tetapanMarkah.kedua;
  $("markahKetiga").value=state.tetapanMarkah.ketiga;
  $("markahKeempat").value=state.tetapanMarkah.keempat
}

async function saveMarkah(e){
  e.preventDefault();
  let data={pertama:+$("markahPertama").value,kedua:+$("markahKedua").value,ketiga:+$("markahKetiga").value,keempat:+$("markahKeempat").value};
  await apiRequest("updateScoreSettings",{data});
  state.tetapanMarkah=data;renderAll();showAlert("Markah disimpan")
}

async function tukarPassword(){
  try{await apiRequest("changePassword",{oldPassword:$("pwLama").value,newPassword:$("pwBaru").value});showAlert("Password ditukar")}
  catch(e){showAlert(e.message,"error")}
}

// ============================================================
// CONFIRM / RESET / SAMPLE
// ============================================================

function confirmDelete(msg,cb){$("confirmMsg").innerHTML=msg;$("confirmBtn").onclick=()=>{closeModal("modalConfirm");cb()};openModal("modalConfirm")}
function confirmReset(){confirmDelete("Reset semua data?",async()=>{await apiRequest("resetAllData");await loadAllData()})}
async function insertSampleData(){await apiRequest("insertSampleData");await loadAllData();showAlert("Data sampel dimasukkan")}

// ============================================================
// CSV IMPORT
// ============================================================

function downloadCSVTemplate(){
  // Template termasuk kolum acara (pisah dengan semicolon)
  let rows=[
    "namaMurid,kelas,jantina,rumahSukan,kategoriUmur,nomborPeserta,acara",
    '"Ahmad Danish",4 Bestari,Lelaki,Merah,B10,M001,"80 Meter Lelaki B10;4 x 50 Meter Lelaki B10"'
  ];
  let b=new Blob(["\ufeff"+rows.join("\r\n")],{type:"text/csv"});
  let a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="template_peserta_acara.csv";a.click()
}

function parseCSV(t){
  let rows=[],cur="",q=false,cols=[];
  for(let i=0;i<t.length;i++){
    let c=t[i];
    if(c=='"'){if(q&&t[i+1]=='"'){cur+='"';i++}else q=!q}
    else if(c==","&&!q){cols.push(cur);cur=""}
    else if((c=="\n"||(c=="\r"&&t[i+1]=="\n"))&&!q){if(c=="\r")i++;cols.push(cur);rows.push(cols);cols=[];cur=""}
    else if(c!="\r")cur+=c
  }
  if(cur||cols.length){cols.push(cur);rows.push(cols)}
  return rows
}

function handleCSVUpload(e){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=x=>processCSV(x.target.result);r.readAsText(f)}

function processCSV(text){
  let rows=parseCSV(text),h=rows[0].map(x=>x.trim()),valid=[],invalid=[];
  for(let i=1;i<rows.length;i++){
    let o={};h.forEach((k,j)=>o[k]=(rows[i][j]||"").trim());
    if(!o.namaMurid)continue;
    let rumah=state.rumahSukan.find(r=>r.namaRumah.toLowerCase()==(o.rumahSukan||"").toLowerCase()),errs=[];
    if(!rumah)errs.push("Rumah tiada: "+o.rumahSukan);
    if(!["Lelaki","Perempuan"].includes(o.jantina))errs.push("Jantina tidak sah");
    let acaraIds=[];
    (o.acara||"").split(";").map(x=>x.trim()).filter(Boolean).forEach(n=>{
      let a=state.acara.find(z=>z.namaAcara.toLowerCase()==n.toLowerCase());
      a?acaraIds.push(a.id):errs.push("Acara tiada: "+n)
    });
    errs.length?invalid.push({row:i+1,nama:o.namaMurid,errors:errs}):
      valid.push({namaMurid:o.namaMurid,kelas:o.kelas,jantina:o.jantina,rumahSukanId:rumah?.id,kategoriUmur:o.kategoriUmur,nomborPeserta:o.nomborPeserta,acaraIds})
  }
  state.csvValidData=valid;
  $("csvSummary").innerHTML=`<div style="padding:10px;background:${valid.length?"#dcfce7":"#fee2e2"};border-radius:8px;margin-bottom:8px"><b>${valid.length}</b> rekod sah &nbsp;|&nbsp; <b>${invalid.length}</b> ralat</div>`;
  $("csvErrors").innerHTML=invalid.length?`<div style="background:#fee2e2;padding:10px;border-radius:8px;font-size:13px"><b>Ralat:</b><ul style="margin:6px 0 0 16px">${invalid.map(x=>`<li>Baris ${x.row} (${esc(x.nama)}): ${x.errors.join(", ")}</li>`).join("")}</ul></div>`:"";
  $("csvPreviewTable").innerHTML=valid.length?`<div style="font-size:13px;margin-top:8px"><b>Pratonton (${valid.length} rekod):</b><table class="table" style="margin-top:6px"><thead><tr><th>#</th><th>Nama</th><th>Kelas</th><th>Rumah</th><th>Kategori</th><th>Acara</th></tr></thead><tbody>${valid.map((p,i)=>`<tr><td>${i+1}</td><td>${esc(p.namaMurid)}</td><td>${esc(p.kelas)}</td><td>${esc(getRumahNama(p.rumahSukanId))}</td><td><span class="badge ${badge(p.kategoriUmur)}">${esc(p.kategoriUmur)}</span></td><td style="font-size:12px">${p.acaraIds.map(id=>esc(getAcaraById(id)?.namaAcara||id)).join("<br>")}</td></tr>`).join("")}</tbody></table></div>`:"";
  $("btnSahkanImport").style.display=valid.length?"inline-flex":"none"
}

function clearCSVPreview(){
  state.csvValidData=[];
  $("csvSummary").innerHTML=$("csvErrors").innerHTML=$("csvPreviewTable").innerHTML="";
  $("btnSahkanImport").style.display="none";
  $("csvFileInput").value=""
}

async function sahkanImportCSV(){
  showLoading("Mengimport...");
  try{
    let r=await apiRequest("importParticipants",{data:state.csvValidData});
    showAlert("Import "+r.imported+" peserta berjaya");
    closeModal("modalImportCSV");clearCSVPreview();await loadAllData()
  }catch(e){showAlert(e.message,"error")}finally{hideLoading()}
}

// ============================================================
// INIT
// ============================================================

document.addEventListener("DOMContentLoaded",()=>{
  document.querySelectorAll(".menu-item").forEach(i=>i.onclick=e=>{e.preventDefault();navigateTo(i.dataset.page)});
  $("menuToggle").onclick=openSidebar;
  $("sidebarClose").onclick=closeSidebar;
  $("sidebarOverlay").onclick=closeSidebar;
  $("rumahWarna").oninput=()=>$("rumahWarnaHex").value=$("rumahWarna").value;
  $("rumahWarnaHex").oninput=()=>{if(/^#[0-9A-Fa-f]{6}$/.test($("rumahWarnaHex").value))$("rumahWarna").value=$("rumahWarnaHex").value};
  $("acaraNama").oninput=()=>{
    if(!$("acaraJenis").value)$("acaraJenis").value=detectJenis($("acaraNama").value);
    if(!$("acaraKategori").value)$("acaraKategori").value=detectKat($("acaraNama").value)
  };
  // Keputusan modal — event listeners
  $("keputusanAcara").addEventListener("change",syncKeputusanKategori);
  $("keputusanKategori").addEventListener("change",filterPesertaKeputusan);
  ["kp1","kp2","kp3","kp4"].forEach(id=>$(id)?.addEventListener("change",()=>updatePlaceRumah(id)));
  let s=getSession();if(s?.mode)enterApp(s.mode)
})
