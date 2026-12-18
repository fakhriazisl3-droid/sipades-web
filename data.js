// Konfigurasi Supabase & master jenis layanan surat SIPADES

const SUPABASE_CONFIG = {
  url: 'https://anxqftyhymdptffeqkki.supabase.co',
  publishableKey: 'sb_publishable_MyEA0w-lrhXZkjbsia9juQ_fd5gzaBo'
};

const STAFF_EMAIL_MAP = {
  operator: 'operator@sipades.desa.id',
  sekdes: 'sekdes@sipades.desa.id',
  kades: 'kades@sipades.desa.id'
};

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
        placeholder: 'Contoh: Muhammad Arka Pratama'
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
