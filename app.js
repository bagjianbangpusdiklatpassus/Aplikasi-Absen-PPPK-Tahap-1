// ISI DENGAN PROJECT URL DAN PUBLISHABLE/ANON KEY DARI SUPABASE.
// Jangan pernah menaruh service_role/secret key di file frontend.
const SUPABASE_URL = "https://pwsogorinxzkchsyrybz.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_pQY86r_j3f0I0rNsH69p2g_RptScWw3";
const TOTAL = 49;

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let selectedReason = "Cuti";
let currentAbsences = [];
let checkingSession = false;
const $ = id => document.getElementById(id);
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const wibNow = () => new Date(new Date().toLocaleString("en-US", {timeZone:"Asia/Jakarta"}));
const isoWibDate = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const isAfterCutoff = (date=isoWibDate()) => date < isoWibDate() || (date === isoWibDate() && wibNow().getHours() >= 20);
const formatLongDate = date => new Intl.DateTimeFormat("id-ID",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(date+"T12:00:00Z"));
const showMsg = (el, text, type) => { el.textContent=text; el.className="msg "+type; };

$("todayLabel").textContent = "📅 " + new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date());

async function loadRoster(){
  const select = $("personName");
  select.innerHTML = '<option value="">Memuat daftar personil…</option>';
  const {data,error} = await sb.from("roster_public").select("id,full_name").order("full_name");
  if(error){
    console.error("Gagal memuat roster:", error);
    select.innerHTML = '<option value="">Daftar nama gagal dimuat</option>';
    showMsg($("publicMsg"), "Daftar nama belum dapat dimuat. Periksa Project URL, public key, dan view roster_public di Supabase.", "error");
    return;
  }
  if(!data || data.length === 0){
    select.innerHTML = '<option value="">Daftar nama masih kosong</option>';
    showMsg($("publicMsg"), "Data personil belum tersedia di Supabase. Pastikan seed 49 nama sudah dijalankan.", "error");
    return;
  }
  select.innerHTML = '<option value="">Pilih nama sesuai identitas</option>' + data.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.full_name)}</option>`).join("");
  if(data.length !== TOTAL) console.warn(`Roster berisi ${data.length} nama; target ${TOTAL}.`);
}

$("reasonChoices").addEventListener("click", e => {
  const button = e.target.closest("button[data-value]");
  if(!button) return;
  selectedReason = button.dataset.value;
  document.querySelectorAll(".choice").forEach(item => item.classList.toggle("active", item === button));
});

$("absenceForm").addEventListener("submit", async e => {
  e.preventDefault();
  const button = $("submitBtn");
  const personId = $("personName").value;
  const detail = $("detail").value.trim();
  if(!personId){ showMsg($("publicMsg"), "Silakan pilih nama personil.", "error"); return; }
  button.disabled = true;
  button.textContent = "Mengirim…";
  try {
    const {data,error} = await sb.rpc("submit_absence", {
      p_person_id: Number(personId),
      p_status: selectedReason,
      p_detail: detail
    });
    if(error) throw error;
    if(data && data.ok === false) throw new Error(data.message || "Pengiriman ditolak.");
    showMsg($("publicMsg"), "Keterangan tidak hadir berhasil dikirim. Terima kasih.", "ok");
    $("absenceForm").reset();
    selectedReason = "Cuti";
    document.querySelectorAll(".choice").forEach(item => item.classList.toggle("active", item.dataset.value === "Cuti"));
  } catch(err) {
    console.error("Gagal mengirim absensi:", err);
    showMsg($("publicMsg"), err.message || "Gagal mengirim. Periksa koneksi dan konfigurasi Supabase.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Kirim keterangan tidak hadir";
  }
});

$("adminToggle").addEventListener("click", async () => {
  const showAdmin = !$("adminPage").classList.contains("show");
  $("publicPage").classList.toggle("hide", showAdmin);
  $("adminPage").classList.toggle("show", showAdmin);
  $("adminToggle").textContent = showAdmin ? "Form Personil" : "Admin";
  if(showAdmin) await checkSession();
});

async function checkSession(){
  if(checkingSession) return;
  checkingSession = true;
  try {
    const {data:{session},error:sessionError} = await sb.auth.getSession();
    if(sessionError) throw sessionError;
    if(!session){
      $("loginBox").classList.remove("hidden");
      $("dashboard").classList.add("hidden");
      return;
    }
    const {data:membership,error} = await sb.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
    if(error || !membership){
      $("loginBox").classList.remove("hidden");
      $("dashboard").classList.add("hidden");
      showMsg($("loginMsg"), "Akun ini belum terdaftar sebagai Admin. Hubungi pengelola aplikasi.", "error");
      await sb.auth.signOut();
      return;
    }
    $("loginBox").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    await loadAdminData();
  } catch(err) {
    console.error("Pemeriksaan sesi admin gagal:", err);
    showMsg($("loginMsg"), err.message || "Gagal memeriksa hak akses admin.", "error");
  } finally { checkingSession = false; }
}

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const button = $("loginBtn");
  button.disabled = true;
  button.textContent = "Memeriksa…";
  const {error} = await sb.auth.signInWithPassword({email:$("adminEmail").value.trim(),password:$("adminPassword").value});
  button.disabled = false;
  button.textContent = "Masuk sebagai admin";
  if(error){ showMsg($("loginMsg"), error.message, "error"); return; }
  await checkSession();
});

$("logoutBtn").addEventListener("click", async () => {
  await sb.auth.signOut();
  await checkSession();
});

$("reportDate").value = isoWibDate();
$("reportDate").addEventListener("change", loadAdminData);
$("refreshBtn").addEventListener("click", loadAdminData);

function buildReport(date, absences, finalized){
  const lines = [
    "Assalamualaikum wr wb",
    "Ijin melaporkan Lap Kuat Apel PPPK Pusdiklatpassus THP 1",
    "Tanggal : " + formatLongDate(date),
    "Jumlah : " + TOTAL + " Orang",
    "Kurang : " + absences.length + " Orang",
    "Hadir : " + (finalized ? TOTAL-absences.length : "Belum final"),
    "Keterangan :"
  ];
  if(!absences.length) lines.push("Nihil");
  else absences.forEach((a,i) => lines.push(`${i+1}. ${a.full_name} (${a.status}${a.detail ? " - "+a.detail : ""})`));
  lines.push("Demikian dilaporkan, selanjutnya mohon petunjuk 🙏");
  return lines.join("\n");
}

async function loadAdminData(){
  const date = $("reportDate").value || isoWibDate();
  $("adminDate").textContent = "Rekap " + formatLongDate(date);
  const {data,error} = await sb.from("admin_absences").select("id,person_id,absence_date,status,detail,created_at,full_name").eq("absence_date",date).order("full_name");
  if(error){
    console.error("Gagal memuat rekap admin:", error);
    $("absenceList").innerHTML = '<div class="msg error">Gagal memuat data. Pastikan UID admin sudah dimasukkan ke tabel admin_users dan kebijakan RLS sudah dijalankan.</div>';
    return;
  }
  currentAbsences = data || [];
  const finalized = isAfterCutoff(date);
  const absent = currentAbsences.length;
  $("statAbsent").textContent = absent;
  $("statPresent").textContent = finalized ? TOTAL-absent : "—";
  $("presentLabel").textContent = finalized ? "Hadir" : "Belum final";
  $("cutoffNote").textContent = finalized ? "Batas 20.00 WIB telah lewat. Personil tanpa keterangan dihitung HADIR." : "Sebelum pukul 20.00 WIB, personil yang belum melapor belum dihitung HADIR.";
  $("absenceList").innerHTML = currentAbsences.length ? currentAbsences.map(a => `<div class="person"><div><strong>${escapeHtml(a.full_name)}</strong><small>${escapeHtml(a.status)}${a.detail ? " · "+escapeHtml(a.detail) : ""}</small></div><span class="pill absent">KURANG</span></div>`).join("") : '<div class="person"><span style="font-size:12px;color:#68798a">Belum ada personil melaporkan ketidakhadiran.</span><span class="pill">NIHIL</span></div>';
  $("waReport").textContent = buildReport(date,currentAbsences,finalized);
}

$("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("waReport").textContent);
    $("copyBtn").textContent = "Tersalin ✓";
    setTimeout(() => $("copyBtn").textContent = "Salin teks", 1600);
  } catch(err) { alert("Salin manual teks laporan."); }
});

sb.auth.onAuthStateChange(() => {
  if($("adminPage").classList.contains("show")) setTimeout(checkSession, 0);
});

loadRoster();
