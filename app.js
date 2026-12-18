(function () {
  'use strict';

  const sb = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey);

  const state = {
    currentUser: null,
    penduduk: [],
    surat: [],
    config: { ...DEFAULT_DESA_CONFIG },
    selectedPenduduk: null,
    rekapPeriod: 'harian',
    realtimeChannel: null,
    syncTimer: null
  };

  // ================= UTILITIES =================
  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function nowTimestamp() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${todayISO()} ${hh}:${mm}`;
  }

  function formatDateID(isoDate) {
    if (!isoDate) return '-';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parseInt(parts[2], 10)} ${months[mIdx] || parts[1]} ${parts[0]}`;
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3400);
  }

  function getSuratType(jenisId) {
    return SURAT_TYPES.find((t) => t.id === jenisId) || SURAT_TYPES[0];
  }

  function getStatusBadgeClass(status) {
    switch (status) {
      case 'Disetujui / Terbit':
        return 'badge-success';
      case 'Menunggu Verifikasi Sekdes':
        return 'badge-info';
      case 'Menunggu Persetujuan Kades':
        return 'badge-warning';
      case 'Perlu Revisi':
      case 'Ditolak':
        return 'badge-danger';
      default:
        return 'badge-neutral';
    }
  }

  // ================= DB ROW MAPPERS =================
  function mapConfigFromDB(row) {
    if (!row) return { ...DEFAULT_DESA_CONFIG };
    return {
      kabupaten: row.kabupaten,
      kecamatan: row.kecamatan,
      desa: row.desa,
      kodeDesa: row.kode_desa,
      alamat: row.alamat,
      kodePos: row.kode_pos,
      namaSekdes: row.nama_sekdes,
      namaKades: row.nama_kades
    };
  }

  function mapPendudukFromDB(row) {
    return {
      nik: row.nik,
      noKk: row.no_kk,
      nama: row.nama,
      tempatLahir: row.tempat_lahir,
      tglLahir: row.tgl_lahir,
      jk: row.jk,
      agama: row.agama,
      statusKawin: row.status_kawin,
      pekerjaan: row.pekerjaan,
      alamat: row.alamat,
      rt: row.rt,
      rw: row.rw
    };
  }

  function mapPendudukToDB(p) {
    return {
      nik: p.nik,
      no_kk: p.noKk,
      nama: p.nama,
      tempat_lahir: p.tempatLahir,
      tgl_lahir: p.tglLahir,
      jk: p.jk,
      agama: p.agama,
      status_kawin: p.statusKawin,
      pekerjaan: p.pekerjaan,
      alamat: p.alamat,
      rt: p.rt,
      rw: p.rw
    };
  }

  function mapSuratFromDB(row) {
    return {
      id: row.id,
      nomorSurat: row.nomor_surat || '',
      jenisId: row.jenis_id,
      nik: row.nik,
      pemohon: row.pemohon || {},
      keperluan: row.keperluan,
      extraData: row.extra_data || {},
      checklist: Array.isArray(row.checklist) ? row.checklist : [],
      status: row.status,
      tanggalPengajuan: row.tanggal_pengajuan,
      tanggalTerbit: row.tanggal_terbit || '',
      catatanSekdes: row.catatan_sekdes || '',
      catatanKades: row.catatan_kades || '',
      riwayat: Array.isArray(row.riwayat) ? row.riwayat : []
    };
  }

  // ================= SUPABASE DATA & REALTIME =================
  function setSyncPill(text) {
    const el = document.getElementById('db-sync-pill');
    if (el) el.textContent = text;
  }

  async function fetchAllData() {
    setSyncPill('Menyinkronkan...');
    const [cfgRes, penRes, surRes] = await Promise.all([
      sb.from('sipades_desa_config').select('*').eq('id', 1).maybeSingle(),
      sb.from('sipades_penduduk').select('*').order('nama', { ascending: true }),
      sb.from('sipades_surat').select('*').order('created_at', { ascending: false }).order('id', { ascending: false })
    ]);

    if (cfgRes.error) throw cfgRes.error;
    if (penRes.error) throw penRes.error;
    if (surRes.error) throw surRes.error;

    state.config = mapConfigFromDB(cfgRes.data);
    state.penduduk = (penRes.data || []).map(mapPendudukFromDB);
    state.surat = (surRes.data || []).map(mapSuratFromDB);
    setSyncPill('Database Online · Live');
  }

  function scheduleRealtimeRefresh() {
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(async () => {
      if (!state.currentUser) return;
      try {
        await fetchAllData();
        renderAll();
      } catch (err) {
        console.error('Realtime refresh error:', err);
      }
    }, 250);
  }

  function subscribeRealtime() {
    unsubscribeRealtime();
    state.realtimeChannel = sb
      .channel('sipades-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sipades_surat' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sipades_penduduk' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sipades_desa_config' }, scheduleRealtimeRefresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setSyncPill('Database Online · Live');
        }
      });
  }

  function unsubscribeRealtime() {
    if (state.realtimeChannel) {
      sb.removeChannel(state.realtimeChannel);
      state.realtimeChannel = null;
    }
  }

  // ================= AUTH & NAVIGATION =================
  async function loadStaffProfile(userId) {
    const { data, error } = await sb
      .from('sipades_staff')
      .select('user_id, username, email, nama, role, role_label, initials')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('Akun ini tidak terdaftar sebagai aparat desa SIPADES.');
    return {
      userId: data.user_id,
      username: data.username,
      email: data.email,
      nama: data.nama,
      role: data.role,
      roleLabel: data.role_label,
      initials: data.initials
    };
  }

  async function handleLogin(usernameOrEmail, password) {
    const errorEl = document.getElementById('login-error');
    errorEl.classList.add('hidden');

    const raw = usernameOrEmail.trim().toLowerCase();
    const email = raw.includes('@') ? raw : (STAFF_EMAIL_MAP[raw] || `${raw}@sipades.desa.id`);

    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;

      state.currentUser = await loadStaffProfile(data.user.id);
      await fetchAllData();
      subscribeRealtime();
      showApp();
      showToast(`Selamat datang, ${state.currentUser.nama} (${state.currentUser.roleLabel})`);
    } catch (err) {
      const msg = err && err.message ? err.message : '';
      errorEl.textContent = msg.toLowerCase().includes('invalid login credentials')
        ? 'Username/email atau kata sandi salah. Gunakan username: operator, sekdes, atau kades.'
        : (msg || 'Login gagal. Periksa username/email dan kata sandi.');
      errorEl.classList.remove('hidden');
    }
  }

  async function logout() {
    unsubscribeRealtime();
    await sb.auth.signOut();
    state.currentUser = null;
    state.penduduk = [];
    state.surat = [];
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('login-form').reset();
    const pwdInput = document.getElementById('login-password');
    const toggleBtn = document.getElementById('toggle-password-btn');
    if (pwdInput) pwdInput.type = 'password';
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', 'false');
      toggleBtn.setAttribute('aria-label', 'Tampilkan kata sandi');
      toggleBtn.querySelector('.icon-eye-open').classList.remove('hidden');
      toggleBtn.querySelector('.icon-eye-closed').classList.add('hidden');
    }
  }

  async function bootstrapSession() {
    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session && data.session.user) {
        state.currentUser = await loadStaffProfile(data.session.user.id);
        await fetchAllData();
        subscribeRealtime();
        showApp();
      }
    } catch (err) {
      console.error('Session restore error:', err);
      await sb.auth.signOut();
    }
  }

  function showApp() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    const u = state.currentUser;
    document.getElementById('user-avatar').textContent = u.initials;
    document.getElementById('user-fullname').textContent = u.nama;
    document.getElementById('user-role-label').textContent = u.roleLabel;
    document.getElementById('current-date-pill').textContent = formatDateID(todayISO());

    const isOperator = u.role === 'operator';
    document.getElementById('nav-pengajuan').classList.toggle('hidden', !isOperator);
    document.getElementById('btn-quick-new').classList.toggle('hidden', !isOperator);
    document.getElementById('btn-add-penduduk').classList.toggle('hidden', u.role === 'kades');

    populateJenisSelects();
    initRekapControls();
    renderAll();
    switchView('dashboard');
  }

  const VIEW_META = {
    dashboard: { title: 'Dashboard Pelayanan', subtitle: 'Ringkasan alur persetujuan 3 peran dan layanan surat' },
    pengajuan: { title: 'Pengajuan Surat Baru', subtitle: 'Isi data otomatis dari NIK & cek kelengkapan berkas per dokumen' },
    antrean: { title: 'Daftar & Alur Surat', subtitle: 'Pemantauan, verifikasi Sekdes, persetujuan Kades, & surat elektronik' },
    penduduk: { title: 'Data Penduduk', subtitle: 'Basis data kependudukan berbasis NIK untuk pengisian surat otomatis' },
    rekap: { title: 'Rekap Pelayanan Surat', subtitle: 'Laporan pelayanan harian, bulanan, dan tahunan' },
    pengaturan: { title: 'Profil & Kop Surat Desa', subtitle: 'Konfigurasi identitas kantor desa dan pejabat penandatangan' }
  };

  function switchView(viewName) {
    document.querySelectorAll('.view-section').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const target = document.getElementById(`view-${viewName}`);
    const navBtn = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (target) target.classList.add('active');
    if (navBtn) navBtn.classList.add('active');

    const meta = VIEW_META[viewName] || VIEW_META.dashboard;
    document.getElementById('page-title').textContent = meta.title;
    document.getElementById('page-subtitle').textContent = meta.subtitle;

    closeMobileSidebar();

    if (viewName === 'rekap') renderRekap();
    if (viewName === 'antrean') renderSuratTable();
    if (viewName === 'penduduk') renderPendudukTable();
    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'pengaturan') fillConfigForm();
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.add('hidden');
  }

  // ================= RENDER ALL & BADGES =================
  function renderAll() {
    document.getElementById('sidebar-desa-name').textContent = state.config.desa;
    updateAntreanBadge();
    renderDashboard();
    renderSuratTable();
    renderPendudukTable();
    renderRekap();
    fillConfigForm();
  }

  function getActionableCountForRole(role) {
    if (role === 'operator') {
      return state.surat.filter((s) => s.status === 'Draft' || s.status === 'Perlu Revisi').length;
    }
    if (role === 'sekdes') {
      return state.surat.filter((s) => s.status === 'Menunggu Verifikasi Sekdes').length;
    }
    if (role === 'kades') {
      return state.surat.filter((s) => s.status === 'Menunggu Persetujuan Kades').length;
    }
    return 0;
  }

  function updateAntreanBadge() {
    const count = getActionableCountForRole(state.currentUser.role);
    const badge = document.getElementById('badge-antrean');
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
  }

  // ================= DASHBOARD =================
  function renderDashboard() {
    const total = state.surat.length;
    const waitSekdes = state.surat.filter((s) => s.status === 'Menunggu Verifikasi Sekdes').length;
    const waitKades = state.surat.filter((s) => s.status === 'Menunggu Persetujuan Kades').length;
    const terbit = state.surat.filter((s) => s.status === 'Disetujui / Terbit').length;

    document.getElementById('dashboard-kpis').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Permohonan Surat</div>
        <div class="kpi-value">${total}</div>
        <div class="kpi-sub">${state.penduduk.length} penduduk terdaftar</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Menunggu Verifikasi Sekdes</div>
        <div class="kpi-value">${waitSekdes}</div>
        <div class="kpi-sub">Tahap pemeriksaan berkas</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Menunggu Persetujuan Kades</div>
        <div class="kpi-value">${waitKades}</div>
        <div class="kpi-sub">Tahap pengesahan &amp; terbit</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Surat Disetujui / Terbit</div>
        <div class="kpi-value">${terbit}</div>
        <div class="kpi-sub">Bernomor surat otomatis</div>
      </div>
    `;

    document.getElementById('dashboard-letter-types').innerHTML = SURAT_TYPES.map((t) => `
      <div class="letter-mini-item">
        <div>
          <strong>${escapeHTML(t.nama)}</strong>
          <div><span>${t.requiredDocs.length} syarat berkas · Kode ${escapeHTML(t.kodeKlasifikasi)}</span></div>
        </div>
        <span class="badge badge-neutral">${escapeHTML(t.singkatan)}</span>
      </div>
    `).join('');

    const role = state.currentUser.role;
    let queue = [];
    let queueTitle = 'Tugas Perlu Tindakan Anda';
    if (role === 'operator') {
      queueTitle = 'Draft & Permohonan Perlu Revisi (Operator)';
      queue = state.surat.filter((s) => s.status === 'Draft' || s.status === 'Perlu Revisi');
    } else if (role === 'sekdes') {
      queueTitle = 'Antrean Verifikasi Sekretaris Desa';
      queue = state.surat.filter((s) => s.status === 'Menunggu Verifikasi Sekdes');
    } else {
      queueTitle = 'Antrean Persetujuan Kepala Desa';
      queue = state.surat.filter((s) => s.status === 'Menunggu Persetujuan Kades');
    }

    document.getElementById('dashboard-queue-title').textContent = queueTitle;
    const tbody = document.getElementById('dashboard-queue-body');
    if (queue.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">Tidak ada antrean yang menunggu tindakan Anda saat ini.</td></tr>`;
      return;
    }

    tbody.innerHTML = queue.map((s) => renderSuratRowHTML(s)).join('');
  }

  // ================= PENGAJUAN SURAT (OPERATOR) =================
  function populateJenisSelects() {
    const jenisSelect = document.getElementById('jenis-surat-select');
    const filterSelect = document.getElementById('surat-filter-jenis');
    const options = SURAT_TYPES.map((t) => `<option value="${t.id}">${escapeHTML(t.nama)} (${escapeHTML(t.kodeKlasifikasi)})</option>`).join('');

    const prevJenis = jenisSelect.value;
    jenisSelect.innerHTML = options;
    if (prevJenis) jenisSelect.value = prevJenis;

    const prevFilter = filterSelect.value;
    filterSelect.innerHTML = `<option value="">Semua Jenis Surat</option>${options}`;
    if (prevFilter) filterSelect.value = prevFilter;

    renderDynamicFieldsAndChecklist();
  }

  function renderDynamicFieldsAndChecklist(existingExtra = null, existingChecklist = null) {
    const jenis = getSuratType(document.getElementById('jenis-surat-select').value);
    const dynamicWrap = document.getElementById('dynamic-letter-fields');

    dynamicWrap.innerHTML = (jenis.extraFields || []).map((f) => {
      const val = existingExtra ? (existingExtra[f.key] || '') : '';
      if (f.type === 'select') {
        const opts = f.options.map((o) => `<option value="${escapeHTML(o)}" ${val === o ? 'selected' : ''}>${escapeHTML(o)}</option>`).join('');
        return `
          <div class="form-group">
            <label for="extra-${f.key}">${escapeHTML(f.label)} *</label>
            <select id="extra-${f.key}" data-extra-key="${f.key}" required>${opts}</select>
          </div>
        `;
      }
      return `
        <div class="form-group">
          <label for="extra-${f.key}">${escapeHTML(f.label)} *</label>
          <input type="text" id="extra-${f.key}" data-extra-key="${f.key}" value="${escapeHTML(val)}" placeholder="${escapeHTML(f.placeholder || '')}" required />
        </div>
      `;
    }).join('');

    const checklistWrap = document.getElementById('berkas-checklist');
    const items = jenis.requiredDocs.map((docLabel, idx) => {
      const matched = existingChecklist ? existingChecklist.find((c) => c.label === docLabel) : null;
      const checked = matched ? matched.checked : false;
      return `
        <label class="check-item ${checked ? 'checked' : ''}">
          <input type="checkbox" class="berkas-cb" data-label="${escapeHTML(docLabel)}" ${checked ? 'checked' : ''} />
          <span>${idx + 1}. ${escapeHTML(docLabel)}</span>
        </label>
      `;
    }).join('');
    checklistWrap.innerHTML = items;

    checklistWrap.querySelectorAll('.berkas-cb').forEach((cb) => {
      cb.addEventListener('change', () => {
        cb.closest('.check-item').classList.toggle('checked', cb.checked);
        updateChecklistCounter();
      });
    });
    updateChecklistCounter();
  }

  function updateChecklistCounter() {
    const all = document.querySelectorAll('#berkas-checklist .berkas-cb');
    const checked = document.querySelectorAll('#berkas-checklist .berkas-cb:checked');
    const counter = document.getElementById('checklist-counter');
    counter.textContent = `${checked.length} / ${all.length} Berkas`;
    counter.className = 'badge ' + (all.length > 0 && checked.length === all.length ? 'badge-success' : 'badge-warning');
  }

  function handleNikSearchInput(query) {
    const box = document.getElementById('nik-suggestions');
    const q = query.trim().toLowerCase();
    if (!q) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const matches = state.penduduk.filter(
      (p) => p.nik.toLowerCase().includes(q) || p.nama.toLowerCase().includes(q)
    ).slice(0, 8);

    if (matches.length === 0) {
      box.innerHTML = `<div class="suggestion-item"><span>Penduduk tidak ditemukan. Tambahkan di menu Data Penduduk.</span></div>`;
      box.classList.remove('hidden');
      return;
    }

    box.innerHTML = matches.map((p) => `
      <div class="suggestion-item" data-nik="${escapeHTML(p.nik)}">
        <strong>${escapeHTML(p.nama)} — ${escapeHTML(p.nik)}</strong>
        <span>${escapeHTML(p.alamat)} RT ${escapeHTML(p.rt)}/RW ${escapeHTML(p.rw)} · ${escapeHTML(p.pekerjaan)}</span>
      </div>
    `).join('');
    box.classList.remove('hidden');

    box.querySelectorAll('.suggestion-item[data-nik]').forEach((item) => {
      item.addEventListener('click', () => {
        const nik = item.getAttribute('data-nik');
        const resident = state.penduduk.find((p) => p.nik === nik);
        if (resident) selectResidentForForm(resident);
        box.classList.add('hidden');
      });
    });
  }

  function selectResidentForForm(resident) {
    state.selectedPenduduk = resident;
    document.getElementById('nik-search-input').value = `${resident.nik} - ${resident.nama}`;
    document.getElementById('af-nik').textContent = resident.nik;
    document.getElementById('af-kk').textContent = resident.noKk;
    document.getElementById('af-nama').textContent = resident.nama;
    document.getElementById('af-ttl').textContent = `${resident.tempatLahir}, ${formatDateID(resident.tglLahir)}`;
    document.getElementById('af-jk').textContent = resident.jk;
    document.getElementById('af-agama-kerja').textContent = `${resident.agama} / ${resident.pekerjaan}`;
    document.getElementById('af-alamat').textContent = `${resident.alamat}, RT ${resident.rt}/RW ${resident.rw}`;

    const st = document.getElementById('autofill-status');
    st.textContent = 'Terisi Otomatis';
    st.className = 'badge badge-success';
  }

  function resetPengajuanForm() {
    document.getElementById('pengajuan-form').reset();
    document.getElementById('edit-surat-id').value = '';
    document.getElementById('form-pengajuan-title').textContent = 'Formulir Pengajuan Surat Baru';
    state.selectedPenduduk = null;
    ['af-nik', 'af-kk', 'af-nama', 'af-ttl', 'af-jk', 'af-agama-kerja', 'af-alamat'].forEach((id) => {
      document.getElementById(id).textContent = '-';
    });
    const st = document.getElementById('autofill-status');
    st.textContent = 'Belum dipilih';
    st.className = 'badge badge-neutral';
    document.getElementById('nik-suggestions').classList.add('hidden');
    renderDynamicFieldsAndChecklist();
  }

  function collectPengajuanPayload(targetStatus) {
    if (!state.selectedPenduduk) {
      showToast('Pilih penduduk terlebih dahulu lewat pencarian NIK atau Nama.');
      return null;
    }

    const jenisId = document.getElementById('jenis-surat-select').value;
    const keperluan = document.getElementById('keperluan-input').value.trim();
    if (!keperluan) {
      showToast('Isi keterangan keperluan surat terlebih dahulu.');
      return null;
    }

    const extraData = {};
    let missingExtra = false;
    document.querySelectorAll('#dynamic-letter-fields [data-extra-key]').forEach((el) => {
      const val = el.value.trim();
      if (!val) missingExtra = true;
      extraData[el.getAttribute('data-extra-key')] = val;
    });
    if (missingExtra) {
      showToast('Lengkapi seluruh kolom rincian surat.');
      return null;
    }

    const checklist = [];
    document.querySelectorAll('#berkas-checklist .berkas-cb').forEach((cb) => {
      checklist.push({
        label: cb.getAttribute('data-label'),
        checked: cb.checked
      });
    });

    const checkedCount = checklist.filter((c) => c.checked).length;
    if (targetStatus === 'Menunggu Verifikasi Sekdes' && checkedCount < checklist.length) {
      const proceed = confirm(`Baru ${checkedCount} dari ${checklist.length} berkas yang dicentang. Tetap ajukan ke Sekretaris Desa?`);
      if (!proceed) return null;
    }

    return {
      jenisId,
      nik: state.selectedPenduduk.nik,
      pemohon: { ...state.selectedPenduduk },
      keperluan,
      extraData,
      checklist,
      checkedCount
    };
  }

  async function savePengajuan(targetStatus) {
    const payload = collectPengajuanPayload(targetStatus);
    if (!payload) return;

    const editId = document.getElementById('edit-surat-id').value;
    const actor = `${state.currentUser.nama} (${state.currentUser.roleLabel})`;
    const aksiText = targetStatus === 'Draft'
      ? `Menyimpan draft (${payload.checkedCount}/${payload.checklist.length} berkas)`
      : `Mengajukan permohonan ke Sekdes (${payload.checkedCount}/${payload.checklist.length} berkas)`;

    try {
      if (editId) {
        const existing = state.surat.find((s) => s.id === editId);
        const riwayat = [...(existing ? existing.riwayat : []), { waktu: nowTimestamp(), oleh: actor, aksi: aksiText }];
        const { error } = await sb
          .from('sipades_surat')
          .update({
            jenis_id: payload.jenisId,
            nik: payload.nik,
            pemohon: payload.pemohon,
            keperluan: payload.keperluan,
            extra_data: payload.extraData,
            checklist: payload.checklist,
            status: targetStatus,
            riwayat,
            updated_at: new Date().toISOString()
          })
          .eq('id', editId);
        if (error) throw error;
      } else {
        const { error } = await sb
          .from('sipades_surat')
          .insert({
            jenis_id: payload.jenisId,
            nik: payload.nik,
            pemohon: payload.pemohon,
            keperluan: payload.keperluan,
            extra_data: payload.extraData,
            checklist: payload.checklist,
            status: targetStatus,
            tanggal_pengajuan: todayISO(),
            riwayat: [{ waktu: nowTimestamp(), oleh: actor, aksi: aksiText }]
          });
        if (error) throw error;
      }

      await fetchAllData();
      resetPengajuanForm();
      renderAll();
      switchView('antrean');
      showToast(targetStatus === 'Draft' ? 'Permohonan disimpan sebagai Draft di database.' : 'Permohonan berhasil diajukan ke Sekretaris Desa.');
    } catch (err) {
      showToast(`Gagal menyimpan permohonan: ${err.message}`);
    }
  }

  function startEditSurat(suratId) {
    const surat = state.surat.find((s) => s.id === suratId);
    if (!surat) return;
    switchView('pengajuan');
    document.getElementById('edit-surat-id').value = surat.id;
    document.getElementById('form-pengajuan-title').textContent = `Edit / Revisi Permohonan (${surat.id})`;
    document.getElementById('jenis-surat-select').value = surat.jenisId;
    renderDynamicFieldsAndChecklist(surat.extraData, surat.checklist);
    const resident = state.penduduk.find((p) => p.nik === surat.nik) || surat.pemohon;
    selectResidentForForm(resident);
    document.getElementById('keperluan-input').value = surat.keperluan;
  }

  // ================= DAFTAR & ALUR SURAT =================
  function renderSuratRowHTML(s) {
    const jenis = getSuratType(s.jenisId);
    const checkedCount = s.checklist.filter((c) => c.checked).length;
    const nomorDisplay = s.nomorSurat ? `<strong>${escapeHTML(s.nomorSurat)}</strong><div class="small muted">${escapeHTML(s.id)}</div>` : `<strong>${escapeHTML(s.id)}</strong><div class="small muted">Belum bernomor</div>`;

    let quickAction = `<button type="button" class="btn btn-secondary btn-sm btn-detail" data-id="${escapeHTML(s.id)}">Detail / Proses</button>`;
    if (s.status === 'Disetujui / Terbit') {
      quickAction += ` <button type="button" class="btn btn-primary btn-sm btn-preview-letter" data-id="${escapeHTML(s.id)}">Surat Elektronik</button>`;
    }

    return `
      <tr>
        <td>${nomorDisplay}</td>
        <td>${escapeHTML(formatDateID(s.tanggalPengajuan))}</td>
        <td>
          <strong>${escapeHTML(s.pemohon.nama)}</strong>
          <div class="small muted">NIK: ${escapeHTML(s.nik)}</div>
        </td>
        <td>${escapeHTML(jenis.singkatan)}</td>
        <td><span class="badge ${checkedCount === s.checklist.length ? 'badge-success' : 'badge-warning'}">${checkedCount}/${s.checklist.length}</span></td>
        <td><span class="badge ${getStatusBadgeClass(s.status)}">${escapeHTML(s.status)}</span></td>
        <td><div class="table-actions">${quickAction}</div></td>
      </tr>
    `;
  }

  function renderSuratTable() {
    const q = (document.getElementById('surat-search').value || '').trim().toLowerCase();
    const filterJenis = document.getElementById('surat-filter-jenis').value;
    const filterStatus = document.getElementById('surat-filter-status').value;

    const filtered = state.surat.filter((s) => {
      if (filterJenis && s.jenisId !== filterJenis) return false;
      if (filterStatus && s.status !== filterStatus) return false;
      if (!q) return true;
      const jenis = getSuratType(s.jenisId);
      return (
        s.id.toLowerCase().includes(q) ||
        (s.nomorSurat && s.nomorSurat.toLowerCase().includes(q)) ||
        s.nik.toLowerCase().includes(q) ||
        (s.pemohon.nama || '').toLowerCase().includes(q) ||
        jenis.nama.toLowerCase().includes(q)
      );
    });

    const tbody = document.getElementById('surat-table-body');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Tidak ada data permohonan surat yang sesuai pencarian.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((s) => {
      const jenis = getSuratType(s.jenisId);
      const checkedCount = s.checklist.filter((c) => c.checked).length;
      const nomorDisplay = s.nomorSurat
        ? `<strong>${escapeHTML(s.nomorSurat)}</strong><div class="small muted">${escapeHTML(s.id)}</div>`
        : `<strong>${escapeHTML(s.id)}</strong><div class="small muted">Menunggu terbit</div>`;

      const actions = [`<button type="button" class="btn btn-secondary btn-sm btn-detail" data-id="${escapeHTML(s.id)}">Detail / Alur</button>`];
      if (s.status === 'Disetujui / Terbit') {
        actions.push(`<button type="button" class="btn btn-primary btn-sm btn-preview-letter" data-id="${escapeHTML(s.id)}">Lihat &amp; Salin</button>`);
      } else if (state.currentUser.role === 'operator' && (s.status === 'Draft' || s.status === 'Perlu Revisi')) {
        actions.push(`<button type="button" class="btn btn-warning btn-sm btn-edit-surat" data-id="${escapeHTML(s.id)}">Edit / Revisi</button>`);
      }

      return `
        <tr>
          <td>${nomorDisplay}</td>
          <td>${escapeHTML(formatDateID(s.tanggalPengajuan))}</td>
          <td>
            <strong>${escapeHTML(s.pemohon.nama)}</strong>
            <div class="small muted">NIK: ${escapeHTML(s.nik)}</div>
          </td>
          <td>${escapeHTML(jenis.nama)}</td>
          <td><span class="badge ${checkedCount === s.checklist.length ? 'badge-success' : 'badge-warning'}">${checkedCount}/${s.checklist.length} Berkas</span></td>
          <td><span class="badge ${getStatusBadgeClass(s.status)}">${escapeHTML(s.status)}</span></td>
          <td><div class="table-actions">${actions.join('')}</div></td>
        </tr>
      `;
    }).join('');
  }

  // ================= DETAIL & APPROVAL MODAL =================
  function openDetailModal(suratId) {
    const s = state.surat.find((item) => item.id === suratId);
    if (!s) return;
    const jenis = getSuratType(s.jenisId);
    const role = state.currentUser.role;

    document.getElementById('modal-detail-title').textContent = `${jenis.nama} (${s.id})`;
    const badge = document.getElementById('modal-detail-badge');
    badge.textContent = s.status;
    badge.className = `badge ${getStatusBadgeClass(s.status)}`;

    const extraRows = (jenis.extraFields || []).map((f) => `
      <div><span>${escapeHTML(f.label)}</span><strong>${escapeHTML((s.extraData && s.extraData[f.key]) || '-')}</strong></div>
    `).join('');

    const canSekdesCheck = role === 'sekdes' && s.status === 'Menunggu Verifikasi Sekdes';
    const checklistHTML = s.checklist.map((c, idx) => `
      <label class="check-item ${c.checked ? 'checked' : ''}">
        <input type="checkbox" class="detail-cb" data-idx="${idx}" ${c.checked ? 'checked' : ''} ${canSekdesCheck ? '' : 'disabled'} />
        <span>${idx + 1}. ${escapeHTML(c.label)}</span>
      </label>
    `).join('');

    let noteSection = '';
    if (canSekdesCheck) {
      noteSection = `
        <div class="detail-section">
          <h4>Catatan Verifikasi Sekretaris Desa</h4>
          <textarea id="detail-action-note" rows="2" placeholder="Tulis hasil verifikasi berkas atau alasan revisi...">${escapeHTML(s.catatanSekdes || '')}</textarea>
        </div>
      `;
    } else if (role === 'kades' && s.status === 'Menunggu Persetujuan Kades') {
      noteSection = `
        <div class="detail-section">
          <h4>Catatan Persetujuan Kepala Desa</h4>
          <textarea id="detail-action-note" rows="2" placeholder="Opsional: catatan pengesahan atau alasan pengembalian...">${escapeHTML(s.catatanKades || '')}</textarea>
        </div>
      `;
    }

    const bodyHTML = `
      <div class="detail-section">
        <h4>Informasi Permohonan &amp; Pemohon</h4>
        <div class="detail-kv">
          <div><span>Nomor Surat</span><strong>${escapeHTML(s.nomorSurat || 'Belum terbit (otomatis saat disetujui Kades)')}</strong></div>
          <div><span>Tanggal Pengajuan</span><strong>${escapeHTML(formatDateID(s.tanggalPengajuan))}</strong></div>
          <div><span>Nama Lengkap</span><strong>${escapeHTML(s.pemohon.nama)}</strong></div>
          <div><span>NIK / No. KK</span><strong>${escapeHTML(s.nik)} / ${escapeHTML(s.pemohon.noKk)}</strong></div>
          <div><span>Tempat, Tgl Lahir</span><strong>${escapeHTML(s.pemohon.tempatLahir)}, ${escapeHTML(formatDateID(s.pemohon.tglLahir))}</strong></div>
          <div><span>Alamat</span><strong>${escapeHTML(s.pemohon.alamat)} RT ${escapeHTML(s.pemohon.rt)}/RW ${escapeHTML(s.pemohon.rw)}</strong></div>
          ${extraRows}
          <div class="span-2"><span>Keperluan</span><strong>${escapeHTML(s.keperluan)}</strong></div>
          ${s.catatanSekdes ? `<div class="span-2"><span>Catatan Sekdes</span><strong>${escapeHTML(s.catatanSekdes)}</strong></div>` : ''}
          ${s.catatanKades ? `<div class="span-2"><span>Catatan Kades</span><strong>${escapeHTML(s.catatanKades)}</strong></div>` : ''}
        </div>
      </div>

      <div class="detail-section">
        <h4>Cek Kelengkapan Berkas per Dokumen</h4>
        <div class="checklist-items">${checklistHTML}</div>
      </div>

      ${noteSection}

      <div class="detail-section">
        <h4>Riwayat Alur Persetujuan 3 Peran</h4>
        <div class="timeline-list">
          ${s.riwayat.map((r) => `
            <div class="timeline-item">
              <strong>${escapeHTML(r.aksi)}</strong>
              <span class="muted">${escapeHTML(r.waktu)} · ${escapeHTML(r.oleh)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('modal-detail-body').innerHTML = bodyHTML;

    if (canSekdesCheck) {
      document.querySelectorAll('#modal-detail-body .detail-cb').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.check-item').classList.toggle('checked', cb.checked);
        });
      });
    }

    const footer = document.getElementById('modal-detail-footer');
    const buttons = [];

    if (s.status === 'Disetujui / Terbit') {
      buttons.push(`<button type="button" class="btn btn-primary" id="md-btn-letter">Lihat / Salin / Cetak Surat</button>`);
    } else {
      buttons.push(`<button type="button" class="btn btn-secondary" id="md-btn-letter">Pratinjau Draft Surat</button>`);
    }

    if (role === 'operator' && (s.status === 'Draft' || s.status === 'Perlu Revisi')) {
      buttons.push(`<button type="button" class="btn btn-warning" id="md-btn-edit">Edit / Lengkapi Berkas</button>`);
      buttons.push(`<button type="button" class="btn btn-outline-danger" id="md-btn-delete">Hapus</button>`);
    }

    if (canSekdesCheck) {
      buttons.push(`<button type="button" class="btn btn-warning" id="md-btn-revise">Kembalikan untuk Revisi</button>`);
      buttons.push(`<button type="button" class="btn btn-danger" id="md-btn-reject">Tolak</button>`);
      buttons.push(`<button type="button" class="btn btn-primary" id="md-btn-forward">Verifikasi &amp; Teruskan ke Kades →</button>`);
    }

    if (role === 'kades' && s.status === 'Menunggu Persetujuan Kades') {
      buttons.push(`<button type="button" class="btn btn-warning" id="md-btn-revise">Kembalikan untuk Revisi</button>`);
      buttons.push(`<button type="button" class="btn btn-danger" id="md-btn-reject">Tolak</button>`);
      buttons.push(`<button type="button" class="btn btn-primary" id="md-btn-approve">Setujui &amp; Terbitkan Surat ✓</button>`);
    }

    buttons.push(`<button type="button" class="btn btn-ghost modal-close" data-close="modal-detail">Tutup</button>`);
    footer.innerHTML = buttons.join('');

    const btnLetter = document.getElementById('md-btn-letter');
    if (btnLetter) btnLetter.onclick = () => { closeModal('modal-detail'); openLetterPreview(s.id); };

    const btnEdit = document.getElementById('md-btn-edit');
    if (btnEdit) btnEdit.onclick = () => { closeModal('modal-detail'); startEditSurat(s.id); };

    const btnDelete = document.getElementById('md-btn-delete');
    if (btnDelete) {
      btnDelete.onclick = async () => {
        if (!confirm('Hapus permohonan ini dari database?')) return;
        try {
          const { error } = await sb.from('sipades_surat').delete().eq('id', s.id);
          if (error) throw error;
          await fetchAllData();
          closeModal('modal-detail');
          renderAll();
          showToast('Permohonan berhasil dihapus.');
        } catch (err) {
          showToast(`Gagal menghapus: ${err.message}`);
        }
      };
    }

    const btnForward = document.getElementById('md-btn-forward');
    if (btnForward) btnForward.onclick = () => processSekdesDecision(s.id, 'forward');

    const btnApprove = document.getElementById('md-btn-approve');
    if (btnApprove) btnApprove.onclick = () => processKadesDecision(s.id, 'approve');

    const btnRevise = document.getElementById('md-btn-revise');
    if (btnRevise) {
      btnRevise.onclick = () => {
        if (role === 'sekdes') processSekdesDecision(s.id, 'revise');
        else processKadesDecision(s.id, 'revise');
      };
    }

    const btnReject = document.getElementById('md-btn-reject');
    if (btnReject) {
      btnReject.onclick = () => {
        if (role === 'sekdes') processSekdesDecision(s.id, 'reject');
        else processKadesDecision(s.id, 'reject');
      };
    }

    openModal('modal-detail');
  }

  async function processSekdesDecision(suratId, action) {
    const s = state.surat.find((item) => item.id === suratId);
    if (!s) return;
    const note = (document.getElementById('detail-action-note').value || '').trim();

    const updatedChecklist = s.checklist.map((item) => ({ ...item }));
    document.querySelectorAll('#modal-detail-body .detail-cb').forEach((cb) => {
      const i = parseInt(cb.getAttribute('data-idx'), 10);
      if (updatedChecklist[i]) updatedChecklist[i].checked = cb.checked;
    });

    if ((action === 'revise' || action === 'reject') && !note) {
      showToast('Mohon tuliskan catatan alasan revisi atau penolakan.');
      return;
    }

    const actor = `${state.currentUser.nama} (${state.currentUser.roleLabel})`;
    const catatanSekdes = note || 'Berkas telah diverifikasi dan lengkap.';
    let newStatus = s.status;
    let aksiLog = '';

    if (action === 'forward') {
      newStatus = 'Menunggu Persetujuan Kades';
      aksiLog = 'Memverifikasi berkas & meneruskan ke Kepala Desa';
    } else if (action === 'revise') {
      newStatus = 'Perlu Revisi';
      aksiLog = `Mengembalikan untuk revisi: ${note}`;
    } else {
      newStatus = 'Ditolak';
      aksiLog = `Menolak permohonan: ${note}`;
    }

    const updatedRiwayat = [...s.riwayat, { waktu: nowTimestamp(), oleh: actor, aksi: aksiLog }];

    try {
      const { error } = await sb
        .from('sipades_surat')
        .update({
          checklist: updatedChecklist,
          catatan_sekdes: catatanSekdes,
          status: newStatus,
          riwayat: updatedRiwayat,
          updated_at: new Date().toISOString()
        })
        .eq('id', s.id);
      if (error) throw error;

      await fetchAllData();
      closeModal('modal-detail');
      renderAll();
      showToast(
        action === 'forward'
          ? 'Surat diverifikasi dan diteruskan ke Kepala Desa.'
          : action === 'revise'
            ? 'Permohonan dikembalikan ke Operator untuk revisi.'
            : 'Permohonan ditolak.'
      );
    } catch (err) {
      showToast(`Gagal memproses verifikasi Sekdes: ${err.message}`);
    }
  }

  async function processKadesDecision(suratId, action) {
    const s = state.surat.find((item) => item.id === suratId);
    if (!s) return;
    const note = (document.getElementById('detail-action-note').value || '').trim();

    if ((action === 'revise' || action === 'reject') && !note) {
      showToast('Mohon tuliskan catatan alasan pengembalian atau penolakan.');
      return;
    }

    const actor = `${state.currentUser.nama} (${state.currentUser.roleLabel})`;

    try {
      if (action === 'approve') {
        const { data, error } = await sb.rpc('sipades_issue_surat', {
          p_surat_id: s.id,
          p_catatan_kades: note,
          p_actor: actor,
          p_waktu: nowTimestamp()
        });
        if (error) throw error;
        await fetchAllData();
        closeModal('modal-detail');
        renderAll();
        showToast(`Surat disetujui dan diterbitkan dengan nomor ${data.nomor_surat}`);
        return;
      }

      const newStatus = action === 'revise' ? 'Perlu Revisi' : 'Ditolak';
      const aksiLog = action === 'revise'
        ? `Kepala Desa mengembalikan untuk revisi: ${note}`
        : `Kepala Desa menolak permohonan: ${note}`;

      const { error } = await sb
        .from('sipades_surat')
        .update({
          catatan_kades: note,
          status: newStatus,
          riwayat: [...s.riwayat, { waktu: nowTimestamp(), oleh: actor, aksi: aksiLog }],
          updated_at: new Date().toISOString()
        })
        .eq('id', s.id);
      if (error) throw error;

      await fetchAllData();
      closeModal('modal-detail');
      renderAll();
      showToast(action === 'revise' ? 'Permohonan dikembalikan untuk revisi.' : 'Permohonan ditolak oleh Kepala Desa.');
    } catch (err) {
      showToast(`Gagal memproses keputusan Kepala Desa: ${err.message}`);
    }
  }

  // ================= OFFICIAL LETTER GENERATOR (ELEKTRONIK + SALIN + CETAK) =================
  function buildLetterContentData(s) {
    const jenis = getSuratType(s.jenisId);
    const p = s.pemohon;
    const cfg = state.config;
    const nomorDisplay = s.nomorSurat || '[DRAFT - BELUM BERNOMOR RESMI]';
    const tanggalSurat = formatDateID(s.tanggalTerbit || todayISO());

    const intro = `Yang bertanda tangan di bawah ini Kepala ${cfg.desa}, ${cfg.kecamatan}, ${cfg.kabupaten}, menerangkan dengan sebenarnya bahwa:`;
    let bodyNote = '';
    const extraPairs = [];

    if (s.jenisId === 'ktp') {
      extraPairs.push(['Jenis Permohonan', (s.extraData && s.extraData.jenisPermohonanKtp) || 'Perekaman KTP']);
      bodyNote = `Orang tersebut di atas adalah benar-benar warga ${cfg.desa} yang berdomisili di alamat tersebut dan mengajukan pengantar pembuatan/penggantian Kartu Tanda Penduduk Elektronik (KTP-el).`;
    } else if (s.jenisId === 'domisili') {
      extraPairs.push(['Lama Tinggal', (s.extraData && s.extraData.lamaTinggal) || '-']);
      bodyNote = `Orang tersebut di atas adalah benar-benar penduduk yang bertempat tinggal dan berdomisili tetap di wilayah ${cfg.desa}, ${cfg.kecamatan}, ${cfg.kabupaten}.`;
    } else if (s.jenisId === 'sktm') {
      extraPairs.push(['Penghasilan / Bulan', (s.extraData && s.extraData.penghasilanBulanan) || '-']);
      extraPairs.push(['Jumlah Tanggungan', (s.extraData && s.extraData.jumlahTanggungan) || '-']);
      bodyNote = `Berdasarkan pengamatan dan pengantar Ketua RT/RW setempat, nama tersebut di atas benar tergolong keluarga kurang mampu secara ekonomi.`;
    } else if (s.jenisId === 'usaha') {
      extraPairs.push(['Nama / Jenis Usaha', (s.extraData && s.extraData.namaUsaha) || '-']);
      extraPairs.push(['Lokasi Usaha', (s.extraData && s.extraData.alamatUsaha) || '-']);
      bodyNote = `Orang tersebut di atas adalah benar-benar warga ${cfg.desa} yang memiliki dan menjalankan usaha produktif sebagaimana tercantum di atas.`;
    } else if (s.jenisId === 'skck') {
      extraPairs.push(['Keperluan SKCK', (s.extraData && s.extraData.tujuanSkck) || s.keperluan]);
      bodyNote = `Orang tersebut di atas adalah benar-benar warga ${cfg.desa} yang berkelakuan baik dan tidak sedang tersangkut perkara hukum di tingkat desa.`;
    } else if (s.jenisId === 'kelahiran') {
      extraPairs.push(['Nama Anak / Bayi', (s.extraData && s.extraData.namaBayi) || '-']);
      extraPairs.push(['Tempat, Tgl Lahir Bayi', (s.extraData && s.extraData.ttlBayi) || '-']);
      extraPairs.push(['Nama Ayah & Ibu', (s.extraData && s.extraData.namaOrangTua) || '-']);
      bodyNote = `Berdasarkan data kelahiran yang dilaporkan kepada Pemerintah ${cfg.desa}, telah lahir seorang anak sebagaimana identitas tersebut di atas untuk keperluan pengurusan Akta Kelahiran.`;
    }

    return { jenis, p, cfg, nomorDisplay, tanggalSurat, intro, bodyNote, extraPairs };
  }

  function openLetterPreview(suratId) {
    const s = state.surat.find((item) => item.id === suratId);
    if (!s) return;

    const { jenis, p, cfg, nomorDisplay, tanggalSurat, intro, bodyNote, extraPairs } = buildLetterContentData(s);
    const isIssued = s.status === 'Disetujui / Terbit';

    const extraHTML = extraPairs.map(([k, v]) => `
      <tr><td>${escapeHTML(k)}</td><td>:</td><td><strong>${escapeHTML(v)}</strong></td></tr>
    `).join('');

    const paperHTML = `
      <div class="kop-surat">
        <div class="kop-logo">PEMDES</div>
        <div class="kop-text">
          <div class="kop-pemkab">PEMERINTAH ${escapeHTML(cfg.kabupaten)}</div>
          <div class="kop-kec">${escapeHTML(cfg.kecamatan)}</div>
          <div class="kop-desa">PEMERINTAH ${escapeHTML(cfg.desa)}</div>
          <div class="kop-alamat">${escapeHTML(cfg.alamat)} · Kode Pos ${escapeHTML(cfg.kodePos)}</div>
        </div>
      </div>

      <div class="letter-title-block">
        <h4>${escapeHTML(jenis.nama)}</h4>
        <p>Nomor : ${escapeHTML(nomorDisplay)}</p>
      </div>

      <p>${escapeHTML(intro)}</p>

      <table class="letter-table">
        <tr><td>Nama Lengkap</td><td>:</td><td><strong>${escapeHTML(p.nama)}</strong></td></tr>
        <tr><td>NIK</td><td>:</td><td>${escapeHTML(p.nik)}</td></tr>
        <tr><td>No. Kartu Keluarga</td><td>:</td><td>${escapeHTML(p.noKk)}</td></tr>
        <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>${escapeHTML(p.tempatLahir)}, ${escapeHTML(formatDateID(p.tglLahir))}</td></tr>
        <tr><td>Jenis Kelamin</td><td>:</td><td>${escapeHTML(p.jk)}</td></tr>
        <tr><td>Agama</td><td>:</td><td>${escapeHTML(p.agama)}</td></tr>
        <tr><td>Status Perkawinan</td><td>:</td><td>${escapeHTML(p.statusKawin)}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${escapeHTML(p.pekerjaan)}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${escapeHTML(p.alamat)}, RT ${escapeHTML(p.rt)} / RW ${escapeHTML(p.rw)}, ${escapeHTML(cfg.desa)}</td></tr>
        ${extraHTML}
        <tr><td>Keperluan</td><td>:</td><td>${escapeHTML(s.keperluan)}</td></tr>
      </table>

      <p>${escapeHTML(bodyNote)}</p>
      <p style="margin-top: 10px;">Demikian surat ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>

      <div class="letter-sign">
        <div class="sign-box">
          <div>${escapeHTML(cfg.desa.replace(/^Desa\s+/i, ''))}, ${escapeHTML(tanggalSurat)}</div>
          <div>Kepala ${escapeHTML(cfg.desa)}</div>
          <div class="sign-space">
            ${isIssued ? '<span class="digital-stamp">DISETUJUI SECARA ELEKTRONIK</span>' : '<span class="muted">(Menunggu Persetujuan Kades)</span>'}
          </div>
          <div><strong><u>${escapeHTML(cfg.namaKades)}</u></strong></div>
        </div>
      </div>
    `;

    document.getElementById('letter-paper').innerHTML = paperHTML;
    document.getElementById('btn-copy-letter').onclick = () => copyLetterPlainText(s);
    openModal('modal-letter');
  }

  function copyLetterPlainText(s) {
    const { jenis, p, cfg, nomorDisplay, tanggalSurat, intro, bodyNote, extraPairs } = buildLetterContentData(s);
    const lines = [
      `PEMERINTAH ${cfg.kabupaten.toUpperCase()}`,
      `${cfg.kecamatan.toUpperCase()}`,
      `PEMERINTAH ${cfg.desa.toUpperCase()}`,
      `${cfg.alamat} - Kode Pos ${cfg.kodePos}`,
      '============================================================',
      `${jenis.nama.toUpperCase()}`,
      `Nomor: ${nomorDisplay}`,
      '',
      intro,
      '',
      `Nama Lengkap       : ${p.nama}`,
      `NIK                : ${p.nik}`,
      `No. KK             : ${p.noKk}`,
      `Tempat/Tgl Lahir   : ${p.tempatLahir}, ${formatDateID(p.tglLahir)}`,
      `Jenis Kelamin      : ${p.jk}`,
      `Agama              : ${p.agama}`,
      `Status Perkawinan  : ${p.statusKawin}`,
      `Pekerjaan          : ${p.pekerjaan}`,
      `Alamat             : ${p.alamat}, RT ${p.rt}/RW ${p.rw}, ${cfg.desa}`,
      ...extraPairs.map(([k, v]) => `${k.padEnd(19, ' ')}: ${v}`),
      `Keperluan          : ${s.keperluan}`,
      '',
      bodyNote,
      'Demikian surat ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
      '',
      `${cfg.desa.replace(/^Desa\s+/i, '')}, ${tanggalSurat}`,
      `Kepala ${cfg.desa}`,
      '',
      cfg.namaKades
    ];
    const text = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast('Teks surat elektronik berhasil disalin ke clipboard.');
      }).catch(() => fallbackCopyText(text));
    } else {
      fallbackCopyText(text);
    }
  }

  function fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Teks surat elektronik berhasil disalin.');
    } catch {
      showToast('Gagal menyalin teks surat secara otomatis.');
    }
    document.body.removeChild(ta);
  }

  // ================= DATA PENDUDUK =================
  function renderPendudukTable() {
    const q = (document.getElementById('penduduk-search').value || '').trim().toLowerCase();
    const filtered = state.penduduk.filter((p) => {
      if (!q) return true;
      return p.nik.toLowerCase().includes(q) || p.nama.toLowerCase().includes(q) || p.alamat.toLowerCase().includes(q);
    });

    const tbody = document.getElementById('penduduk-table-body');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">Data penduduk tidak ditemukan.</td></tr>`;
      return;
    }

    const canEdit = state.currentUser.role !== 'kades';
    tbody.innerHTML = filtered.map((p) => `
      <tr>
        <td><code>${escapeHTML(p.nik)}</code></td>
        <td><code>${escapeHTML(p.noKk)}</code></td>
        <td><strong>${escapeHTML(p.nama)}</strong></td>
        <td>${p.jk === 'Laki-laki' ? 'L' : 'P'}</td>
        <td>${escapeHTML(p.tempatLahir)}, ${escapeHTML(formatDateID(p.tglLahir))}</td>
        <td>${escapeHTML(p.pekerjaan)}</td>
        <td>${escapeHTML(p.alamat)} (RT ${escapeHTML(p.rt)}/RW ${escapeHTML(p.rw)})</td>
        <td>
          <div class="table-actions">
            ${canEdit ? `<button type="button" class="btn btn-secondary btn-sm btn-edit-penduduk" data-nik="${escapeHTML(p.nik)}">Edit</button>` : ''}
            ${canEdit ? `<button type="button" class="btn btn-outline-danger btn-sm btn-del-penduduk" data-nik="${escapeHTML(p.nik)}">Hapus</button>` : '<span class="muted small">Lihat</span>'}
          </div>
        </td>
      </tr>
    `).join('');
  }

  function openPendudukModal(editNik = null) {
    const form = document.getElementById('penduduk-form');
    form.reset();
    document.getElementById('penduduk-edit-nik').value = editNik || '';
    const nikInput = document.getElementById('p-nik');

    if (editNik) {
      const p = state.penduduk.find((item) => item.nik === editNik);
      if (!p) return;
      document.getElementById('modal-penduduk-title').textContent = `Edit Data Penduduk (${p.nama})`;
      nikInput.value = p.nik;
      nikInput.readOnly = true;
      document.getElementById('p-kk').value = p.noKk;
      document.getElementById('p-nama').value = p.nama;
      document.getElementById('p-tempat-lahir').value = p.tempatLahir;
      document.getElementById('p-tgl-lahir').value = p.tglLahir;
      document.getElementById('p-jk').value = p.jk;
      document.getElementById('p-agama').value = p.agama;
      document.getElementById('p-status-kawin').value = p.statusKawin;
      document.getElementById('p-pekerjaan').value = p.pekerjaan;
      document.getElementById('p-alamat').value = p.alamat;
      document.getElementById('p-rt').value = p.rt;
      document.getElementById('p-rw').value = p.rw;
    } else {
      document.getElementById('modal-penduduk-title').textContent = 'Tambah Data Penduduk Baru';
      nikInput.readOnly = false;
    }
    openModal('modal-penduduk');
  }

  async function savePendudukForm(e) {
    e.preventDefault();
    const editNik = document.getElementById('penduduk-edit-nik').value;
    const data = {
      nik: document.getElementById('p-nik').value.trim(),
      noKk: document.getElementById('p-kk').value.trim(),
      nama: document.getElementById('p-nama').value.trim(),
      tempatLahir: document.getElementById('p-tempat-lahir').value.trim(),
      tglLahir: document.getElementById('p-tgl-lahir').value,
      jk: document.getElementById('p-jk').value,
      agama: document.getElementById('p-agama').value,
      statusKawin: document.getElementById('p-status-kawin').value,
      pekerjaan: document.getElementById('p-pekerjaan').value.trim(),
      alamat: document.getElementById('p-alamat').value.trim(),
      rt: document.getElementById('p-rt').value.trim(),
      rw: document.getElementById('p-rw').value.trim()
    };

    try {
      if (editNik) {
        const { error } = await sb
          .from('sipades_penduduk')
          .update(mapPendudukToDB(data))
          .eq('nik', editNik);
        if (error) throw error;
        showToast('Data penduduk berhasil diperbarui.');
      } else {
        const { error } = await sb
          .from('sipades_penduduk')
          .insert(mapPendudukToDB(data));
        if (error) throw error;
        showToast('Penduduk baru berhasil ditambahkan ke database.');
      }

      await fetchAllData();
      closeModal('modal-penduduk');
      renderAll();
    } catch (err) {
      showToast(`Gagal menyimpan data penduduk: ${err.message}`);
    }
  }

  // ================= REKAP PELAYANAN (HARIAN / BULANAN / TAHUNAN) =================
  function initRekapControls() {
    const today = todayISO();
    document.getElementById('rekap-date').value = today;
    document.getElementById('rekap-month').value = today.slice(0, 7);

    const years = new Set([parseInt(today.slice(0, 4), 10)]);
    state.surat.forEach((s) => {
      if (s.tanggalPengajuan) years.add(parseInt(s.tanggalPengajuan.slice(0, 4), 10));
    });
    const yearSelect = document.getElementById('rekap-year');
    yearSelect.innerHTML = Array.from(years).sort((a, b) => b - a).map((y) => `<option value="${y}">${y}</option>`).join('');
  }

  function getFilteredRekapData() {
    const period = state.rekapPeriod;
    let label = '';
    let items = [];

    if (period === 'harian') {
      const d = document.getElementById('rekap-date').value || todayISO();
      label = `Harian (${formatDateID(d)})`;
      items = state.surat.filter((s) => s.tanggalPengajuan === d);
    } else if (period === 'bulanan') {
      const m = document.getElementById('rekap-month').value || todayISO().slice(0, 7);
      label = `Bulanan (${m})`;
      items = state.surat.filter((s) => (s.tanggalPengajuan || '').startsWith(m));
    } else {
      const y = document.getElementById('rekap-year').value || todayISO().slice(0, 4);
      label = `Tahunan (${y})`;
      items = state.surat.filter((s) => (s.tanggalPengajuan || '').startsWith(y));
    }

    return { period, label, items };
  }

  function renderRekap() {
    const { items } = getFilteredRekapData();
    const total = items.length;
    const terbit = items.filter((s) => s.status === 'Disetujui / Terbit').length;
    const proses = items.filter((s) => s.status === 'Menunggu Verifikasi Sekdes' || s.status === 'Menunggu Persetujuan Kades' || s.status === 'Draft').length;
    const revisiTolak = items.filter((s) => s.status === 'Perlu Revisi' || s.status === 'Ditolak').length;

    document.getElementById('rekap-summary-cards').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Pelayanan Periode</div>
        <div class="kpi-value">${total}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Surat Terbit</div>
        <div class="kpi-value">${terbit}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Dalam Proses / Antrean</div>
        <div class="kpi-value">${proses}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Revisi / Ditolak</div>
        <div class="kpi-value">${revisiTolak}</div>
      </div>
    `;

    document.getElementById('rekap-by-type-body').innerHTML = SURAT_TYPES.map((t) => {
      const sub = items.filter((s) => s.jenisId === t.id);
      const tTerbit = sub.filter((s) => s.status === 'Disetujui / Terbit').length;
      const tProses = sub.filter((s) => s.status === 'Menunggu Verifikasi Sekdes' || s.status === 'Menunggu Persetujuan Kades' || s.status === 'Draft').length;
      const tRevisi = sub.filter((s) => s.status === 'Perlu Revisi' || s.status === 'Ditolak').length;
      return `
        <tr>
          <td><strong>${escapeHTML(t.nama)}</strong></td>
          <td>${sub.length}</td>
          <td>${tTerbit}</td>
          <td>${tProses}</td>
          <td>${tRevisi}</td>
        </tr>
      `;
    }).join('');

    const detailBody = document.getElementById('rekap-detail-body');
    if (items.length === 0) {
      detailBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Tidak ada data pelayanan pada periode yang dipilih.</td></tr>`;
      return;
    }

    detailBody.innerHTML = items.map((s) => {
      const jenis = getSuratType(s.jenisId);
      return `
        <tr>
          <td>${escapeHTML(formatDateID(s.tanggalPengajuan))}</td>
          <td>${escapeHTML(s.nomorSurat || s.id)}</td>
          <td>${escapeHTML(s.pemohon.nama)} (${escapeHTML(s.nik)})</td>
          <td>${escapeHTML(jenis.nama)}</td>
          <td><span class="badge ${getStatusBadgeClass(s.status)}">${escapeHTML(s.status)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function exportRekapCSV() {
    const { label, items } = getFilteredRekapData();
    const header = ['Tanggal', 'ID Registrasi', 'Nomor Surat', 'NIK', 'Nama Pemohon', 'Jenis Surat', 'Status'];
    const rows = items.map((s) => [
      s.tanggalPengajuan,
      s.id,
      s.nomorSurat || '-',
      s.nik,
      s.pemohon.nama,
      getSuratType(s.jenisId).nama,
      s.status
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-pelayanan-${label.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV rekap pelayanan berhasil diunduh.');
  }

  function printRekap() {
    const { label, items } = getFilteredRekapData();
    const cfg = state.config;
    const rowsHTML = items.length === 0
      ? '<tr><td colspan="6" style="text-align:center;padding:14px;">Tidak ada transaksi pada periode ini.</td></tr>'
      : items.map((s, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${escapeHTML(formatDateID(s.tanggalPengajuan))}</td>
            <td>${escapeHTML(s.nomorSurat || s.id)}</td>
            <td>${escapeHTML(s.pemohon.nama)} (${escapeHTML(s.nik)})</td>
            <td>${escapeHTML(getSuratType(s.jenisId).nama)}</td>
            <td>${escapeHTML(s.status)}</td>
          </tr>
        `).join('');

    document.getElementById('print-rekap-area').innerHTML = `
      <div style="text-align:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:16px;">
        <h2 style="margin:0;">PEMERINTAH ${escapeHTML(cfg.desa.toUpperCase())}</h2>
        <p style="margin:2px 0;">${escapeHTML(cfg.kecamatan)}, ${escapeHTML(cfg.kabupaten)}</p>
        <h3 style="margin:10px 0 0;">LAPORAN REKAPITULASI PELAYANAN SURAT — ${escapeHTML(label.toUpperCase())}</h3>
      </div>
      <table border="1" cellspacing="0" cellpadding="6" style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f2f4f3;">
            <th>No</th><th>Tanggal</th><th>Nomor / Reg</th><th>Pemohon (NIK)</th><th>Jenis Surat</th><th>Status</th>
          </tr>
        </thead>
        <tbody>${rowsHTML}</tbody>
      </table>
      <div style="margin-top:24px;display:flex;justify-content:flex-end;">
        <div style="text-align:center;width:240px;">
          <div>${escapeHTML(cfg.desa.replace(/^Desa\s+/i, ''))}, ${escapeHTML(formatDateID(todayISO()))}</div>
          <div>Mengetahui, Kepala ${escapeHTML(cfg.desa)}</div>
          <div style="height:56px;"></div>
          <strong><u>${escapeHTML(cfg.namaKades)}</u></strong>
        </div>
      </div>
    `;

    document.body.classList.add('printing-rekap');
    window.print();
  }

  // ================= DESA CONFIG =================
  function fillConfigForm() {
    const c = state.config;
    document.getElementById('cfg-kabupaten').value = c.kabupaten;
    document.getElementById('cfg-kecamatan').value = c.kecamatan;
    document.getElementById('cfg-desa').value = c.desa;
    document.getElementById('cfg-kode-desa').value = c.kodeDesa;
    document.getElementById('cfg-alamat').value = c.alamat;
    document.getElementById('cfg-kodepos').value = c.kodePos;
    document.getElementById('cfg-sekdes').value = c.namaSekdes;
    document.getElementById('cfg-kades').value = c.namaKades;
  }

  async function saveConfigForm(e) {
    e.preventDefault();
    const updated = {
      kabupaten: document.getElementById('cfg-kabupaten').value.trim(),
      kecamatan: document.getElementById('cfg-kecamatan').value.trim(),
      desa: document.getElementById('cfg-desa').value.trim(),
      kode_desa: document.getElementById('cfg-kode-desa').value.trim(),
      alamat: document.getElementById('cfg-alamat').value.trim(),
      kode_pos: document.getElementById('cfg-kodepos').value.trim(),
      nama_sekdes: document.getElementById('cfg-sekdes').value.trim(),
      nama_kades: document.getElementById('cfg-kades').value.trim(),
      updated_at: new Date().toISOString()
    };

    try {
      const { error } = await sb
        .from('sipades_desa_config')
        .update(updated)
        .eq('id', 1);
      if (error) throw error;
      await fetchAllData();
      renderAll();
      showToast('Profil & Kop Surat Desa berhasil disimpan ke database.');
    } catch (err) {
      showToast(`Gagal menyimpan profil desa: ${err.message}`);
    }
  }

  // ================= MODALS =================
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  // ================= EVENT WIRING =================
  function bindEvents() {
    const togglePasswordBtn = document.getElementById('toggle-password-btn');
    const loginPasswordInput = document.getElementById('login-password');
    if (togglePasswordBtn && loginPasswordInput) {
      togglePasswordBtn.addEventListener('click', () => {
        const isHidden = loginPasswordInput.type === 'password';
        loginPasswordInput.type = isHidden ? 'text' : 'password';
        togglePasswordBtn.setAttribute('aria-pressed', String(isHidden));
        togglePasswordBtn.setAttribute('aria-label', isHidden ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
        togglePasswordBtn.querySelector('.icon-eye-open').classList.toggle('hidden', isHidden);
        togglePasswordBtn.querySelector('.icon-eye-closed').classList.toggle('hidden', !isHidden);
      });
    }

    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      handleLogin(
        document.getElementById('login-username').value,
        document.getElementById('login-password').value
      );
    });

    document.querySelectorAll('.demo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleLogin(btn.getAttribute('data-user'), btn.getAttribute('data-pass'));
      });
    });

    document.getElementById('btn-logout').addEventListener('click', logout);
    document.getElementById('btn-about-system').addEventListener('click', () => openModal('modal-about'));

    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
    });

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.getAttribute('data-goto')));
    });

    document.getElementById('btn-quick-new').addEventListener('click', () => {
      resetPengajuanForm();
      switchView('pengajuan');
    });

    document.getElementById('open-sidebar-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.remove('hidden');
    });
    document.getElementById('close-sidebar-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    document.getElementById('jenis-surat-select').addEventListener('change', () => renderDynamicFieldsAndChecklist());
    document.getElementById('nik-search-input').addEventListener('input', (e) => handleNikSearchInput(e.target.value));
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrap')) {
        document.getElementById('nik-suggestions').classList.add('hidden');
      }
    });

    document.getElementById('btn-reset-pengajuan').addEventListener('click', resetPengajuanForm);
    document.getElementById('btn-save-draft').addEventListener('click', () => savePengajuan('Draft'));
    document.getElementById('pengajuan-form').addEventListener('submit', (e) => {
      e.preventDefault();
      savePengajuan('Menunggu Verifikasi Sekdes');
    });

    document.getElementById('surat-search').addEventListener('input', renderSuratTable);
    document.getElementById('surat-filter-jenis').addEventListener('change', renderSuratTable);
    document.getElementById('surat-filter-status').addEventListener('change', renderSuratTable);

    document.addEventListener('click', async (e) => {
      const detailBtn = e.target.closest('.btn-detail');
      if (detailBtn) openDetailModal(detailBtn.getAttribute('data-id'));

      const previewBtn = e.target.closest('.btn-preview-letter');
      if (previewBtn) openLetterPreview(previewBtn.getAttribute('data-id'));

      const editSuratBtn = e.target.closest('.btn-edit-surat');
      if (editSuratBtn) startEditSurat(editSuratBtn.getAttribute('data-id'));

      const editPendudukBtn = e.target.closest('.btn-edit-penduduk');
      if (editPendudukBtn) openPendudukModal(editPendudukBtn.getAttribute('data-nik'));

      const delPendudukBtn = e.target.closest('.btn-del-penduduk');
      if (delPendudukBtn) {
        const nik = delPendudukBtn.getAttribute('data-nik');
        if (!confirm(`Hapus data penduduk dengan NIK ${nik} dari database?`)) return;
        try {
          const { error } = await sb.from('sipades_penduduk').delete().eq('nik', nik);
          if (error) throw error;
          await fetchAllData();
          renderAll();
          showToast('Data penduduk dihapus.');
        } catch (err) {
          showToast(`Gagal menghapus penduduk: ${err.message}`);
        }
      }

      const closeBtn = e.target.closest('.modal-close');
      if (closeBtn) closeModal(closeBtn.getAttribute('data-close'));
    });

    document.getElementById('penduduk-search').addEventListener('input', renderPendudukTable);
    document.getElementById('btn-add-penduduk').addEventListener('click', () => openPendudukModal(null));
    document.getElementById('penduduk-form').addEventListener('submit', savePendudukForm);

    document.querySelectorAll('.period-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.period-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.rekapPeriod = tab.getAttribute('data-period');
        document.getElementById('rekap-date').classList.toggle('hidden', state.rekapPeriod !== 'harian');
        document.getElementById('rekap-month').classList.toggle('hidden', state.rekapPeriod !== 'bulanan');
        document.getElementById('rekap-year').classList.toggle('hidden', state.rekapPeriod !== 'tahunan');
        renderRekap();
      });
    });

    document.getElementById('rekap-date').addEventListener('change', renderRekap);
    document.getElementById('rekap-month').addEventListener('change', renderRekap);
    document.getElementById('rekap-year').addEventListener('change', renderRekap);
    document.getElementById('btn-export-csv').addEventListener('click', exportRekapCSV);
    document.getElementById('btn-print-rekap').addEventListener('click', printRekap);

    document.getElementById('btn-print-letter').addEventListener('click', () => {
      document.body.classList.add('printing-letter');
      window.print();
    });

    window.addEventListener('afterprint', () => {
      document.body.classList.remove('printing-letter', 'printing-rekap');
    });

    window.addEventListener('focus', () => {
      if (state.currentUser) scheduleRealtimeRefresh();
    });

    document.getElementById('desa-config-form').addEventListener('submit', saveConfigForm);
    document.getElementById('btn-sync-db').addEventListener('click', async () => {
      try {
        await fetchAllData();
        renderAll();
        showToast('Data berhasil disinkronkan dari database Supabase.');
      } catch (err) {
        showToast(`Gagal sinkronisasi: ${err.message}`);
      }
    });
  }

  // ================= BOOTSTRAP =================
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    bootstrapSession();
  });
})();
