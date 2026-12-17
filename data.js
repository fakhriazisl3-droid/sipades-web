// Data awal & konfigurasi SIPADES (tanpa framework server)

const STAFF_ACCOUNTS = [
  {
    username: 'operator',
    password: 'operator123',
    nama: 'Rina Lestari, A.Md',
    role: 'operator',
    roleLabel: 'Operator / Staf Pelayanan',
    initials: 'OP'
  },
  {
    username: 'sekdes',
    password: 'sekdes123',
    nama: 'Ahmad Fauzi, S.Sos',
    role: 'sekdes',
    roleLabel: 'Sekretaris Desa',
    initials: 'SD'
  },
  {
    username: 'kades',
    password: 'kades123',
    nama: 'H. Bambang Wijaya',
    role: 'kades',
    roleLabel: 'Kepala Desa',
    initials: 'KD'
  }
];

const DEFAULT_DESA_CONFIG = {
  kabupaten: 'Kabupaten Cirebon',
  kecamatan: 'Kecamatan Sumber',
  desa: 'Desa Sukamaju',
  kodeDesa: 'DS-SKM',
  alamat: 'Jl. Balai Desa No. 12, Sukamaju',
  kodePos: '45611',
  namaSekdes: 'Ahmad Fauzi, S.Sos',
  namaKades: 'H. Bambang Wijaya'
};

const SURAT_TYPES = [
  {
    id: 'ktp',
    kodeKlasifikasi: '474.4',
    nama: 'Surat Pengantar KTP',
    singkatan: 'Pengantar KTP',
    deskripsi: 'Pengantar pembuatan baru, perpanjangan, atau penggantian KTP elektronik.',
    requiredDocs: [
      'Fotokopi Kartu Keluarga (KK)',
      'Surat Pengantar RT/RW',
      'KTP Lama / Surat Kehilangan (jika perpanjangan/hilang)',
      'Pas Foto 3x4 (2 lembar)'
    ],
    extraFields: [
      {
        key: 'jenisPermohonanKtp',
        label: 'Jenis Permohonan KTP',
        type: 'select',
        options: ['Perekaman KTP Baru', 'Penggantian KTP Rusak', 'Penggantian KTP Hilang', 'Perubahan Data KTP']
      }
    ]
  },
  {
    id: 'domisili',
    kodeKlasifikasi: '470',
    nama: 'Surat Keterangan Domisili',
    singkatan: 'SK Domisili',
    deskripsi: 'Keterangan tempat tinggal resmi penduduk di wilayah desa.',
    requiredDocs: [
      'Fotokopi KTP Pemohon',
      'Fotokopi Kartu Keluarga (KK)',
      'Surat Pengantar RT/RW'
    ],
    extraFields: [
      {
        key: 'lamaTinggal',
        label: 'Lama Tinggal di Alamat Sekarang',
        type: 'text',
        placeholder: 'Contoh: 5 Tahun / Sejak Lahir'
      }
    ]
  },
  {
    id: 'sktm',
    kodeKlasifikasi: '401',
    nama: 'Surat Keterangan Tidak Mampu (SKTM)',
    singkatan: 'SKTM',
    deskripsi: 'Keterangan kondisi ekonomi keluarga untuk beasiswa, kesehatan, atau bantuan sosial.',
    requiredDocs: [
      'Fotokopi KTP Pemohon',
      'Fotokopi Kartu Keluarga (KK)',
      'Surat Pengantar RT/RW',
      'Surat Pernyataan Kondisi Ekonomi / Bukti Pendukung'
    ],
    extraFields: [
      {
        key: 'penghasilanBulanan',
        label: 'Perkiraan Penghasilan per Bulan',
        type: 'text',
        placeholder: 'Contoh: Rp 800.000'
      },
      {
        key: 'jumlahTanggungan',
        label: 'Jumlah Tanggungan Keluarga',
        type: 'text',
        placeholder: 'Contoh: 3 Orang'
      }
    ]
  },
  {
    id: 'usaha',
    kodeKlasifikasi: '503',
    nama: 'Surat Keterangan Usaha',
    singkatan: 'SK Usaha',
    deskripsi: 'Keterangan kepemilikan usaha mikro/kecil warga desa untuk perizinan atau perbankan.',
    requiredDocs: [
      'Fotokopi KTP Pemohon',
      'Fotokopi Kartu Keluarga (KK)',
      'Surat Pengantar RT/RW',
      'Foto Lokasi / Tempat Usaha'
    ],
    extraFields: [
      {
        key: 'namaUsaha',
        label: 'Nama / Jenis Usaha',
        type: 'text',
        placeholder: 'Contoh: Warung Sembako Barokah'
      },
      {
        key: 'alamatUsaha',
        label: 'Lokasi / Alamat Usaha',
        type: 'text',
        placeholder: 'Contoh: Dusun Krajan RT 002/RW 001'
      }
    ]
  },
  {
    id: 'skck',
    kodeKlasifikasi: '331',
    nama: 'Surat Pengantar SKCK',
    singkatan: 'Pengantar SKCK',
    deskripsi: 'Pengantar catatan kepolisian untuk melamar pekerjaan atau keperluan administrasi.',
    requiredDocs: [
      'Fotokopi KTP Pemohon',
      'Fotokopi Kartu Keluarga (KK)',
      'Fotokopi Akta Kelahiran / Ijazah Terakhir',
      'Surat Pengantar RT/RW',
      'Pas Foto 4x6 Latar Merah (2 lembar)'
    ],
    extraFields: [
      {
        key: 'tujuanSkck',
        label: 'Keperluan Pembuatan SKCK',
        type: 'text',
        placeholder: 'Contoh: Melamar Pekerjaan / Pendaftaran CPNS'
      }
    ]
  },
  {
    id: 'kelahiran',
    kodeKlasifikasi: '472.11',
    nama: 'Surat Keterangan Kelahiran',
    singkatan: 'SK Kelahiran',
    deskripsi: 'Keterangan kelahiran warga sebagai pengantar penerbitan akta kelahiran.',
    requiredDocs: [
      'Surat Keterangan Lahir dari Bidan / Rumah Sakit',
      'Fotokopi KTP Kedua Orang Tua',
      'Fotokopi Kartu Keluarga (KK)',
      'Fotokopi Buku Nikah / Akta Perkawinan',
      'Surat Pengantar RT/RW'
    ],
    extraFields: [
      {
        key: 'namaBayi',
        label: 'Nama Lengkap Anak / Bayi',
        type: 'text',
        placeholder: 'Contoh:Muhammad Arka Pratama'
      },
      {
        key: 'ttlBayi',
        label: 'Tempat, Tanggal Lahir Bayi',
        type: 'text',
        placeholder: 'Contoh: Cirebon, 10 Desember 2026'
      },
      {
        key: 'namaOrangTua',
        label: 'Nama Ayah & Ibu',
        type: 'text',
        placeholder: 'Contoh: Hendra Pratama & Siti Aminah'
      }
    ]
  }
];

const INITIAL_PENDUDUK = [
  {
    nik: '3209151204900001',
    noKk: '3209150809150011',
    nama: 'Budi Santoso',
    tempatLahir: 'Cirebon',
    tglLahir: '1990-04-12',
    jk: 'Laki-laki',
    agama: 'Islam',
    statusKawin: 'Kawin',
    pekerjaan: 'Wiraswasta',
    alamat: 'Dusun Krajan',
    rt: '001',
    rw: '002'
  },
  {
    nik: '3209155508940002',
    noKk: '3209150809150011',
    nama: 'Siti Aminah',
    tempatLahir: 'Cirebon',
    tglLahir: '1994-08-15',
    jk: 'Perempuan',
    agama: 'Islam',
    statusKawin: 'Kawin',
    pekerjaan: 'Ibu Rumah Tangga',
    alamat: 'Dusun Krajan',
    rt: '001',
    rw: '002'
  },
  {
    nik: '3209152103010003',
    noKk: '3209151203120004',
    nama: 'Dedi Kurniawan',
    tempatLahir: 'Kuningan',
    tglLahir: '2001-03-21',
    jk: 'Laki-laki',
    agama: 'Islam',
    statusKawin: 'Belum Kawin',
    pekerjaan: 'Karyawan Swasta',
    alamat: 'Dusun Pahing',
    rt: '003',
    rw: '001'
  },
  {
    nik: '3209156407850004',
    noKk: '3209151905100008',
    nama: 'Dewi Sartika',
    tempatLahir: 'Cirebon',
    tglLahir: '1985-07-24',
    jk: 'Perempuan',
    agama: 'Islam',
    statusKawin: 'Kawin',
    pekerjaan: 'Pedagang',
    alamat: 'Dusun Manis',
    rt: '002',
    rw: '003'
  },
  {
    nik: '3209150811780005',
    noKk: '3209150402090015',
    nama: 'Slamet Riyadi',
    tempatLahir: 'Indramayu',
    tglLahir: '1978-11-08',
    jk: 'Laki-laki',
    agama: 'Islam',
    statusKawin: 'Kawin',
    pekerjaan: 'Petani / Pekebun',
    alamat: 'Dusun Wage',
    rt: '004',
    rw: '002'
  },
  {
    nik: '3209154902050006',
    noKk: '3209150402090015',
    nama: 'Nadia Putri Riyadi',
    tempatLahir: 'Cirebon',
    tglLahir: '2005-02-09',
    jk: 'Perempuan',
    agama: 'Islam',
    statusKawin: 'Belum Kawin',
    pekerjaan: 'Pelajar / Mahasiswa',
    alamat: 'Dusun Wage',
    rt: '004',
    rw: '002'
  },
  {
    nik: '3209151709880007',
    noKk: '3209152207160002',
    nama: 'Hendra Pratama',
    tempatLahir: 'Majalengka',
    tglLahir: '1988-09-17',
    jk: 'Laki-laki',
    agama: 'Islam',
    statusKawin: 'Kawin',
    pekerjaan: 'Buruh Harian Lepas',
    alamat: 'Dusun Kliwon',
    rt: '002',
    rw: '001'
  },
  {
    nik: '3209156112920008',
    noKk: '3209151108180009',
    nama: 'Yuni Kartika',
    tempatLahir: 'Cirebon',
    tglLahir: '1992-12-21',
    jk: 'Perempuan',
    agama: 'Kristen',
    statusKawin: 'Kawin',
    pekerjaan: 'Guru Honorer',
    alamat: 'Dusun Manis',
    rt: '001',
    rw: '003'
  },
  {
    nik: '3209150306990009',
    noKk: '3209150701140006',
    nama: 'Rizky Maulana',
    tempatLahir: 'Cirebon',
    tglLahir: '1999-06-03',
    jk: 'Laki-laki',
    agama: 'Islam',
    statusKawin: 'Belum Kawin',
    pekerjaan: 'Belum / Tidak Bekerja',
    alamat: 'Dusun Pahing',
    rt: '005',
    rw: '002'
  },
  {
    nik: '3209155805720010',
    noKk: '3209150309080012',
    nama: 'Endang Sulastri',
    tempatLahir: 'Cirebon',
    tglLahir: '1972-05-18',
    jk: 'Perempuan',
    agama: 'Islam',
    statusKawin: 'Cerai Mati',
    pekerjaan: 'Penjahit',
    alamat: 'Dusun Krajan',
    rt: '003',
    rw: '002'
  }
];

function buildInitialSurat(todayStr) {
  const year = todayStr.slice(0, 4);
  const month = todayStr.slice(5, 7);
  const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const romanM = romanMonths[parseInt(month, 10) - 1] || 'XII';

  return [
    {
      id: 'REG-2026-001',
      nomorSurat: `503 / 001 / DS-SKM / ${romanM} / ${year}`,
      jenisId: 'usaha',
      nik: '3209156407850004',
      pemohon: { ...INITIAL_PENDUDUK[3] },
      keperluan: 'Persyaratan pengajuan Kredit Usaha Rakyat (KUR) BRI.',
      extraData: {
        namaUsaha: 'Toko Kelontong & Sembako Sartika',
        alamatUsaha: 'Dusun Manis RT 002/RW 003'
      },
      checklist: [
        { label: 'Fotokopi KTP Pemohon', checked: true },
        { label: 'Fotokopi Kartu Keluarga (KK)', checked: true },
        { label: 'Surat Pengantar RT/RW', checked: true },
        { label: 'Foto Lokasi / Tempat Usaha', checked: true }
      ],
      status: 'Disetujui / Terbit',
      tanggalPengajuan: todayStr,
      tanggalTerbit: todayStr,
      catatanSekdes: 'Berkas lengkap dan usaha aktif di Dusun Manis.',
      catatanKades: 'Disetujui untuk diterbitkan.',
      riwayat: [
        { waktu: `${todayStr} 08:20`, oleh: 'Rina Lestari, A.Md (Operator)', aksi: 'Mengajukan permohonan & cek 4/4 berkas' },
        { waktu: `${todayStr} 09:05`, oleh: 'Ahmad Fauzi, S.Sos (Sekdes)', aksi: 'Memverifikasi berkas & meneruskan ke Kades' },
        { waktu: `${todayStr} 10:15`, oleh: 'H. Bambang Wijaya (Kades)', aksi: `Menyetujui & menerbitkan nomor surat 503 / 001 / DS-SKM / ${romanM} / ${year}` }
      ]
    },
    {
      id: 'REG-2026-002',
      nomorSurat: `470 / 002 / DS-SKM / ${romanM} / ${year}`,
      jenisId: 'domisili',
      nik: '3209151204900001',
      pemohon: { ...INITIAL_PENDUDUK[0] },
      keperluan: 'Melengkapi administrasi pembukaan rekening bank dan NPWP.',
      extraData: {
        lamaTinggal: 'Sejak Tahun 2015'
      },
      checklist: [
        { label: 'Fotokopi KTP Pemohon', checked: true },
        { label: 'Fotokopi Kartu Keluarga (KK)', checked: true },
        { label: 'Surat Pengantar RT/RW', checked: true }
      ],
      status: 'Disetujui / Terbit',
      tanggalPengajuan: `${year}-${month}-05`,
      tanggalTerbit: `${year}-${month}-05`,
      catatanSekdes: 'Sesuai dengan data kependudukan RT 001/RW 002.',
      catatanKades: 'ACC.',
      riwayat: [
        { waktu: `${year}-${month}-05 09:10`, oleh: 'Rina Lestari, A.Md (Operator)', aksi: 'Mengajukan permohonan & cek 3/3 berkas' },
        { waktu: `${year}-${month}-05 10:00`, oleh: 'Ahmad Fauzi, S.Sos (Sekdes)', aksi: 'Memverifikasi berkas & meneruskan ke Kades' },
        { waktu: `${year}-${month}-05 11:30`, oleh: 'H. Bambang Wijaya (Kades)', aksi: `Menyetujui & menerbitkan nomor surat 470 / 002 / DS-SKM / ${romanM} / ${year}` }
      ]
    },
    {
      id: 'REG-2026-003',
      nomorSurat: '',
      jenisId: 'sktm',
      nik: '3209154902050006',
      pemohon: { ...INITIAL_PENDUDUK[5] },
      keperluan: 'Pengajuan keringanan UKT / beasiswa kuliah semester genap.',
      extraData: {
        penghasilanBulanan: 'Rp 950.000',
        jumlahTanggungan: '4 Orang'
      },
      checklist: [
        { label: 'Fotokopi KTP Pemohon', checked: true },
        { label: 'Fotokopi Kartu Keluarga (KK)', checked: true },
        { label: 'Surat Pengantar RT/RW', checked: true },
        { label: 'Surat Pernyataan Kondisi Ekonomi / Bukti Pendukung', checked: true }
      ],
      status: 'Menunggu Persetujuan Kades',
      tanggalPengajuan: todayStr,
      tanggalTerbit: '',
      catatanSekdes: 'Data keluarga sudah diverifikasi sesuai pengantar RT 004/RW 002. Layak diteruskan.',
      catatanKades: '',
      riwayat: [
        { waktu: `${todayStr} 09:40`, oleh: 'Rina Lestari, A.Md (Operator)', aksi: 'Mengajukan permohonan & cek 4/4 berkas' },
        { waktu: `${todayStr} 10:50`, oleh: 'Ahmad Fauzi, S.Sos (Sekdes)', aksi: 'Memverifikasi berkas & meneruskan ke Kades' }
      ]
    },
    {
      id: 'REG-2026-004',
      nomorSurat: '',
      jenisId: 'skck',
      nik: '3209152103010003',
      pemohon: { ...INITIAL_PENDUDUK[2] },
      keperluan: 'Melamar pekerjaan di perusahaan manufaktur.',
      extraData: {
        tujuanSkck: 'Melamar Pekerjaan Swasta'
      },
      checklist: [
        { label: 'Fotokopi KTP Pemohon', checked: true },
        { label: 'Fotokopi Kartu Keluarga (KK)', checked: true },
        { label: 'Fotokopi Akta Kelahiran / Ijazah Terakhir', checked: true },
        { label: 'Surat Pengantar RT/RW', checked: true },
        { label: 'Pas Foto 4x6 Latar Merah (2 lembar)', checked: true }
      ],
      status: 'Menunggu Verifikasi Sekdes',
      tanggalPengajuan: todayStr,
      tanggalTerbit: '',
      catatanSekdes: '',
      catatanKades: '',
      riwayat: [
        { waktu: `${todayStr} 11:05`, oleh: 'Rina Lestari, A.Md (Operator)', aksi: 'Mengajukan permohonan & cek 5/5 berkas' }
      ]
    },
    {
      id: 'REG-2026-005',
      nomorSurat: '',
      jenisId: 'ktp',
      nik: '3209150306990009',
      pemohon: { ...INITIAL_PENDUDUK[8] },
      keperluan: 'Penggantian KTP elektronik karena hilang.',
      extraData: {
        jenisPermohonanKtp: 'Penggantian KTP Hilang'
      },
      checklist: [
        { label: 'Fotokopi Kartu Keluarga (KK)', checked: true },
        { label: 'Surat Pengantar RT/RW', checked: true },
        { label: 'KTP Lama / Surat Kehilangan (jika perpanjangan/hilang)', checked: false },
        { label: 'Pas Foto 3x4 (2 lembar)', checked: true }
      ],
      status: 'Perlu Revisi',
      tanggalPengajuan: `${year}-${month}-08`,
      tanggalTerbit: '',
      catatanSekdes: 'Surat Keterangan Kehilangan dari Kepolisian belum dilampirkan.',
      catatanKades: '',
      riwayat: [
        { waktu: `${year}-${month}-08 13:15`, oleh: 'Rina Lestari, A.Md (Operator)', aksi: 'Mengajukan permohonan (3/4 berkas)' },
        { waktu: `${year}-${month}-08 14:10`, oleh: 'Ahmad Fauzi, S.Sos (Sekdes)', aksi: 'Mengembalikan untuk revisi: Surat Kehilangan belum ada' }
      ]
    }
  ];
}
